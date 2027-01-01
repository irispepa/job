import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { FIN, ball, cyl, drum, join, lathe, part, pill, rbox, ring, slab, tube, type Finish } from '../../kit/geo';
import { P } from '../../kit/palette';
import type { Dir, Turn } from './sim';
import { BEAM_Z } from './space';

/** Everything that stands on the mechanism. Each is built lying at the origin of its cell, facing +z. */
const B: Finish = [0.3, 0.92, 0.06], S = FIN.steel, CHROME: Finish = [0.2, 0.35, 0], GLASS: Finish = [0.1, 0.15, 0.3];
const up = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateX(Math.PI / 2);
/** A disc facing the player: radius, height, standing on z. */
const disc = (r: number, h: number, z: number, bevel = 0.04, seg = 28): THREE.BufferGeometry => up(drum(r, h, bevel, seg)).translate(0, 0, z + h / 2);

/** A bar along x with sloping sides, so the reflecting faces turn up toward the light. */
function wedge(len: number, base: number, top: number, z0: number, z1: number, bevel = 0.03): THREE.BufferGeometry {
  return slab([[-base / 2, z0], [base / 2, z0], [top / 2, z1], [-top / 2, z1]], len, bevel).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
}
/** A flat panel lying on one sloping side of a wedge. `side` is 1 for the +y side. */
function facePanel(w: number, h: number, base: number, top: number, z0: number, z1: number, side: 1 | -1, t = 0.03, along = 0, upAt = 0.5): THREE.BufferGeometry {
  const lean = Math.atan2((base - top) / 2, z1 - z0), y = base / 2 + (top / 2 - base / 2) * upAt, z = z0 + (z1 - z0) * upAt;
  return rbox(w, t, h, t * 0.45, 1).rotateX(lean).translate(along, y + 0.05, z).scale(1, side, 1);
}
const fixFlip = (g: THREE.BufferGeometry, side: number): THREE.BufferGeometry => { if (side > 0) return g; const i = g.index; if (i) { const a = i.array as Uint16Array; for (let k = 0; k < a.length; k += 3) { const t = a[k]; a[k] = a[k + 2]; a[k + 2] = t; } } else { const nonIndexed = g.attributes.position; const arr = Array.from({ length: nonIndexed.count }, (_, k) => k); for (let k = 0; k < arr.length; k += 3) { const t = arr[k]; arr[k] = arr[k + 2]; arr[k + 2] = t; } g.setIndex(arr); } return g; };

function base(loose: boolean, color: string): THREE.BufferGeometry[] {
  if (loose) { // a fat enamel puck you can pick up
    const out = [part(disc(0.43, 0.2, 0, 0.05), color, FIN.gloss), part(ring(0.4, 0.045, 30, 8).translate(0, 0, 0.19), P.mustard, B)];
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; out.push(part(ball(0.06, 8), P.lemon, B, { at: [Math.cos(a) * 0.43, Math.sin(a) * 0.43, 0.09] })); } return out;
  }
  // bolted: a square steel plate and four honest screws, with a turntable on top
  const out = [part(rbox(0.92, 0.92, 0.12, 0.05, 2), P.steel, S, { at: [0, 0, 0.06] }), part(disc(0.4, 0.12, 0.1, 0.04), P.mustard, B)];
  for (const x of [-1, 1]) for (const y of [-1, 1]) out.push(part(ball(0.07, 8), P.slate, S, { at: [x * 0.36, y * 0.36, 0.12], scale: [1, 1, 0.5] }));
  return out;
}
const Z0 = 0.16, Z1 = 0.84, B0 = 0.5, T0 = 0.12;
/** Paint a part from one colour at the bottom to another at the top, so a mirror always looks like a mirror. */
function fade(g: THREE.BufferGeometry, low: string, high: string, z0: number, z1: number): THREE.BufferGeometry {
  const p = g.attributes.position, c = g.attributes.color, a = new THREE.Color(low), b = new THREE.Color(high), k = new THREE.Color(); for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.max(0, (p.getZ(i) - z0) / (z1 - z0) + p.getX(i) * 0.25)); k.copy(a).lerp(b, t * t * (3 - 2 * t)); c.setXYZ(i, k.r, k.g, k.b); } return g;
}
export function mirror(loose: boolean): THREE.BufferGeometry {
  const out = base(loose, P.teal);
  out.push(part(wedge(0.96, B0, T0, Z0, Z1, 0.04), P.mustard, B));
  for (const s of [1, -1] as const) {
    out.push(fade(part(fixFlip(facePanel(0.82, 0.58, B0, T0, Z0, Z1, s, 0.04), s), P.white, GLASS), '#3f6fe0', '#d8f4ff', Z0, Z1));
    for (const [x, w] of [[-0.2, 0.11], [-0.06, 0.045]] as const) out.push(part(fixFlip(facePanel(w, 0.54, B0, T0, Z0, Z1, s, 0.05, x), s), P.white, [0.2, 0, 0.75]));
    out.push(part(up(cyl(0.1, 0.12, 0.72, 12)), P.mustard, B, { at: [s * 0.46, 0, 0.5] }), part(ball(0.125, 12), P.lemon, B, { at: [s * 0.46, 0, 0.88] }));
  }
  return join(out);
}
export function splitter(loose: boolean): THREE.BufferGeometry {
  const out = base(loose, P.rose);
  // a cut pink crystal: half the light goes through, half goes round the corner
  const gem = new THREE.CylinderGeometry(0.34, 0.34, 0.9, 6, 1).toNonIndexed(); gem.computeVertexNormals(); gem.rotateZ(Math.PI / 2).scale(1, 0.72, 1).translate(0, 0, 0.5);
  out.push(part(gem, P.glaze, [0.08, 0.25, 0.28]));
  for (const s of [1, -1]) out.push(part(up(drum(0.24, 0.12, 0.04, 6)).rotateY(Math.PI / 2), P.mustard, B, { at: [s * 0.46, 0, 0.5] }), part(ball(0.11, 12), P.lemon, B, { at: [s * 0.52, 0, 0.5] }));
  out.push(part(rbox(0.86, 0.05, 0.06, 0.02, 1), P.white, [0.2, 0, 1.1], { at: [0, 0, 0.84] }), part(up(ring(0.3, 0.05, 24, 8)).rotateX(0), P.mustard, B, { at: [0, 0, 0.5], rot: [0, 0, Math.PI / 2], scale: [1, 1, 1.08] }));
  return join(out);
}
/** Once a face, now a mirror, still polite. The eyes and mouth are separate so they can move. */
export const FACE = { base: 0.62, top: 0.1, z1: 0.92 };
export function faceplate(): THREE.BufferGeometry {
  const out = base(true, P.sky), { base: b, top: t, z1 } = FACE;
  out.push(fade(part(wedge(1.02, b, t, Z0, z1, 0.05), P.white, CHROME), '#8fc4ea', '#dcecf7', Z0, z1));
  for (const s of [1, -1] as const) { out.push(part(up(drum(0.2, 0.1, 0.04, 18)).rotateY(Math.PI / 2), P.steel, S, { at: [s * 0.53, 0, 0.42] }), part(ball(0.1, 12), P.tomato, FIN.gloss, { at: [s * 0.6, 0, 0.42] })); }
  // dressed for the occasion, and the occasion is being furniture
  for (const s of [1, -1]) out.push(part(lathe([[0.02, 0], [0.1, 0.07], [0.09, 0.16], [0, 0.17]], 12), P.glaze, FIN.cloth, { at: [0, 0, z1 + 0.03], rot: [0, 0, s * 1.57], scale: [0.8, 1, 0.8] })); out.push(part(ball(0.05, 10), P.rose, FIN.cloth, { at: [0, 0, z1 + 0.05] }));
  return join(out);
}
/** Lies on the sloping front of the faceplate: origin at its middle, x along it, y up it, z out of it. */
export function faceEyes(): THREE.BufferGeometry { return join([-1, 1].flatMap((s) => [part(ball(0.15, 16), P.white, [0.2, 0, 0.5], { at: [s * 0.22, 0.08, 0], scale: [1, 1, 0.5] }), part(ball(0.075, 12), P.ink, FIN.gloss, { at: [s * 0.2, 0.09, 0.055], scale: [1, 1, 0.5] }), part(ball(0.026, 8), P.white, [0.3, 0, 1.4], { at: [s * 0.2 + 0.03, 0.13, 0.09] })])); }
export function faceShut(): THREE.BufferGeometry { return join([-1, 1].map((s) => part(tube([[s * 0.22 - 0.13, 0.1, 0.03], [s * 0.22, 0.04, 0.06], [s * 0.22 + 0.13, 0.1, 0.03]], 0.03, 10, 6), P.ink, FIN.vinyl))); }
export function faceMouth(): THREE.BufferGeometry { return join([part(slab([[-0.16, 0.05], [0.16, 0.05], [0.1, -0.06], [0, -0.09], [-0.1, -0.06]], 0.04, 0.01), P.ink, FIN.vinyl), part(slab([[-0.12, 0.04], [0.12, 0.04], [0.1, 0], [-0.1, 0]], 0.05, 0.005), P.white, FIN.vinyl), ...[-1, 1].map((s) => part(ball(0.06, 10), P.blush, FIN.vinyl, { at: [s * 0.37, 0.1, 0], scale: [1, 0.7, 0.4] }))]); }

// ---- locks ----
export const lockBase = (): THREE.BufferGeometry[] => {
  const out = [part(disc(0.47, 0.16, 0, 0.05, 32), P.mustard, B), part(ring(0.44, 0.05, 32, 8).translate(0, 0, 0.15), P.lemon, B)];
  for (let i = 0; i < 8; i++) { const a = (i / 8 + 1 / 16) * Math.PI * 2; out.push(part(rbox(0.14, 0.1, 0.16, 0.03, 1), P.mustard, B, { at: [Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0.09], rot: [0, 0, a] })); } return out;
};
/** Tumbler ring: spins when the lock opens. */
export function lockRing(): THREE.BufferGeometry {
  const out = [part(up(lathe([[0.27, 0], [0.4, 0], [0.4, 0.2], [0.35, 0.26], [0.27, 0.26]], 30, 1)).scale(1, 1, 1).translate(0, 0, 0.16), P.steel, S)];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, big = i % 4 === 0; out.push(part(rbox(big ? 0.1 : 0.05, 0.05, big ? 0.24 : 0.16, 0.015, 1), big ? P.tomato : P.slate, big ? FIN.gloss : S, { at: [Math.cos(a) * 0.395, Math.sin(a) * 0.395, 0.3], rot: [0, 0, a] })); }
  return join(out);
}
export function lockJewel(): THREE.BufferGeometry { return part(new THREE.SphereGeometry(0.29, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.75).translate(0, 0, 0.32), P.white, [0.12, 0, 0]); }
export function keyhole(): THREE.BufferGeometry { return join([part(disc(0.095, 0.07, 0.5, 0.02, 18), P.ink, FIN.gloss, { at: [0, 0.055, 0] }), part(slab([[-0.045, 0.04], [0.045, 0.04], [0.085, -0.17], [-0.085, -0.17]], 0.07, 0.012), P.ink, FIN.gloss, { at: [0, 0, 0.53] })]); }

// ---- the alarm clocks, asleep ----
function clock(face: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = [part(disc(0.36, 0.34, 0.08, 0.08, 30), P.tomato, FIN.gloss), part(disc(0.29, 0.06, 0.39, 0.02, 28), P.cream, FIN.vinyl), part(ring(0.31, 0.04, 30, 8).translate(0, 0, 0.42), P.mustard, B), part(pill(0.05, 0.14, 8), P.mustard, B, { at: [0, 0.42, 0.25] })];
  for (const s of [-1, 1]) out.push(part(new THREE.SphereGeometry(0.17, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), P.mustard, B, { at: [s * 0.24, 0.31, 0.27], rot: [0, 0, -s * 0.62], scale: [1, 1.05, 1] }), part(ball(0.045, 8), P.lemon, B, { at: [s * 0.35, 0.48, 0.27] }), part(pill(0.05, 0.1, 8), P.mustard, B, { at: [s * 0.24, -0.35, 0.18], rot: [0, 0, s * 0.5] }));
  return join([...out, ...face]);
}
const arc = (x: number, y: number, w: number, dip: number, r = 0.022): THREE.BufferGeometry => tube([[x - w, y, 0.46], [x, y - dip, 0.47], [x + w, y, 0.46]], r, 10, 6);
export const clockAsleep = (): THREE.BufferGeometry => clock([part(arc(-0.11, 0.04, 0.075, 0.045), P.ink, FIN.vinyl), part(arc(0.11, 0.04, 0.075, 0.045), P.ink, FIN.vinyl), part(ball(0.035, 10), P.ink, FIN.vinyl, { at: [0.0, -0.1, 0.455] })]);
export const clockAwake = (): THREE.BufferGeometry => clock([...[-1, 1].flatMap((s) => [part(ball(0.095, 14), P.white, FIN.gloss, { at: [s * 0.11, 0.05, 0.44], scale: [1, 1.1, 0.6] }), part(ball(0.035, 10), P.ink, FIN.gloss, { at: [s * 0.1, 0.05, 0.495] }), part(rbox(0.16, 0.04, 0.03, 0.015, 1), P.ink, FIN.vinyl, { at: [s * 0.12, 0.18, 0.47], rot: [0, 0, s * 0.45] })]), part(ball(0.1, 14), P.ink, FIN.vinyl, { at: [0, -0.12, 0.44], scale: [1.1, 1, 0.5] }), part(ball(0.05, 10), P.tomato, FIN.gloss, { at: [0, -0.15, 0.48], scale: [1.2, 0.7, 0.5] })]);

// ---- fixed furniture ----
export function wall(seed: number): THREE.BufferGeometry[] { // a stack of tumblers, going nowhere
  const out = [part(rbox(0.9, 0.9, 0.16, 0.08, 2), P.slate, S, { at: [0, 0, 0.08] })]; let z = 0.16; const cols = [P.steel, P.mustard, P.steel];
  for (let i = 0; i < 3; i++) { const r = [0.4, 0.34, 0.39][(i + seed) % 3]; out.push(part(disc(r, 0.2, z, 0.05, 8), cols[i], i === 1 ? B : S, { rot: [0, 0, seed * 0.4 + i * 0.3] })); z += 0.19; }
  out.push(part(disc(0.16, 0.12, z, 0.04, 6), P.mustard, B)); return out;
}
/** The ring a loose piece drops into. */
export function socket(): THREE.BufferGeometry[] { return [part(ring(0.43, 0.07, 32, 10), P.mustard, B, { at: [0, 0, 0.02] }), part(disc(0.4, 0.02, 0.004, 0.005, 30), P.ink, FIN.cloth), part(disc(0.1, 0.05, 0.01, 0.02, 16), P.mustard, B)]; }
export const stud = (): THREE.BufferGeometry => part(ball(0.055, 8), P.mustard, B, { scale: [1, 1, 0.5] });
/** Ray gun: nozzle along +x before turning to face `dir`. */
export function emitter(dir: Dir): { body: THREE.BufferGeometry[]; glow: THREE.BufferGeometry } {
  const a = dir * (Math.PI / 2), spin = (g: THREE.BufferGeometry) => g.rotateZ(a), z = BEAM_Z, along = (g: THREE.BufferGeometry, x: number) => g.rotateZ(-Math.PI / 2).translate(x, 0, z);
  const out = [part(rbox(0.86, 0.8, 0.14, 0.06, 2), P.slate, S, { at: [-0.03, 0, 0.07] }), part(spin(along(lathe([[0, 0], [0.16, 0.02], [0.33, 0.14], [0.35, 0.34], [0.25, 0.5], [0.17, 0.56], [0, 0.56]], 24), -0.46)), P.tomato, FIN.gloss)];
  for (let i = 0; i < 3; i++) out.push(part(spin(along(new THREE.TorusGeometry([0.23, 0.2, 0.17][i], 0.045, 8, 22).rotateX(Math.PI / 2), 0.1 + i * 0.1)), P.mustard, B));
  out.push(part(spin(along(cyl(0.11, 0.13, 0.4, 16), 0.24)), P.cream, FIN.vinyl), part(spin(rbox(0.3, 0.06, 0.3, 0.02).translate(-0.24, 0, z + 0.34)), P.lemon, FIN.gloss));
  return { body: out, glow: spin(along(lathe([[0, -0.02], [0.1, 0], [0.12, 0.05], [0, 0.07]], 16), 0.42)) };
}
export function gear(teeth = 12): THREE.BufferGeometry {
  const pts: Array<[number, number]> = []; for (let i = 0; i < teeth; i++) for (const [o, r] of [[0, 0.82], [0.22, 1], [0.5, 1], [0.72, 0.82]] as const) { const a = ((i + o) / teeth) * Math.PI * 2; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; const h = new THREE.Path(); h.absarc(Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0.19, 0, Math.PI * 2, true); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.025, bevelSegments: 1, curveSegments: 8 });
  return join([part(g, '#8f5a2a', B), part(disc(0.18, 0.14, 0, 0.04, 16), '#b9791c', B)]);
}
export const bolt = (): THREE.BufferGeometry => join([part(lathe([[0, 0], [0.17, 0], [0.17, 0.74], [0.13, 0.86], [0, 0.9]], 18, 1).rotateZ(-Math.PI / 2), P.steel, S), part(ring(0.19, 0.05, 20, 8).rotateY(Math.PI / 2).translate(0.16, 0, 0), P.mustard, B)]);
export const bracket = (): THREE.BufferGeometry => part(rbox(0.22, 0.56, 0.34, 0.07, 2), P.mustard, B);

/** Brass surround of the door. */
export function doorFrame(w: number, h: number): THREE.BufferGeometry {
  const out: THREE.BufferGeometry[] = []; for (const k of [-1, 1]) { out.push(part(rbox(w, 0.24, 0.3, 0.07, 3), P.mustard, B, { at: [0, k * (h / 2 - 0.12), -0.02] }), part(rbox(0.34, h, 0.3, 0.07, 3), P.mustard, B, { at: [k * (w / 2 - 0.17), 0, -0.02] }), part(rbox(w - 0.5, 0.05, 0.1, 0.02, 1), P.lemon, B, { at: [0, k * (h / 2 - 0.26), 0.06] }), part(rbox(0.05, h - 0.5, 0.1, 0.02, 1), P.lemon, B, { at: [k * (w / 2 - 0.36), 0, 0.06] })); } return join(out);
}
/** The tray bolted to the side of the safe. */
export function tray(slots: number, step: number): THREE.BufferGeometry {
  const h = slots * step + 0.14, w = 1.2, out = [part(rbox(w, h, 0.16, 0.06, 2), P.plum, FIN.cloth, { at: [0, 0, 0.1] })];
  for (const s of [-1, 1]) out.push(part(rbox(0.13, h + 0.12, 0.36, 0.06, 2), P.mustard, B, { at: [s * w / 2, 0, 0.16] }), part(rbox(w + 0.12, 0.13, 0.36, 0.06, 2), P.mustard, B, { at: [0, (s * h) / 2, 0.16] }), ...[-1, 1].map((k) => part(ball(0.11, 10), P.lemon, B, { at: [(k * w) / 2, (s * h) / 2, 0.36] })));
  for (let i = 0; i < slots; i++) out.push(part(ring(0.41, 0.03, 28, 6), P.mustard, B, { at: [0, ((slots - 1) / 2 - i) * step, 0.185] }));
  return join(out);
}
/** Angle a piece stands at on the board. */
export const leanOf = (t: Turn): number => (t === 0 ? Math.PI / 4 : -Math.PI / 4);

/** A shell with smooth corners, so the outline has no gaps. */
export function hull(g: THREE.BufferGeometry): THREE.BufferGeometry { const h = new THREE.BufferGeometry(); h.setAttribute('position', g.attributes.position.clone()); h.setIndex([...g.index!.array]); const m = mergeVertices(h, 0.002); m.computeVertexNormals(); return m; }
