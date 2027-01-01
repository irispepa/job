import * as THREE from 'three';
import { Scenery, type StaticOpts } from '../../../kit/scenery';
import { placeMatrix, ring, type V3 } from '../../../kit/geo';
import { P } from '../../../kit/palette';
import { drawn } from '../../../kit/textures';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Hatch } from '../layout';

/** Box with its edges cut off: 24 shared corners, so it bakes and draws far cheaper than a rounded box and looks the same at room scale. */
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
/** Wall with a round way through that reaches the floor, for the vault door. */
export function roundHole(w: number, h: number, r = 1.72, y = 1.5): THREE.BufferGeometry {
  const x0 = Math.sqrt(r * r - y * y), a0 = Math.acos(x0 / r), arc = Array.from({ length: 41 }, (_, i) => { const a = Math.PI + a0 - (i / 40) * (Math.PI + 2 * a0); return new THREE.Vector2(Math.cos(a) * r, Math.max(0, y + Math.sin(a) * r)); });
  return new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, 0), ...arc, new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, h), new THREE.Vector2(-w / 2, h)]));
}
export type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

/** Every sign, poster and screen in a room shares one picture, so they cost one draw call together. */
export class Atlas {
  private x = 0; private y = 0; private row = 0; private jobs: Array<{ x: number; y: number; w: number; h: number; draw: Draw; geo: THREE.BufferGeometry }> = [];
  constructor(private readonly W = 2048) {}
  add(w: number, h: number, at: V3, yaw: number, draw: Draw, light = 1, res = 150, tilt = 0): void {
    const pw = Math.min(this.W, Math.round(w * res)), ph = Math.round(h * res); if (this.x + pw > this.W) { this.x = 0; this.y += this.row + 4; this.row = 0; }
    const geo = new THREE.PlaneGeometry(w, h); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(light), 3)); geo.applyMatrix4(placeMatrix({ rot: [tilt, 0, 0] })); geo.applyMatrix4(placeMatrix({ at, rot: [0, yaw, 0] }));
    this.jobs.push({ x: this.x, y: this.y, w: pw, h: ph, draw, geo }); this.x += pw + 4; this.row = Math.max(this.row, ph);
  }
  build(): THREE.Mesh | null {
    if (!this.jobs.length) return null; const W = this.W, H = 2 ** Math.ceil(Math.log2(this.y + this.row));
    for (const j of this.jobs) { const uv = j.geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (j.x + 0.5 + uv.getX(i) * (j.w - 1)) / W, 1 - (j.y + 0.5 + (1 - uv.getY(i)) * (j.h - 1)) / H); }
    const map = drawn(W, H, (g) => { for (const j of this.jobs) { g.save(); g.translate(j.x, j.y); g.beginPath(); g.rect(0, 0, j.w, j.h); g.clip(); j.draw(g, j.w, j.h); g.restore(); } });
    const m = new THREE.Mesh(mergeGeometries(this.jobs.map((j) => j.geo))!, new THREE.MeshBasicMaterial({ map, vertexColors: true })); m.name = 'signs'; m.matrixAutoUpdate = false; return m;
  }
}

/** Scenery with cheaper boxes, signs, and the bits every floor of the tower shares. */
export class RoomSet extends Scenery {
  readonly signs = new Atlas(); readonly extra: THREE.Object3D[] = []; readonly spin: THREE.Object3D[] = [];
  override box(w: number, h: number, d: number, o: StaticOpts & { r?: number }): this { return this.add(chamfer(w, h, d, o.r ?? 0.03), o); }
  /** Framed picture on a wall. */
  hang(w: number, h: number, at: V3, yaw: number, draw: Draw, light = 0.9, frame: string = P.mustard): this {
    this.box(w + 0.14, h + 0.14, 0.07, { mat: 'gold', color: frame, at, rot: [0, yaw, 0], blocks: false }); this.signs.add(w, h, [at[0] + Math.sin(yaw) * 0.045, at[1], at[2] + Math.cos(yaw) * 0.045], yaw, draw, light); return this;
  }
  override async build(progress?: (k: number) => void): Promise<THREE.Group> { const g = await super.build(progress), s = this.signs.build(); if (s) g.add(s); for (const e of this.extra) g.add(e); return g; }

  /** Wall along x with a doorway in the middle. `face` is the way it looks. */
  doorWall(w: number, h: number, z: number, face: 'n' | 's', gap: number, gapH: number, o: Omit<StaticOpts, 'at' | 'rot'>, cx = 0): this {
    const side = (w - gap) / 2; for (const k of [-1, 1]) this.plane(side, h, [cx + k * (gap / 2 + side / 2), h / 2, z], face, o, 0.42); this.plane(gap, h - gapH, [cx, gapH + (h - gapH) / 2, z], face, o, 0.42); return this;
  }
  /** Chunky surround for a doorway. */
  portal(z: number, w: number, h: number, dir: 1 | -1, color: string, mat: StaticOpts['mat'] = 'glazed', t = 0.26): this {
    for (const k of [-1, 1]) this.box(t, h, 0.5, { mat, color, at: [k * (w / 2 + t / 2), h / 2, z + dir * 0.05], r: 0.06 }); this.box(w + t * 2 + 0.16, t, 0.56, { mat, color, at: [0, h + t / 2, z + dir * 0.05], r: 0.06 });
    for (const k of [-1, 1]) this.box(0.05, h, 0.54, { mat: 'gold', color: P.mustard, at: [k * (w / 2 + 0.02), h / 2, z + dir * 0.05], r: 0.02, blocks: false }); return this;
  }
  /** Cupboard the robots roll out of. The shutter is separate and moves. */
  booth(H: Hatch, wall: string, trim: string): this {
    const d = H.dir, x = H.x + d * 0.56, z = H.z, w = 1.7, h = 2.3; this.box(1.12, h, 0.14, { mat: 'paint', color: wall, at: [x, h / 2, z - w / 2], r: 0.05, contact: true }); this.box(1.12, h, 0.14, { mat: 'paint', color: wall, at: [x, h / 2, z + w / 2], r: 0.05 });
    this.box(1.26, 0.34, w + 0.3, { mat: 'paint', color: trim, at: [x + d * 0.02, h + 0.1, z], r: 0.1 }); this.box(0.1, h, w, { mat: 'paint', color: P.ink, at: [H.x + d * 0.05, h / 2, z] }); this.box(1.0, 0.03, w - 0.1, { mat: 'metal', color: P.slate, at: [x, 0.02, z], blocks: false });
    for (const k of [-1, 1]) this.box(0.1, h, 0.1, { mat: 'gold', color: P.mustard, at: [x + d * 0.56, h / 2, z + k * (w / 2)], r: 0.03, blocks: false });
    this.signs.add(1.2, 0.24, [x + d * 0.665, h + 0.1, z], d > 0 ? Math.PI / 2 : -Math.PI / 2, label('STAFF ONLY', P.ink, P.lemon), 1.1, 180); this.glow(ring(0.11, 0.05, 20, 8), P.glaze, 2.2, { at: [x + d * 0.6, h + 0.42, z], rot: [0, Math.PI / 2, 0] }); this.lamp({ at: [x + d * 1.2, h + 0.4, z], color: '#ff9ac0', power: 2.2, range: 4, size: 0.2 });
    this.occluders.add(new THREE.Box3(new THREE.Vector3(Math.min(x - 0.5, x + 0.5), 0, z - w / 2), new THREE.Vector3(Math.max(x - 0.5, x + 0.5), h, z + w / 2))); return this;
  }
  /** A merged doughnut, for decoration that catches the room's own light. */
  ringDoughnut(r: number, at: V3, rot: V3): this { const t = r * 0.42; this.add(ring(r * 0.62, t, 28, 10), { mat: 'paint', color: P.dough, at, rot, blocks: false }); this.add(ring(r * 0.62, t * 1.06, 28, 10, Math.PI * 2), { mat: 'glazed', color: P.glaze, at: [at[0] + Math.sin(rot[1]) * t * 0.14, at[1], at[2] + Math.cos(rot[1]) * t * 0.14], rot, blocks: false }); return this; }
  pipe(pts: V3[], r: number, color: string, mat: StaticOpts['mat'] = 'metal'): this { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.05); return this.add(new THREE.TubeGeometry(c, pts.length * 5, r, 8), { mat, color, blocks: false }); }
}

/** Big plain label. */
export const label = (text: string, bg: string, fg: string): Draw => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = text.split('\n'); let s = (h * 0.74) / L.length; g.font = `800 ${s}px Futura, "Avenir Next Condensed", sans-serif`; const m = Math.max(...L.map((l) => g.measureText(l).width)); if (m > w * 0.9) { s *= (w * 0.9) / m; g.font = `800 ${s}px Futura, "Avenir Next Condensed", sans-serif`; } L.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (L.length - 1) / 2) * s * 1.05 + s * 0.04)); };
/** Doughnut drawn flat, for posters, slides and screens. */
export function flatDoughnut(g: CanvasRenderingContext2D, x: number, y: number, r: number, glaze: string = P.glaze): void {
  const disc = (q: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }; disc(r, P.dough); g.fillStyle = glaze; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 2, q = r * (0.88 + 0.045 * Math.sin(a * 7) + 0.03 * Math.sin(a * 4 + 1)); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill();
  const c = [P.cream, P.mustard, P.teal, P.sky]; for (let i = 0; i < 16; i++) { const a = i * 2.4, q = r * (0.5 + ((i * 53) % 30) / 100); g.save(); g.translate(x + Math.cos(a) * q, y + Math.sin(a) * q); g.rotate(i); g.fillStyle = c[i % 4]; g.fillRect(-r * 0.07, -r * 0.022, r * 0.14, r * 0.044); g.restore(); } disc(r * 0.34, P.dough);
}
/** Motivational poster: a picture, a large word and a small lie. */
export const poster = (word: string, line: string, bg: string, art: (g: CanvasRenderingContext2D, w: number, h: number) => void): Draw => (g, w, h) => {
  g.fillStyle = P.ink; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(w * 0.07, h * 0.05, w * 0.86, h * 0.64); g.clip(); const k = g.createLinearGradient(0, 0, 0, h * 0.7); k.addColorStop(0, bg); k.addColorStop(1, P.cream); g.fillStyle = k; g.fillRect(0, 0, w, h); art(g, w, h * 0.72); g.restore();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = P.lemon; let s = h * 0.125; g.font = `800 ${s}px Futura, "Avenir Next Condensed", sans-serif`; const m = g.measureText(word).width; if (m > w * 0.86) { s *= (w * 0.86) / m; g.font = `800 ${s}px Futura, "Avenir Next Condensed", sans-serif`; } g.fillText(word, w / 2, h * 0.79); g.fillStyle = P.cream; g.font = `600 ${h * 0.056}px "Avenir Next", sans-serif`; g.fillText(line, w / 2, h * 0.9, w * 0.88);
};
