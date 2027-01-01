import * as THREE from 'three';
import { FIN, ball, cyl, drum, groundShade, join, lathe, part, pill, rbox, ring, slab, tube, type Finish, type Place } from '../../kit/geo';
import { P } from '../../kit/palette';
import type { RobotType } from './layout';

/** One kit of parts for every robot in the tower. Each robot is a single rigid-skinned mesh: one draw call, any pose. */
export const JOINTS = ['root', 'base', 'body', 'head', 'eyes', 'shock', 'antenna', 'armL', 'foreL', 'armR', 'foreR', 'tray', 'plateL', 'plateR', 'hat', 'wheel'] as const;
export type Joint = (typeof JOINTS)[number];
const PARENT: Record<Joint, Joint | null> = { root: null, base: 'root', body: 'root', head: 'body', eyes: 'head', shock: 'head', antenna: 'head', hat: 'head', armL: 'body', foreL: 'armL', armR: 'body', foreR: 'armR', tray: 'foreL', plateL: 'armL', plateR: 'armR', wheel: 'base' };
export interface Look { body: string; trim: string; accent: string; dark: string; face: string; eye: string }
export const LOOKS: Record<RobotType, Look> = {
  greeter: { body: P.cream, trim: P.glaze, accent: P.mustard, dark: P.plum, face: '#2c1a44', eye: '#7ff3e0' },
  usher: { body: '#22a79c', trim: P.mustard, accent: P.cream, dark: P.pine, face: '#16283f', eye: P.lemon },
  bouncer: { body: '#5b4a9c', trim: P.tomato, accent: P.steel, dark: P.ink, face: '#24142f', eye: '#ff9a7a' },
  boss: { body: P.mustard, trim: P.rose, accent: P.cream, dark: P.plum, face: '#2c1a44', eye: '#ffd1e4' },
};
/** Proportions in metres: everything else follows. */
interface Size { base: number; hip: number; bodyH: number; bodyW: number; headY: number; headW: number; headH: number; sx: number; sy: number; upper: number; fore: number; arm: number; glove: number }
export const SIZES: Record<RobotType, Size> = {
  greeter: { base: 0.24, hip: 0.36, bodyH: 0.56, bodyW: 0.3, headY: 0.64, headW: 0.5, headH: 0.4, sx: 0.33, sy: 0.46, upper: 0.25, fore: 0.24, arm: 0.06, glove: 0.1 },
  usher: { base: 0.2, hip: 0.34, bodyH: 0.82, bodyW: 0.24, headY: 0.9, headW: 0.42, headH: 0.38, sx: 0.28, sy: 0.72, upper: 0.3, fore: 0.28, arm: 0.052, glove: 0.095 },
  bouncer: { base: 0.36, hip: 0.46, bodyH: 0.92, bodyW: 0.5, headY: 0.96, headW: 0.46, headH: 0.34, sx: 0.58, sy: 0.74, upper: 0.36, fore: 0.34, arm: 0.11, glove: 0.16 },
  boss: { base: 0.6, hip: 0.74, bodyH: 1.3, bodyW: 0.82, headY: 1.34, headW: 0.84, headH: 0.64, sx: 0.96, sy: 1.0, upper: 0.55, fore: 0.52, arm: 0.17, glove: 0.25 },
};
const offsets = (s: Size): Record<Joint, [number, number, number]> => ({ root: [0, 0, 0], base: [0, 0, 0], body: [0, s.hip, 0], head: [0, s.headY, 0], eyes: [0, s.headH * 0.56, s.headW * 0.44], shock: [0, s.headH * 0.56, s.headW * 0.44], antenna: [0, s.headH * 1.02, 0], hat: [0, s.headH, 0], armL: [s.sx, s.sy, 0], foreL: [0, -s.upper, 0], armR: [-s.sx, s.sy, 0], foreR: [0, -s.upper, 0], tray: [0, -s.fore, 0.1], plateL: [0, 0, 0], plateR: [0, 0, 0], wheel: [0, s.base * 0.8, 0] });
export const headAt = (t: RobotType): number => SIZES[t].hip + SIZES[t].headY;

type Bit = { j: Joint; g: THREE.BufferGeometry };
class Parts { readonly list: Bit[] = []; put(j: Joint, geo: THREE.BufferGeometry, color: string, fin: Finish = FIN.vinyl, place: Place = {}): this { this.list.push({ j, g: part(geo, color, fin, place) }); return this; } both(j: 'arm' | 'fore' | 'plate', geo: () => THREE.BufferGeometry, color: string, fin: Finish, place: Place = {}): this { for (const k of [1, -1]) { const [x, y, z] = place.at ?? [0, 0, 0], [a, b, c] = place.rot ?? [0, 0, 0]; this.put(`${j}${k > 0 ? 'L' : 'R'}` as Joint, geo(), color, fin, { at: [x * k, y, z], rot: [a, b * k, c * k], scale: place.scale }); } return this; } }
const PAINT: Finish = [0.34, 0.12, 0];

function face(p: Parts, L: Look, s: Size): void {
  const { headW: w, headH: h } = s, z = w * 0.44;
  p.put('head', rbox(w, h, w * 0.86, h * 0.34, 3), L.body, PAINT, { at: [0, h * 0.52, 0] }); p.put('head', rbox(w * 0.86, h * 0.78, 0.05, h * 0.2, 2), '#dfe6f2', [0.16, 1, 0], { at: [0, h * 0.53, z - 0.015] }); p.put('head', rbox(w * 0.74, h * 0.62, 0.05, h * 0.16, 2), L.face, FIN.gloss, { at: [0, h * 0.53, z + 0.002] });
  for (const k of [-1, 1]) { p.put('head', drum(h * 0.2, 0.06, 0.02, 14), L.trim, FIN.vinyl, { at: [k * w * 0.51, h * 0.52, 0], rot: [0, 0, Math.PI / 2] }); p.put('head', ball(w * 0.06, 8), P.glaze, [0.5, 0, 0.35], { at: [k * w * 0.27, h * 0.38, z + 0.022], scale: [1.2, 0.8, 0.3] }); }
  p.put('head', cyl(w * 0.2, w * 0.24, h * 0.2, 12), L.dark, FIN.rubber, { at: [0, -0.01, 0] });
  // two sets of eyes: pleased, and very surprised
  const glow: Finish = [0.5, 0, 2.3], r = w * 0.085, arc = () => ring(r, r * 0.3, 10, 6, Math.PI);
  for (const k of [-1, 1]) { p.put('eyes', arc(), L.eye, glow, { at: [k * w * 0.16, h * 0.03, 0.03] }); p.put('shock', ball(r * 1.15, 12), L.eye, glow, { at: [k * w * 0.16, h * 0.05, 0.026], scale: [1, 1.15, 0.3] }); p.put('shock', ball(r * 0.45, 8), L.face, FIN.matte, { at: [k * w * 0.16, h * 0.05, 0.026 + r * 0.3], scale: [1, 1, 0.3] }); }
  p.put('eyes', ring(w * 0.13, w * 0.022, 12, 6, Math.PI), L.eye, glow, { at: [0, -h * 0.07, 0.03], rot: [0, 0, Math.PI] }); p.put('shock', ring(w * 0.05, w * 0.022, 12, 6), L.eye, glow, { at: [0, -h * 0.15, 0.03] });
  p.put('antenna', cyl(0.012, 0.016, h * 0.36, 6), P.steel, FIN.steel, { at: [0, h * 0.18, 0] }); p.put('antenna', ball(h * 0.085, 10), L.trim, [0.4, 0, 0.7], { at: [0, h * 0.4, 0] });
}
function arms(p: Parts, L: Look, s: Size): void {
  p.both('arm', () => ball(s.arm * 1.75, 12), L.trim, PAINT); for (let i = 0; i < 4; i++) p.both('arm', () => ring(s.arm * 0.95, s.arm * 0.34, 12, 6), i % 2 ? L.dark : P.steel, i % 2 ? FIN.rubber : FIN.steel, { at: [0, -s.upper * (0.3 + i * 0.2), 0], rot: [Math.PI / 2, 0, 0] }); p.both('arm', () => cyl(s.arm * 0.8, s.arm * 0.8, s.upper, 10), L.dark, FIN.rubber, { at: [0, -s.upper / 2, 0] });
  p.both('fore', () => lathe([[0, s.arm], [s.arm * 1.05, s.arm * 0.6], [s.arm * 1.25, -s.fore * 0.5], [s.arm * 1.5, -s.fore * 0.78], [0, -s.fore * 0.8]], 14, 1), L.body, PAINT); p.both('fore', () => ring(s.arm * 1.35, s.arm * 0.4, 14, 6), L.trim, FIN.vinyl, { at: [0, -s.fore * 0.78, 0], rot: [Math.PI / 2, 0, 0] });
  p.both('fore', () => ball(s.glove, 12), P.white, FIN.vinyl, { at: [0, -s.fore - s.glove * 0.45, 0], scale: [0.8, 1, 1] }); p.both('fore', () => rbox(s.glove * 1.1, s.glove * 1.2, s.glove * 1.5, s.glove * 0.45, 2), P.white, FIN.vinyl, { at: [0, -s.fore - s.glove * 1.2, s.glove * 0.12] }); p.both('fore', () => pill(s.glove * 0.34, s.glove * 0.5, 7), P.white, FIN.vinyl, { at: [-s.glove * 0.5, -s.fore - s.glove * 0.55, s.glove * 0.85], rot: [0.7, 0, 0] });
}
function trunk(p: Parts, L: Look, s: Size): void {
  const b = s.base, w = s.bodyW, h = s.bodyH; p.put('wheel', ball(b * 0.82, 16), L.dark, FIN.rubber); for (let i = 0; i < 6; i++) p.put('wheel', ring(b * 0.8, b * 0.07, 16, 5), P.slate, FIN.rubber, { rot: [0, (i / 6) * Math.PI, 0] });
  p.put('base', lathe([[b * 0.55, b * 0.95], [b * 1.12, b * 0.9], [b * 1.1, b * 1.25], [b * 0.6, b * 1.7], [0, b * 1.7]], 20, 1), L.trim, PAINT); p.put('base', ring(b * 1.1, b * 0.08, 24, 6), P.steel, FIN.steel, { at: [0, b * 0.98, 0], rot: [Math.PI / 2, 0, 0] });
  p.put('body', lathe([[0, -0.02], [w * 0.62, 0], [w * 1.02, h * 0.22], [w, h * 0.55], [w * 0.8, h * 0.86], [w * 0.4, h * 1.02], [0, h * 1.04]], 22, 2), L.body, PAINT);
  p.put('body', ring(w * 0.94, w * 0.17, 24, 8), P.dough, FIN.matte, { at: [0, h * 0.16, 0], rot: [Math.PI / 2, 0, 0] }); p.put('body', ring(w * 0.95, w * 0.172, 24, 8), L.trim, FIN.gloss, { at: [0, h * 0.19, 0], rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + 0.2; p.put('body', pill(w * 0.03, w * 0.09, 5), [P.cream, P.mustard, P.sky][i % 3], FIN.vinyl, { at: [Math.cos(a) * w * 1.03, h * 0.19 + w * 0.13, Math.sin(a) * w * 1.03], rot: [1.3, a * 2, 0] }); }
  // bow tie, buttons
  const z = w * 0.86; for (const k of [-1, 1]) p.put('body', lathe([[0.01, 0], [w * 0.2, w * 0.3], [w * 0.16, w * 0.36], [0, w * 0.36]], 10, 1), L.trim, FIN.cloth, { at: [0, h * 0.84, z * 0.92], rot: [-0.2, 0, k * 1.57], scale: [1, 1, 0.5] }); p.put('body', ball(w * 0.1, 8), L.accent, FIN.cloth, { at: [0, h * 0.84, z * 0.96] }); for (let i = 0; i < 2; i++) p.put('body', drum(w * 0.07, 0.02, 0.006, 10), L.accent === P.cream ? P.mustard : L.accent, FIN.brass, { at: [0, h * (0.62 - i * 0.17), w * (0.98 + i * 0.03)], rot: [Math.PI / 2, 0, 0] });
}
const paper = (p: Parts, j: Joint, at: [number, number, number], n: number): void => { for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.34; p.put(j, rbox(0.11, 0.2, 0.008, 0.003, 1), i % 2 ? P.blush : P.white, FIN.matte, { at: [at[0] + Math.sin(a) * 0.13, at[1] - Math.cos(a) * 0.13, at[2] + i * 0.008], rot: [0, 0, a] }); p.put(j, rbox(0.08, 0.04, 0.01, 0.003, 1), P.rose, FIN.matte, { at: [at[0] + Math.sin(a) * 0.17, at[1] - Math.cos(a) * 0.17, at[2] + i * 0.008 + 0.002], rot: [0, 0, a] }); } };

function build(type: RobotType): Parts {
  const p = new Parts(), L = LOOKS[type], s = SIZES[type]; trunk(p, L, s); face(p, L, s); arms(p, L, s); const w = s.headW, h = s.headH;
  if (type === 'greeter') { // bellhop hat, leaflets, an eager badge
    p.put('hat', drum(w * 0.3, 0.14, 0.03, 18), L.trim, FIN.cloth, { at: [w * 0.08, 0.05, 0], rot: [0, 0, -0.16] }); p.put('hat', ring(w * 0.3, 0.018, 18, 6), L.accent, FIN.brass, { at: [w * 0.07, 0.0, 0], rot: [Math.PI / 2, 0.16, 0] }); p.put('hat', tube([[w * 0.36, 0.06, 0.05], [w * 0.3, -0.1, 0.2], [0, -0.22, 0.24], [-w * 0.34, -0.08, 0.18]], 0.008, 12, 5), L.accent, FIN.brass); paper(p, 'foreR', [0, -s.fore - 0.12, 0.08], 4); p.put('body', rbox(0.15, 0.085, 0.02, 0.01, 1), P.white, FIN.matte, { at: [0.12, s.bodyH * 0.66, s.bodyW * 0.9], rot: [-0.18, 0.35, 0] }); p.put('body', rbox(0.15, 0.03, 0.022, 0.005, 1), P.tomato, FIN.matte, { at: [0.12, s.bodyH * 0.66 + 0.028, s.bodyW * 0.9], rot: [-0.18, 0.35, 0] });
  } else if (type === 'usher') { // pillbox, epaulettes, and a rubber stamp the size of a hammer
    p.put('hat', drum(w * 0.34, 0.11, 0.03, 18), P.tomato, FIN.cloth, { at: [0, 0.035, 0] }); p.put('hat', rbox(w * 0.5, 0.02, 0.14, 0.01, 2), P.ink, FIN.gloss, { at: [0, 0.0, w * 0.36], rot: [0.3, 0, 0] }); p.both('arm', () => lathe([[0, 0.1], [0.09, 0.09], [0.12, 0.03], [0, 0.02]], 12, 1), L.trim, FIN.brass, { at: [0.02, 0, 0] }); for (let i = 0; i < 5; i++) p.both('arm', () => pill(0.01, 0.05, 5), L.trim, FIN.brass, { at: [0.09, -0.01, (i - 2) * 0.045] });
    const y = -s.fore - 0.1; p.put('foreR', cyl(0.045, 0.05, 0.3, 10), P.crust, FIN.vinyl, { at: [0, y, 0.18], rot: [Math.PI / 2, 0, 0] }); p.put('foreR', ball(0.075, 12), P.tomato, FIN.gloss, { at: [0, y, 0.0] }); p.put('foreR', rbox(0.3, 0.22, 0.09, 0.03, 2), P.crust, FIN.vinyl, { at: [0, y, 0.36] }); p.put('foreR', rbox(0.27, 0.19, 0.04, 0.015, 1), P.tomato, [0.5, 0, 0.5], { at: [0, y, 0.42] });
  } else if (type === 'bouncer') { // visor, earpiece, silver service
    p.put('head', rbox(w * 0.96, h * 0.26, 0.1, 0.04, 2), P.ink, FIN.gloss, { at: [0, h * 0.84, w * 0.4] }); p.put('hat', lathe([[0, 0.12], [0.1, 0.1], [0.15, 0], [0, 0]], 16, 1), L.trim, FIN.vinyl, { at: [0, -0.02, 0] }); p.put('head', tube([[w * 0.5, h * 0.4, 0.05], [w * 0.62, h * 0.1, 0.1], [w * 0.5, -0.06, 0.02]], 0.014, 10, 5), P.cream, FIN.rubber); p.both('arm', () => lathe([[0, 0.2], [0.17, 0.16], [0.23, 0.02], [0.19, -0.05], [0, -0.05]], 16, 1), L.accent, FIN.steel, { at: [0.04, 0, 0] });
    p.put('tray', lathe([[0, 0], [0.5, 0], [0.58, 0.05], [0.64, 0.06], [0.62, 0.08], [0.56, 0.07], [0.48, 0.025], [0, 0.025]], 28, 1), '#e3ebf7', [0.14, 1, 0], { rot: [Math.PI / 2, 0, 0], at: [-0.22, 0.02, 0.16] }); p.put('tray', ring(0.36, 0.02, 24, 6), P.mustard, FIN.brass, { at: [-0.22, 0.02, 0.19] }); p.put('tray', ring(0.13, 0.05, 18, 8), P.glaze, FIN.gloss, { at: [-0.22, 0.02, 0.2] });
  } else if (type === 'boss') { // top hat, sash, moustache, headset, armour
    p.put('hat', lathe([[0, 0], [w * 0.62, 0], [w * 0.64, 0.05], [w * 0.38, 0.08], [w * 0.36, 0.5], [w * 0.42, 0.56], [0, 0.56]], 26, 1), P.plum, FIN.cloth, { at: [0, -0.03, 0], rot: [0, 0, 0.1] }); p.put('hat', ring(w * 0.375, 0.045, 24, 8), P.glaze, FIN.gloss, { at: [0, 0.1, 0], rot: [Math.PI / 2, 0.1, 0] }); for (const k of [-1, 1]) p.put('head', tube([[0, h * 0.24, w * 0.5], [k * w * 0.16, h * 0.17, w * 0.52], [k * w * 0.36, h * 0.22, w * 0.47], [k * w * 0.42, h * 0.4, w * 0.44]], 0.045, 12, 8), P.cocoa, FIN.matte); p.put('head', tube([[w * 0.52, h * 0.5, 0], [w * 0.5, h * 0.05, w * 0.3], [w * 0.2, -0.02, w * 0.52]], 0.018, 12, 6), P.ink, FIN.rubber); p.put('head', ball(0.045, 8), P.tomato, FIN.glow, { at: [w * 0.2, -0.02, w * 0.52] });
    const sash: Array<[number, number, number]> = Array.from({ length: 9 }, (_, i) => { const k = i / 8, a = -0.95 + k * 1.9; return [Math.sin(a) * s.bodyW * 1.0, s.bodyH * (0.86 - k * 0.56), Math.cos(a) * s.bodyW * (0.86 + k * 0.17)]; }); p.put('body', tube(sash, 0.075, 20, 6), P.rose, FIN.cloth); for (const [x, y, z] of [[-0.3, 0.9, 0.62], [-0.44, 0.78, 0.62], [-0.18, 0.76, 0.76]] as const) p.put('body', drum(0.075, 0.03, 0.01, 12), P.lemon, FIN.brass, { at: [x, y, z + 0.06], rot: [Math.PI / 2 - 0.2, 0, 0] });
    p.both('plate', () => lathe([[0, 0.34], [0.26, 0.28], [0.38, 0.06], [0.36, -0.06], [0, -0.06]], 20, 1), P.cream, [0.2, 0.9, 0], { at: [0.06, 0.02, 0] }); p.both('plate', () => ring(0.36, 0.045, 24, 8), P.glaze, FIN.gloss, { at: [0.06, 0, 0], rot: [Math.PI / 2, 0, 0] }); p.both('plate', () => ball(0.08, 10), P.mustard, FIN.brass, { at: [0.06, 0.36, 0] });
    p.put('tray', lathe([[0, 0], [0.62, 0], [0.76, 0.06], [0.8, 0.08], [0.76, 0.1], [0.6, 0.03], [0, 0.03]], 30, 1), '#e3ebf7', [0.14, 1, 0], { rot: [Math.PI / 2, 0, 0], at: [-0.3, 0, 0.26] }); p.put('tray', lathe([[0, 0.34], [0.2, 0.32], [0.42, 0.14], [0.46, 0], [0, 0]], 26, 1), '#e3ebf7', [0.14, 1, 0], { rot: [Math.PI / 2, 0, 0], at: [-0.3, 0, 0.3] }); p.put('tray', ball(0.07, 10), P.glaze, FIN.gloss, { at: [-0.3, 0, 0.68] });
  }
  return p;
}

export interface Model { geo: THREE.BufferGeometry; rest: Record<Joint, [number, number, number]>; pancake: THREE.BufferGeometry; head: THREE.BufferGeometry }
const cache = new Map<RobotType, Model>();
/** Shapes are made once per visit to the game and shared by every robot of a type. */
export function model(type: RobotType): Model {
  const hit = cache.get(type); if (hit) return hit; const p = build(type), rest = offsets(SIZES[type]), world = {} as Record<Joint, THREE.Vector3>; for (const j of JOINTS) { world[j] = new THREE.Vector3(...rest[j]); const q = PARENT[j]; if (q) world[j].add(world[q]); }
  const head = join(p.list.filter((b) => ['head', 'eyes', 'hat', 'antenna'].includes(b.j)).map((b) => b.g.clone().translate(world[b.j].x - world.head.x, world[b.j].y - world.head.y, world[b.j].z - world.head.z)));
  const list = p.list.map(({ j, g }) => { const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), k = JOINTS.indexOf(j), o = world[j]; for (let i = 0; i < n; i++) { si[i * 4] = k; sw[i * 4] = 1; } g.translate(o.x, o.y, o.z); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); return g; });
  const geo = groundShade(join(list), 0.25), m: Model = { geo, rest, pancake: pancake(type), head }; cache.set(type, m); return m;
}
export const forgetModels = (): void => { for (const m of cache.values()) { m.geo.dispose(); m.pancake.dispose(); m.head.dispose(); } cache.clear(); };

/** What is left: a dented lid with the arms flung out. */
function pancake(type: RobotType): THREE.BufferGeometry {
  const L = LOOKS[type], s = SIZES[type], R = s.bodyW * 1.9 + 0.12, dent = (g: THREE.BufferGeometry, k: number): THREE.BufferGeometry => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z) / R; p.setXYZ(i, x * (1 + 0.07 * Math.sin(a * 3 + k) + 0.04 * Math.sin(a * 7 + k * 2)), p.getY(i) + r * r * 0.045 * (1 + Math.sin(a * 5 + k)) + 0.014 * Math.sin(x * 19 + k) * Math.cos(z * 17), z * (1 + 0.06 * Math.sin(a * 4 + k * 3))); } g.computeVertexNormals(); return g; };
  const out = [part(dent(lathe([[0, 0], [R * 0.9, 0], [R, 0.025], [R * 0.96, 0.06], [R * 0.7, 0.05], [R * 0.45, 0.075], [R * 0.2, 0.06], [0, 0.07]], 34, 1), 1), L.body, [0.3, 0.45, 0]), part(dent(ring(R * 0.62, 0.05, 32, 6).rotateX(Math.PI / 2), 1), L.trim, FIN.gloss, { at: [0, 0.055, 0], scale: [1, 0.6, 1] }), part(drum(R * 0.24, 0.05, 0.02, 16), L.dark, FIN.rubber, { at: [0.03, 0.07, -0.02], rot: [0.12, 0, 0.06] })];
  for (const k of [-1, 1]) { const a = k * 1.1 + 0.25; out.push(part(tube([[k * R * 0.6, 0.05, 0], [k * R * 1.0, 0.07, 0.1], [k * (R + s.upper * 0.8), 0.05, 0.3 * k]], s.arm * 0.75, 10, 6), L.dark, FIN.rubber, { scale: [1, 0.7, 1] }), part(rbox(s.glove * 2.2, 0.06, s.glove * 2.5, 0.03, 2), P.white, FIN.vinyl, { at: [k * (R + s.upper * 0.95), 0.045, 0.34 * k], rot: [0, a, 0] })); }
  for (let i = 0; i < 2; i++) { const pts: Array<[number, number, number]> = Array.from({ length: 15 }, (_, q) => [Math.cos(q * 1.25) * 0.05 + (i ? 0.16 : -0.2) + q * 0.006, 0.06 + q * 0.016, Math.sin(q * 1.25) * 0.05 + (i ? -0.14 : 0.12)]); out.push(part(tube(pts, 0.009, 34, 5), P.steel, FIN.steel)); }
  for (const k of [-1, 1]) out.push(part(slab([[0, 0], [0.13, 0.08], [0.13, -0.08]], 0.03, 0.01), L.trim, FIN.cloth, { at: [0, 0.095, R * 0.5], rot: [-Math.PI / 2, 0, k > 0 ? 0 : Math.PI], scale: s.bodyW * 3 })); return join(out);
}
