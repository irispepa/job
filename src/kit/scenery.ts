import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clean, placeMatrix, rbox, type Place, type V3 } from './geo';
import { col } from './palette';
import { contactMaterial, glowMaterial, worldMaterial, type WorldMat } from './materials';
import { Baker, Occluders, type Ambient, type BakeLight } from './bake';
import { surface } from './textures';

const WORLD_TEX: Record<WorldMat, Parameters<typeof surface>[0]> = {
  plaster: 'plaster', wood: 'wood', tile: 'tile', carpet: 'carpet', metal: 'metal', panel: 'panel', brick: 'brick', concrete: 'concrete', asphalt: 'asphalt', fabric: 'fabric', paint: 'smooth', glazed: 'smooth', gold: 'metal',
};
export interface StaticOpts extends Place {
  mat: WorldMat; color: string;
  /** Casts baked shadow. Defaults to true for boxes. */
  blocks?: boolean;
  /** Soft dark patch on the floor beneath. */
  contact?: boolean;
  /** Texture rotation by 90 degrees, for plank direction. */
  turn?: boolean;
  /** Casts a real-time shadow from the key light. Room shells default to false so the sun can get in. */
  casts?: boolean;
}

/** Collects static scenery, lights it once, and ships it as a handful of meshes. */
export class Scenery {
  readonly group = new THREE.Group();
  readonly occluders = new Occluders();
  /** Solid boxes for collision, filled by `solid` and `wall`. */
  readonly solids: THREE.Box3[] = [];
  readonly lights: BakeLight[] = [];
  private bins = new Map<string, { mat: WorldMat; casts: boolean; list: THREE.BufferGeometry[] }>();
  private blockers: THREE.BufferGeometry[] = [];
  private glows = new Map<string, { m: THREE.Material; g: THREE.BufferGeometry[] }>();
  private contacts: THREE.BufferGeometry[] = [];
  baker: Baker | null = null;
  constructor(readonly ambient: Ambient) {}

  /** Add any shape. UVs are projected from world space so texture scale is always right. */
  add(geo: THREE.BufferGeometry, o: StaticOpts): this {
    const g = clean(geo).applyMatrix4(placeMatrix(o));
    const p = g.attributes.position, n = g.attributes.normal, k = 1 / surface(WORLD_TEX[o.mat]).metres, uv = new Float32Array(p.count * 2), C = new Float32Array(p.count * 3), c = col(o.color);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      let u: number, v: number; if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax > az) { u = z; v = y; } else { u = x; v = y; }
      uv[i * 2] = (o.turn ? v : u) * k; uv[i * 2 + 1] = (o.turn ? u : v) * k; C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    const casts = o.casts ?? true, key = `${o.mat}|${casts}`, bin = this.bins.get(key); if (bin) bin.list.push(g); else this.bins.set(key, { mat: o.mat, casts, list: [g] });
    g.computeBoundingBox(); const b = g.boundingBox!;
    if (o.blocks ?? true) this.occluders.add(b.clone().expandByScalar(-0.015));
    if (o.contact) this.contact((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2, b.max.x - b.min.x, b.max.z - b.min.z);
    return this;
  }
  box(w: number, h: number, d: number, o: StaticOpts & { r?: number }): this { return this.add(rbox(w, h, d, o.r ?? 0.03, 1), o); }
  /** Box that also stops people. */
  solid(w: number, h: number, d: number, o: StaticOpts & { r?: number }): this { this.box(w, h, d, o); this.collide(w, h, d, o.at ?? [0, 0, 0], o.rot?.[1] ?? 0); return this; }
  collide(w: number, h: number, d: number, at: V3, yaw = 0): this {
    const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), W = w * c + d * s, D = w * s + d * c;
    this.solids.push(new THREE.Box3(new THREE.Vector3(at[0] - W / 2, at[1] - h / 2, at[2] - D / 2), new THREE.Vector3(at[0] + W / 2, at[1] + h / 2, at[2] + D / 2))); return this;
  }
  /** Flat surface split finely enough to hold baked light. `face` is the way it looks. */
  plane(w: number, h: number, at: V3, face: 'up' | 'down' | 'n' | 's' | 'e' | 'w', o: Omit<StaticOpts, 'at' | 'rot'>, grid = 0.45): this {
    const g = new THREE.PlaneGeometry(w, h, Math.max(1, Math.round(w / grid)), Math.max(1, Math.round(h / grid)));
    const rot: Record<string, V3> = { up: [-Math.PI / 2, 0, 0], down: [Math.PI / 2, 0, 0], s: [0, 0, 0], n: [0, Math.PI, 0], e: [0, Math.PI / 2, 0], w: [0, -Math.PI / 2, 0] };
    return this.add(g, { ...o, at, rot: rot[face], blocks: o.blocks ?? false, casts: o.casts ?? false });
  }
  /** Invisible wall that only throws shadow: the gaps in it are where sunlight gets in. `holes` are [centre along, centre up, width, height]. */
  sunWall(len: number, h: number, at: V3, along: 'x' | 'z', holes: Array<[number, number, number, number]>, bars = 2): this {
    const sh = new THREE.Shape([new THREE.Vector2(-len / 2, 0), new THREE.Vector2(len / 2, 0), new THREE.Vector2(len / 2, h), new THREE.Vector2(-len / 2, h)]);
    for (const [x, y, w, k] of holes) for (let i = 0; i < bars; i++) for (let j = 0; j < bars + 1; j++) { const cw = w / bars - 0.1, ch = k / (bars + 1) - 0.1, cx = x - w / 2 + (i + 0.5) * (w / bars), cy = y - k / 2 + (j + 0.5) * (k / (bars + 1)); sh.holes.push(new THREE.Path([new THREE.Vector2(cx - cw / 2, cy - ch / 2), new THREE.Vector2(cx - cw / 2, cy + ch / 2), new THREE.Vector2(cx + cw / 2, cy + ch / 2), new THREE.Vector2(cx + cw / 2, cy - ch / 2)])); }
    const g = clean(new THREE.ShapeGeometry(sh)); if (along === 'z') g.rotateY(Math.PI / 2); g.translate(...at); this.blockers.push(g); return this;
  }
  /** Invisible roof, so the sun only comes through the windows. */
  sunRoof(w: number, d: number, at: V3): this { const g = clean(new THREE.PlaneGeometry(w, d)); g.rotateX(Math.PI / 2); g.translate(...at); this.blockers.push(g); return this; }
  /** Solid unlit shape that glows, such as a lamp or screen. */
  glow(geo: THREE.BufferGeometry, color: string, power: number, place: Place = {}): this {
    const g = clean(geo).applyMatrix4(placeMatrix(place)), k = `${color}|${power}`; const e = this.glows.get(k);
    if (e) e.g.push(g); else this.glows.set(k, { m: glowMaterial(color, power), g: [g] }); return this;
  }
  lamp(l: BakeLight): this { this.lights.push(l); return this; }
  contact(x: number, y: number, z: number, w: number, d: number, grow = 1.45): this {
    const g = new THREE.PlaneGeometry(w * grow + 0.12, d * grow + 0.12); g.rotateX(-Math.PI / 2); g.translate(x, y + 0.008, z); this.contacts.push(g); return this;
  }

  /** Light and merge. Yields between batches so the loading bar moves. */
  async build(progress?: (k: number) => void): Promise<THREE.Group> {
    this.baker = new Baker(this.lights, this.ambient, this.occluders);
    const total = [...this.bins.values()].reduce((a, l) => a + l.list.length, 0); let done = 0, slice = performance.now();
    for (const { mat, casts, list } of this.bins.values()) {
      for (const g of list) { this.baker.bake(g); done++; if (performance.now() - slice > 24) { progress?.(done / total); await new Promise((r) => setTimeout(r)); slice = performance.now(); } }
      const m = new THREE.Mesh(mergeGeometries(list, false)!, worldMaterial(mat)); m.name = `static-${mat}`; m.castShadow = casts; m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m);
      list.forEach((g) => g.dispose());
    }
    for (const { m, g } of this.glows.values()) { const k = new THREE.Mesh(mergeGeometries(g, false)!, m); k.matrixAutoUpdate = false; this.group.add(k); }
    if (this.contacts.length) { const k = new THREE.Mesh(mergeGeometries(this.contacts, false)!, contactMaterial()); k.renderOrder = 1; k.matrixAutoUpdate = false; this.group.add(k); }
    if (this.blockers.length) { const k = new THREE.Mesh(mergeGeometries(this.blockers, false)!, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide })); k.castShadow = true; k.name = 'blockers'; this.group.add(k); }
    this.bins.clear(); this.blockers = []; this.glows.clear(); this.contacts = [];
    return this.group;
  }
  /** Ambient light where a moving thing stands, so characters sit in the room's light. */
  probe(x: number, y: number, z: number, out = new THREE.Color()): THREE.Color { return this.baker!.at(x, y, z, 0, 1, 0, out); }
}
