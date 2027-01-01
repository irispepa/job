import * as THREE from 'three';
import { Spring, clamp, ease, lerp } from '../../core/math';
import { outlineMaterial, toyMaterial } from '../../kit/materials';
import { BACK, SEATS, SPOTS, TOP, type Spot } from './layout';
import { RULES, type Item, type Sim } from './sim';
import { food, lookOf, plateGeo, type Look } from './food';
import type { Machines } from './machines';

interface View { item: Item; root: THREE.Group; mesh: THREE.Mesh; hull: THREE.Mesh; look: Look; sq: Spring; from: THREE.Vector3; spin: number; flip: number; seen: number }
/** A plate that has landed: it rings, slides to its diner and is eaten in bites. */
interface Served { mesh: THREE.Mesh; seat: number; t: number; sq: Spring; ring: number; perfect: boolean }

/** All the food on show, in hand, in the air and on the heat. */
export class Dishes {
  readonly group = new THREE.Group(); private readonly views = new Map<number, View>(); private readonly pool: View[] = []; private readonly served: Served[] = []; private readonly plates: THREE.InstancedMesh; private readonly M = new THREE.Matrix4(); private readonly p = new THREE.Vector3(); private readonly slot = new THREE.Vector3(); private readonly falling: Array<{ v: View; t: number }> = []; private t = 0;
  /** Where the finger wants the held dish. */
  readonly hand = new THREE.Vector3(); dragging = false; private readonly lift = [new Spring(0, 0, 200, 14)];
  constructor(private readonly kit: Machines) { this.plates = new THREE.InstancedMesh(plateGeo(), toyMaterial(), 8); this.plates.frustumCulled = false; this.plates.castShadow = this.plates.receiveShadow = true; this.group.add(this.plates); void this.lift; }
  /** Where a dish sits at a station. */
  place(spot: Spot, out = new THREE.Vector3()): THREE.Vector3 { const s = SPOTS[spot]; if (spot.startsWith('fryer')) return out.set(s.x, this.kit.basketY(spot) - 0.06, BACK + 0.03); if (spot.startsWith('hob')) return out.set(s.x, TOP + 0.085, BACK); if (spot.startsWith('oven')) return out.set(s.x, TOP + 0.06, BACK + 0.04); if (spot.startsWith('board')) return out.set(s.x, TOP + 0.045, s.z); if (spot.startsWith('fount')) return out.set(s.x, TOP + 0.045, s.z); if (spot === 'torch') return out.set(s.x, TOP + 0.06, s.z); return out.set(s.x, s.y + 0.14, s.z); }
  private make(item: Item, k: number): View {
    const look = lookOf(item, k), g = food(item.recipe, look), v = this.pool.pop() ?? { root: new THREE.Group(), mesh: new THREE.Mesh(g, toyMaterial()), hull: new THREE.Mesh(g, outlineMaterial()) } as unknown as View; if (!v.sq) { v.mesh.castShadow = v.mesh.receiveShadow = true; v.root.add(v.mesh, v.hull); this.group.add(v.root); }
    v.item = item; v.look = look; v.mesh.geometry = v.hull.geometry = g; v.sq = new Spring(1, 1, 330, 12); v.from = this.place(item.from).clone(); v.spin = 0; v.flip = 0; v.seen = 0; v.root.visible = true; v.root.position.copy(v.from); v.root.rotation.set(0, 0, 0); this.views.set(item.id, v); return v;
  }
  private free(v: View): void { v.root.visible = false; this.views.delete(v.item.id); this.pool.push(v); }
  view(id: number): View | undefined { return this.views.get(id); }
  squash(id: number, v = -5): void { this.views.get(id)?.sq.kick(v); }
  flip(id: number): void { const v = this.views.get(id); if (v) v.flip = 1; }
  toss(item: Item): void { const v = this.views.get(item.id); if (v) v.from.copy(v.root.position); }
  at(id: number, out = new THREE.Vector3()): THREE.Vector3 { const v = this.views.get(id); return v ? out.copy(v.root.position) : out.set(0, 1, 0); }
  /** Over the shoulder and into the bin. */
  bin(item: Item, k: number): void { const v = this.views.get(item.id) ?? this.make(item, k); v.from.copy(v.root.position); v.hull.visible = false; this.views.delete(item.id); this.falling.push({ v, t: 0 }); }
  slam(item: Item, perfect: boolean): void { const v = this.views.get(item.id); if (v) this.free(v); const m = new THREE.Mesh(food(item.recipe, 'served'), toyMaterial()); m.castShadow = m.receiveShadow = true; this.group.add(m); const sq = new Spring(perfect ? 0.52 : 0.74, 1, perfect ? 300 : 380, perfect ? 7.5 : 12); this.served.push({ mesh: m, seat: item.seat, t: 0, sq, ring: perfect ? 1 : 0.35, perfect }); }
  clear(): void { for (const v of [...this.views.values()]) this.free(v); for (const f of this.falling.splice(0)) { f.v.root.visible = false; this.pool.push(f.v); } for (const s of this.served.splice(0)) this.group.remove(s.mesh); }
  /** Progress of the serve in hand, 0 to 1, or -1. */
  static serving(sim: Sim): number { const m = sim.man; return m.job?.verb === 'serve' && m.t >= 0 ? m.t / m.job.dur : -1; }
  /** How high the plate is held: a slow wind-up, a breath at the top, then straight down. */
  static raise(k: number): number { return k < 0 ? 0 : k < 0.4 ? ease.out(k / 0.4) : k < 0.5 ? 1 + 0.08 * Math.sin(((k - 0.4) / 0.1) * Math.PI) : Math.max(0, 1 - ((k - 0.5) / 0.1) ** 2); }

  update(dt: number, sim: Sim, k: number, ready: (i: Item) => boolean): void {
    this.t += dt; const plates: Array<[number, number, number, number, number, number]> = []; for (const i of sim.items) if (!this.views.has(i.id)) this.make(i, k); const live = new Set(sim.items.map((i) => i.id)), serve = Dishes.serving(sim);
    for (const v of [...this.views.values()]) {
      const i = v.item; if (!live.has(i.id)) { this.free(v); continue; } const look = lookOf(i, k); if (look !== v.look) { if (v.look !== 'raw') v.sq.kick(-4); v.look = look; v.mesh.geometry = v.hull.geometry = food(i.recipe, look); }
      v.sq.step(dt); let sx = 1; const r = v.root; r.rotation.set(0, 0, 0); let s = 1, tilt = 0;
      if (i.state === 'held' || (i.state === 'burnt' && this.dragging && i.hot && false)) { if (this.dragging) { this.p.copy(this.hand); } else { this.place(i.from, this.p); this.p.y += 0.2; } const px = r.position.x; r.position.lerp(this.p, 1 - Math.exp(-42 * dt)); tilt = clamp((px - r.position.x) * 3.2, -0.5, 0.5); s = 1.12; }
      else if (i.state === 'fly') { const q = clamp(i.t / RULES.fly), e = q * q * (3 - 2 * q); this.target(i, this.slot); r.position.lerpVectors(v.from, this.slot, e); r.position.y += Math.sin(q * Math.PI) * (0.35 + v.from.distanceTo(this.slot) * 0.09); r.rotation.y = e * 5.2; s = lerp(1.1, 1, q); sx = 1 - Math.sin(q * Math.PI) * 0.12; }
      else { s = /^(board|fount|torch|pass)/.test(i.spot) ? 1.14 : 1; this.target(i, this.slot); r.position.copy(this.slot); if (i.state === 'cook') { const hot = clamp(i.cook / 3); r.position.y += Math.sin(this.t * (i.spot.startsWith('fryer') ? 13 : 7) + i.id) * 0.008 * hot; r.rotation.z = Math.sin(this.t * 9 + i.id) * 0.02 * hot; } if (i.state === 'ready') r.position.y += Math.max(0, Math.sin(this.t * 6 + i.id)) * 0.03; }
      if (v.flip > 0) { v.flip = Math.max(0, v.flip - dt * 3.4); const q = 1 - v.flip; r.position.y += Math.sin(q * Math.PI) * 0.5; r.rotation.x = q * Math.PI * 2; if (!v.flip) v.sq.kick(-6); }
      if (i.spot === 'pass' && i.state !== 'fly' && i.state !== 'held') { const mine = sim.man.job?.item === i.id ? serve : -1, up = Dishes.raise(mine), toward = SEATS[i.seat] > 0 ? -1 : 1; r.position.y += up * 0.86; r.position.x += toward * up * 0.2; r.position.z += up * 0.34; tilt = -toward * up * 0.16; if (mine >= 0) { const st = mine < 0.4 ? 1 - Math.sin(clamp(mine / 0.16) * Math.PI) * 0.12 : mine > 0.5 ? 1.16 : 1.04; sx = st; } plates.push([r.position.x, r.position.y - 0.03, r.position.z, tilt, 1, 1]); }
      else if (i.spot === 'pass' && i.state === 'fly') plates.push([SEATS[i.seat], 1.02, -1.2, 0, 1, 1]);
      const q = clamp(v.sq.x * sx, 0.5, 1.5); r.rotation.z += tilt; r.scale.set(s / Math.sqrt(q), s * q, s / Math.sqrt(q)); v.hull.visible = (i.state === 'held' || ready(i)) && i.spot !== 'pass';
    }
    for (const f of [...this.falling]) { f.t += dt; const q = clamp(f.t / 0.36), r = f.v.root, b = SPOTS.bin; r.position.lerpVectors(f.v.from, this.slot.set(b.x, 0.5, 0.44), q); r.position.y += Math.sin(q * Math.PI) * 0.9; r.rotation.set(q * 7, q * 3, 0); r.scale.setScalar(1 - q * 0.5); if (q >= 1) { r.visible = false; this.pool.push(f.v); this.falling.splice(this.falling.indexOf(f), 1); } }
    for (const s of [...this.served]) {
      s.t += dt; s.sq.step(dt); const q = clamp(s.sq.x, 0.45, 1.5), go = ease.inOut(clamp((s.t - 0.62) / 0.4)), eat = clamp((s.t - 1.15) / 2.4), z = lerp(-1.2, -1.98, go), wob = Math.exp(-s.t * 4) * s.ring, w = 1 / Math.sqrt(q), bite = Math.max(0.0, 1 - Math.floor(eat * 5) / 5), x = SEATS[s.seat];
      s.mesh.position.set(x, 1.045, z); s.mesh.rotation.set(Math.sin(s.t * 46) * 0.09 * wob, 0, Math.cos(s.t * 46) * 0.09 * wob); s.mesh.scale.set(w * (0.45 + bite * 0.55), q * (0.3 + bite * 0.7), w * (0.45 + bite * 0.55)); s.mesh.visible = bite > 0.05; const pq = lerp(1, q, 0.8);
      if (s.t < RULES.eat - 0.05) plates.push([x, 1.018, z, Math.cos(s.t * 46) * 0.13 * wob, 1 / Math.sqrt(pq), pq]); else { this.group.remove(s.mesh); this.served.splice(this.served.indexOf(s), 1); }
    }
    this.plates.count = Math.min(8, plates.length); this.plates.visible = plates.length > 0; plates.slice(0, 8).forEach(([x, y, z, rz, w, h], n) => { this.M.makeRotationZ(rz).scale(this.p.set(w, h, w)).setPosition(x, y, z); this.plates.setMatrixAt(n, this.M); }); this.plates.instanceMatrix.needsUpdate = true;
  }
  private target(i: Item, out: THREE.Vector3): THREE.Vector3 { return i.spot === 'pass' ? out.set(SEATS[i.seat], 1.05, -1.2) : this.place(i.spot, out); }
  /** Put one of everything in view while the curtain is down. */
  warm(): void { this.plates.count = 1; }
}
