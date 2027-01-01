import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from '../../core/rng';
import { placeMatrix, type V3 } from '../../kit/geo';
import { P } from '../../kit/palette';
import { Scenery, type StaticOpts } from '../../kit/scenery';
import { drawn } from '../../kit/textures';

/** Box with its edges cut off. 24 shared corners, so it bakes and draws far cheaper than a rounded one. */
export function chamfer(w: number, h: number, d: number, r = 0.03): THREE.BufferGeometry {
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01); const half = [w / 2, h / 2, d / 2], pos: number[] = [], nor: number[] = [], idx: number[] = [], sign = (c: number, a: number) => ((c >> a) & 1 ? 1 : -1);
  for (let a = 0; a < 3; a++) for (let c = 0; c < 8; c++) for (let k = 0; k < 3; k++) { pos.push(sign(c, k) * (half[k] - (k === a ? 0 : r))); nor.push(k === a ? sign(c, k) : 0); }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), at = (v: THREE.Vector3, i: number) => v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  const tri = (i: number, j: number, k: number) => { at(A, i); at(B, j); at(C, k); const n = B.clone().sub(A).cross(C.clone().sub(A)), m = A.clone().add(B).add(C); if (n.dot(m) < 0) idx.push(i, k, j); else idx.push(i, j, k); };
  const quad = (i: number, j: number, k: number, l: number) => { tri(i, j, k); tri(j, l, k); };
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const s of [0, 1]) { const o = s << a; quad(a * 8 + o, a * 8 + (o | (1 << b)), a * 8 + (o | (1 << c)), a * 8 + (o | (1 << b) | (1 << c))); } for (const s of [0, 1]) for (const t of [0, 1]) { const o = (s << a) | (t << b); quad(a * 8 + o, a * 8 + (o | (1 << c)), b * 8 + o, b * 8 + (o | (1 << c))); } }
  for (let c = 0; c < 8; c++) tri(c, 8 + c, 16 + c);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
export type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

/** Every poster, label and picture shares one image and one draw call. */
export class Atlas {
  private x = 0; private y = 0; private row = 0; private jobs: Array<{ x: number; y: number; w: number; h: number; draw: Draw; geo: THREE.BufferGeometry }> = [];
  constructor(private readonly W = 1024) {}
  add(w: number, h: number, at: V3, yaw: number, draw: Draw, light = 1, res = 190, tilt = 0): void {
    const pw = Math.min(this.W, Math.round(w * res)), ph = Math.round(h * res); if (this.x + pw > this.W) { this.x = 0; this.y += this.row + 4; this.row = 0; }
    const geo = new THREE.PlaneGeometry(w, h); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(light), 3)); geo.applyMatrix4(placeMatrix({ rot: [tilt, 0, 0] })); geo.applyMatrix4(placeMatrix({ at, rot: [0, yaw, 0] }));
    this.jobs.push({ x: this.x, y: this.y, w: pw, h: ph, draw, geo }); this.x += pw + 4; this.row = Math.max(this.row, ph);
  }
  build(): THREE.Mesh {
    const W = this.W, H = 2 ** Math.ceil(Math.log2(this.y + this.row)); for (const j of this.jobs) { const uv = j.geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (j.x + 0.5 + uv.getX(i) * (j.w - 1)) / W, 1 - (j.y + 0.5 + (1 - uv.getY(i)) * (j.h - 1)) / H); }
    const map = drawn(W, H, (g) => { for (const j of this.jobs) { g.save(); g.translate(j.x, j.y); g.beginPath(); g.rect(0, 0, j.w, j.h); g.clip(); j.draw(g, j.w, j.h); g.restore(); } });
    const m = new THREE.Mesh(mergeGeometries(this.jobs.map((j) => j.geo))!, new THREE.MeshBasicMaterial({ map, vertexColors: true })); m.name = 'signs'; m.matrixAutoUpdate = false; return m;
  }
}

type Hole = [x0: number, y0: number, x1: number, y1: number];
/** Kitchen scenery: cheap boxes, real bevelled wall tiles and shared signs. */
export class KitchenSet extends Scenery {
  readonly signs = new Atlas();
  override box(w: number, h: number, d: number, o: StaticOpts & { r?: number }): this { return this.add(chamfer(w, h, d, o.r ?? 0.03), o); }
  hang(w: number, h: number, at: V3, yaw: number, draw: Draw, light = 0.9, frame: string = P.mustard): this {
    this.box(w + 0.1, h + 0.1, 0.06, { mat: 'gold', color: frame, at, rot: [0, yaw, 0], blocks: false }); this.signs.add(w, h, [at[0] + Math.sin(yaw) * 0.04, at[1], at[2] + Math.cos(yaw) * 0.04], yaw, draw, light); return this;
  }
  override async build(progress?: (k: number) => void): Promise<THREE.Group> { const g = await super.build(progress); g.add(this.signs.build()); return g; }
  /** Rows of glazed tiles, each with its own bevel and a slightly drunk angle. `holes` are left bare. */
  tiles(x0: number, x1: number, y0: number, y1: number, size: number, place: { at?: V3; rot?: V3 }, pick: (i: number, j: number, r: Rng) => string, holes: Hole[] = [], seed = 3): this {
    const r = new Rng(seed), by = new Map<string, { p: number[]; n: number[]; i: number[] }>(), nx = Math.round((x1 - x0) / size), ny = Math.round((y1 - y0) / size), sx = (x1 - x0) / nx, sy = (y1 - y0) / ny, gap = 0.012, bev = 0.022, dep = 0.024;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const cx = x0 + (i + 0.5) * sx, cy = y0 + (j + 0.5) * sy, colour = pick(i, j, r), tx = r.range(-0.05, 0.05), ty = r.range(-0.05, 0.05); if (holes.some((h) => cx > h[0] && cx < h[2] && cy > h[1] && cy < h[3])) continue;
      let b = by.get(colour); if (!b) by.set(colour, (b = { p: [], n: [], i: [] })); const o = b.p.length / 3, hx = sx / 2 - gap, hy = sy / 2 - gap;
      for (const [q, z] of [[0, 0], [bev, dep]] as const) for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { b.p.push(cx + a * (hx - q), cy + c * (hy - q), z); const k = z ? 0.16 : 0.85, l = Math.hypot(a * k + tx, c * k + ty, 1); b.n.push((a * k + tx) / l, (c * k + ty) / l, 1 / l); }
      b.i.push(o + 4, o + 5, o + 6, o + 4, o + 6, o + 7); for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; b.i.push(o + k, o + m, o + 4 + m, o + k, o + 4 + m, o + 4 + k); }
    }
    for (const [color, b] of by) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setIndex(b.i); this.add(g, { mat: 'glazed', color, ...place, blocks: false, casts: false }); }
    return this;
  }
  pipe(pts: V3[], r: number, color: string, mat: StaticOpts['mat'] = 'gold'): this { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.05); return this.add(new THREE.TubeGeometry(c, pts.length * 4, r, 7), { mat, color, blocks: false }); }
}

const FONT = 'Futura, "Avenir Next Condensed", sans-serif';
/** Big plain label. */
export const label = (text: string, bg: string, fg: string): Draw => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = text.split('\n'); let s = (h * 0.76) / L.length; g.font = `800 ${s}px ${FONT}`; const m = Math.max(...L.map((l) => g.measureText(l).width)); if (m > w * 0.9) { s *= (w * 0.9) / m; g.font = `800 ${s}px ${FONT}`; } L.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (L.length - 1) / 2) * s * 1.05 + s * 0.04)); };
/** Motivational poster: a picture, a large word and a small lie. */
export const poster = (word: string, line: string, bg: string, art: Draw): Draw => (g, w, h) => {
  g.fillStyle = P.ink; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(w * 0.06, h * 0.045, w * 0.88, h * 0.64); g.clip(); const k = g.createLinearGradient(0, 0, 0, h * 0.7); k.addColorStop(0, bg); k.addColorStop(1, P.cream); g.fillStyle = k; g.fillRect(0, 0, w, h); art(g, w, h * 0.72); g.restore();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = P.lemon; let s = h * 0.14; g.font = `800 ${s}px ${FONT}`; const m = g.measureText(word).width; if (m > w * 0.88) { s *= (w * 0.88) / m; g.font = `800 ${s}px ${FONT}`; } g.fillText(word, w / 2, h * 0.79); g.fillStyle = P.cream; g.font = `700 ${h * 0.062}px "Avenir Next", sans-serif`; g.fillText(line, w / 2, h * 0.91, w * 0.9);
};
