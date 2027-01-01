import * as THREE from 'three';
import { FIN, ball, cyl, drum, groundShade, join, lathe, part, pill, rbox, ring, type Finish } from '../../kit/geo';
import { P } from '../../kit/palette';
import { outlineMaterial, toyMaterial } from '../../kit/materials';
import { PROPS, ROOMS, type PropKind, type RoomId } from './layout';

const TAU = Math.PI * 2;
const c = (g: THREE.BufferGeometry, color: string, fin: Finish = FIN.vinyl, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => part(g, color, fin, { at: [x, y, z], rot: [rx, ry, rz] });

/** Loose things that break. One merged shape per kind, one draw call per kind per room. */
const MAKE: Record<PropKind, () => THREE.BufferGeometry> = {
  vase: () => join([c(lathe([[0, 0], [0.13, 0], [0.24, 0.2], [0.26, 0.38], [0.14, 0.62], [0.12, 0.72], [0.19, 0.8], [0.15, 0.8], [0, 0.7]], 14, 1), P.sky, FIN.gloss), c(ring(0.255, 0.022, 14, 4), P.mustard, FIN.brass, 0, 0.34, 0, Math.PI / 2), ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU; return [c(cyl(0.014, 0.014, 0.36, 4), P.pine, FIN.matte, Math.cos(a) * 0.1, 0.92, Math.sin(a) * 0.1, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35), c(ball(0.085, 7), i % 2 ? P.glaze : P.lemon, FIN.matte, Math.cos(a) * 0.2, 1.1, Math.sin(a) * 0.2)]; }).flat()]),
  monitor: () => join([c(rbox(0.56, 0.42, 0.34, 0.07, 2), P.cream, FIN.vinyl, 0, 0.28, 0), c(rbox(0.44, 0.31, 0.04, 0.03, 1), P.teal, [0.3, 0, 1.1], 0, 0.29, 0.165), c(ring(0.07, 0.03, 14, 6), P.blush, [0.3, 0, 1.6], 0.02, 0.29, 0.19), c(rbox(0.3, 0.07, 0.26, 0.02, 1), P.paper, FIN.vinyl, 0, 0.035, 0), c(ball(0.02, 6), P.tomato, FIN.glow, 0.2, 0.1, 0.17)]),
  lamp: () => join([c(drum(0.1, 0.04, 0.015, 14), P.mustard, FIN.brass, 0, 0.02, 0), c(pill(0.015, 0.26, 6), P.mustard, FIN.brass, 0, 0.18, 0), c(lathe([[0.17, 0.28], [0.1, 0.48], [0.08, 0.48], [0.15, 0.28]], 16, 0), P.tomato, FIN.cloth), c(ball(0.06, 8), '#ffe0a8', [0.5, 0, 2.4], 0, 0.33, 0)]),
  boxes: () => join([c(rbox(0.7, 0.3, 0.7, 0.03, 1), P.glaze, FIN.matte, 0, 0.15, 0), c(rbox(0.66, 0.3, 0.66, 0.03, 1), P.cream, FIN.matte, 0.02, 0.46, 0.01, 0, 0.2), c(rbox(0.62, 0.3, 0.62, 0.03, 1), P.blush, FIN.matte, -0.03, 0.77, -0.02, 0, -0.15), c(rbox(0.1, 0.94, 0.72, 0.02, 1), P.mustard, FIN.cloth, 0, 0.46, 0), ...[0, 1, 2].map((i) => c(drum(0.17, 0.01, 0.003, 12), i === 1 ? P.glaze : P.ink, FIN.matte, 0.02, 0.15 + i * 0.31, 0.34 - i * 0.012, Math.PI / 2))]),
  cooler: () => join([c(rbox(0.4, 0.8, 0.4, 0.05, 2), P.cream, FIN.vinyl, 0, 0.42, 0), c(lathe([[0, 0.84], [0.1, 0.84], [0.19, 0.95], [0.19, 1.3], [0.13, 1.37], [0, 1.38]], 18, 1), P.sky, [0.08, 0, 0.3]), c(rbox(0.24, 0.16, 0.06, 0.02, 1), P.ink, FIN.matte, 0, 0.6, 0.2), c(ball(0.03, 8), P.tomato, FIN.gloss, -0.06, 0.65, 0.24), c(ball(0.03, 8), P.sky, FIN.gloss, 0.06, 0.65, 0.24)]),
  printer: () => join([c(rbox(0.84, 0.72, 0.64, 0.07, 2), P.cream, FIN.vinyl, 0, 0.37, 0), c(rbox(0.9, 0.2, 0.7, 0.06, 2), P.slate, FIN.vinyl, 0, 0.82, 0), c(rbox(0.5, 0.03, 0.4, 0.01, 1), P.white, FIN.matte, -0.08, 0.95, 0.02, 0.12), c(rbox(0.56, 0.04, 0.34, 0.01, 1), P.paper, FIN.matte, 0, 0.52, 0.42, 0.25), c(rbox(0.6, 0.02, 0.3, 0.005, 1), P.white, FIN.matte, 0, 0.56, 0.46, 0.25), c(rbox(0.2, 0.1, 0.03, 0.01, 1), P.teal, FIN.glow, 0.24, 0.84, 0.35), ...[0, 1].map((i) => c(rbox(0.7, 0.03, 0.02, 0.005, 1), P.slate, FIN.matte, 0, 0.14 + i * 0.17, 0.32))]),
  bust: () => join([c(lathe([[0, 0], [0.3, 0], [0.3, 0.08], [0.22, 0.14], [0.2, 0.9], [0.27, 0.98], [0.27, 1.04], [0, 1.04]], 16, 0), '#c98aa5', FIN.vinyl), c(ring(0.215, 0.022, 20, 6), P.mustard, FIN.brass, 0, 0.5, 0, Math.PI / 2), c(lathe([[0, 1.04], [0.14, 1.04], [0.08, 1.12], [0.25, 1.2], [0.2, 1.3], [0, 1.32]], 18), P.mustard, FIN.brass), c(ball(0.19, 12), P.mustard, FIN.brass, 0, 1.45, 0), c(ball(0.045, 8), P.mustard, FIN.brass, 0, 1.43, 0.19), c(ring(0.1, 0.055, 18, 8), P.glaze, FIN.gloss, 0, 1.62, 0, Math.PI / 2)]),
  cake: () => join([c(lathe([[0, 0], [0.2, 0], [0.05, 0.06], [0.05, 0.56], [0.4, 0.62], [0.42, 0.66], [0, 0.66]], 22, 1), P.white, FIN.gloss), c(drum(0.33, 0.2, 0.05, 22), P.blush, FIN.matte, 0, 0.77, 0), c(drum(0.24, 0.18, 0.05, 20), P.cream, FIN.matte, 0, 0.95, 0), c(drum(0.15, 0.15, 0.04, 16), P.glaze, FIN.gloss, 0, 1.11, 0), ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU; return c(ball(0.055, 5), P.white, FIN.matte, Math.cos(a) * 0.3, 0.87, Math.sin(a) * 0.3); }), c(ball(0.06, 10), P.tomato, FIN.gloss, 0, 1.23, 0)]),
  pillar: () => { const L: THREE.BufferGeometry[] = [], tiers: Array<[number, number, string]> = [[0.95, 1, P.blush], [0.82, 0.95, P.cream], [0.7, 0.9, '#f59abd'], [0.58, 0.85, P.cream]]; let y = 0; for (const [r, h, col] of tiers) { L.push(c(drum(r, h, 0.1, 22), col, FIN.matte, 0, y + h / 2, 0)); const n = Math.round(r * 11); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; L.push(part(ball(0.16, 8), P.glaze, FIN.gloss, { at: [Math.cos(a) * r * 0.93, y + h - 0.07 - (i % 3) * 0.07, Math.sin(a) * r * 0.93], scale: [1, 1.1 + (i % 3) * 0.5, 0.9] })); if (i % 2) L.push(c(ball(0.08, 5), P.white, FIN.matte, Math.cos(a) * r, y + 0.05, Math.sin(a) * r)); } y += h; } L.push(c(ring(0.38, 0.25, 20, 8), P.dough, FIN.matte, 0, y + 0.18, 0, Math.PI / 2), c(ring(0.38, 0.26, 20, 8), P.glaze, FIN.gloss, 0, y + 0.23, 0, Math.PI / 2)); return join(L); },
  pot: () => c(drum(0.3, 0.5, 0.05), P.glaze),
};
/** What flies off each thing. */
export const SCRAPS: Record<PropKind, { colors: string[]; sound: string; lift: number; n: number }> = {
  vase: { colors: [P.sky, P.sky, P.glaze, P.lemon], sound: 'smash', lift: 0.5, n: 16 }, monitor: { colors: [P.cream, P.teal, P.slate], sound: 'smash', lift: 0.3, n: 16 }, lamp: { colors: [P.tomato, P.mustard, P.cream], sound: 'smash', lift: 0.3, n: 9 }, boxes: { colors: [P.glaze, P.dough, P.cream, P.mustard], sound: 'crunch', lift: 0.5, n: 24 }, cooler: { colors: [P.cream, P.sky, P.sky], sound: 'smash', lift: 0.8, n: 20 },
  printer: { colors: [P.cream, P.white, P.slate, P.white], sound: 'crunch', lift: 0.7, n: 26 }, bust: { colors: [P.mustard, '#c98aa5', P.glaze], sound: 'clang', lift: 1.1, n: 20 }, cake: { colors: [P.blush, P.cream, P.glaze, P.tomato], sound: 'splat', lift: 0.9, n: 26 }, pillar: { colors: [P.blush, P.cream, P.glaze, P.dough], sound: 'crunch', lift: 1.6, n: 70 }, pot: { colors: [P.glaze, P.pine], sound: 'smash', lift: 0.3, n: 14 },
};

/** Every breakable in one room. */
export class RoomProps {
  readonly group = new THREE.Group(); private at = new Map<number, { mesh: THREE.InstancedMesh; i: number }>(); private wobble = new Map<number, number>(); private readonly M = new THREE.Matrix4(); private readonly Q = new THREE.Quaternion(); private readonly E = new THREE.Euler(); private readonly V = new THREE.Vector3(); private readonly S = new THREE.Vector3();
  constructor(readonly room: RoomId, light: (x: number, y: number, z: number) => THREE.Color) {
    const kinds = new Map<PropKind, number[]>(); PROPS.forEach((p, i) => { if (p.room === room) { const l = kinds.get(p.kind); if (l) l.push(i); else kinds.set(p.kind, [i]); } });
    for (const [kind, list] of kinds) {
      const g = groundShade(MAKE[kind](), 0.3), m = new THREE.InstancedMesh(g, toyMaterial(), list.length); m.castShadow = kind !== 'lamp'; m.receiveShadow = true; m.name = `prop-${kind}`; m.frustumCulled = false;
      list.forEach((id, i) => { this.at.set(id, { mesh: m, i }); this.place(id, 0, 0); m.setColorAt(i, light(PROPS[id].x, PROPS[id].y + 0.6, PROPS[id].z)); }); this.group.add(m);
    }
  }
  private place(id: number, tilt: number, dir: number, scale = 1): void { const e = this.at.get(id)!, p = PROPS[id]; this.E.set(Math.cos(dir) * tilt, p.yaw, -Math.sin(dir) * tilt); this.M.compose(this.V.set(p.x, p.y, p.z), this.Q.setFromEuler(this.E), this.S.setScalar(scale)); e.mesh.setMatrixAt(e.i, this.M); e.mesh.instanceMatrix.needsUpdate = true; }
  smash(id: number): void { if (this.at.has(id)) { this.wobble.delete(id); this.place(id, 0, 0, 0); } }
  nudge(id: number): void { if (this.at.has(id)) this.wobble.set(id, 0.5); }
  update(dt: number): void { for (const [id, t] of this.wobble) { const n = t - dt; if (n <= 0) { this.wobble.delete(id); this.place(id, 0, 0); } else { this.wobble.set(id, n); this.place(id, Math.sin(n * 40) * n * 0.25, id); } } }
}

/** School dinners. They restore the Muscle, and would restore you. */
export class Dinners {
  readonly group = new THREE.Group(); private readonly mesh: THREE.InstancedMesh; private readonly hull: THREE.InstancedMesh; private readonly list: Array<{ key: number; x: number; z: number; pop: number }>; private t = 0; private readonly M = new THREE.Matrix4(); private readonly Q = new THREE.Quaternion(); private readonly V = new THREE.Vector3(); private readonly S = new THREE.Vector3(); private static readonly UP = new THREE.Vector3(0, 1, 0);
  constructor() {
    const g = join([c(rbox(0.62, 0.05, 0.44, 0.02, 1), P.tomato, FIN.vinyl, 0, 0, 0), c(cyl(0.17, 0.15, 0.03, 16), P.white, FIN.gloss, -0.1, 0.04, 0), c(ball(0.085, 8), P.cream, FIN.matte, -0.14, 0.09, 0.03), c(ball(0.07, 8), P.cream, FIN.matte, -0.06, 0.08, -0.05), ...Array.from({ length: 7 }, (_, i) => c(ball(0.024, 5), '#5fb04a', FIN.vinyl, -0.03 + (i % 3) * 0.035, 0.065, 0.05 + Math.floor(i / 3) * 0.03)), c(pill(0.03, 0.14, 8), P.crust, FIN.vinyl, -0.12, 0.08, -0.1, 0, 0.3, 1.57), c(lathe([[0, 0.03], [0.07, 0.03], [0.1, 0.09], [0.08, 0.09], [0, 0.07]], 14, 0), P.sky, FIN.gloss, 0.19, 0, -0.07), c(ball(0.07, 8), P.lemon, FIN.gloss, 0.19, 0.08, -0.07), c(cyl(0.045, 0.04, 0.12, 10), P.glaze, FIN.gloss, 0.2, 0.08, 0.12)]);
    this.list = ROOMS.flatMap((r) => r.dinners.map(([x, z], i) => ({ key: r.id * 10 + i, x, z, pop: 1 }))); const n = this.list.length; this.mesh = new THREE.InstancedMesh(g, toyMaterial(), n); this.hull = new THREE.InstancedMesh(rbox(0.66, 0.09, 0.48, 0.04, 2), outlineMaterial(), n);
    for (const m of [this.mesh, this.hull]) { m.frustumCulled = false; this.group.add(m); } this.update(0, 0, new Set(), 0);
  }
  /** Shows only this room's trays. */
  update(dt: number, room: RoomId, eaten: Set<number>, need: number): void {
    this.t += dt; let n = 0; for (const d of this.list) { if (Math.floor(d.key / 10) !== room) continue; if (eaten.has(d.key)) d.pop = Math.max(0, d.pop - dt * 7); if (d.pop <= 0) continue; const s = d.pop * (1.15 + need * 0.12 * Math.sin(this.t * 6)); this.M.compose(this.V.set(d.x, 0.72 + Math.sin(this.t * 2.2 + d.key) * 0.06, d.z), this.Q.setFromAxisAngle(Dinners.UP, this.t * 1.1 + d.key), this.S.setScalar(s)); this.mesh.setMatrixAt(n, this.M); this.hull.setMatrixAt(n, this.M); n++; }
    this.mesh.count = this.hull.count = n; this.mesh.instanceMatrix.needsUpdate = this.hull.instanceMatrix.needsUpdate = true;
  }
}
