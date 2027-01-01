import * as THREE from 'three';
import { Rng } from '../../core/rng';
import { FIN, ball, cyl, drum, join, lathe, part, rbox, ring, slab, tube, type Finish, type V3 } from '../../kit/geo';
import { P } from '../../kit/palette';
import { MENU, type Recipe } from './layout';
import { cookPhase, type Item } from './sim';
import { chamfer } from './set';

/** How a dish looks at each moment. Every state has its own shape or colour, so one glance is enough. */
export type Look = 'raw' | 'cut' | 'pale' | 'half' | 'done' | 'smoke' | 'burnt' | 'bowl' | 'dressed' | 'lit' | 'served';
type G = THREE.BufferGeometry;
const TAU = Math.PI * 2, COALS: Finish = [0.95, 0, 0];
const SPR = [P.cream, P.mustard, P.teal, P.sky, P.tomato];

const bun = (r: number, color: string, at: V3, rot: V3 = [0, 0, 0], fin: Finish = FIN.matte): G => part(ring(r * 0.62, r * 0.42, 18, 8).rotateX(Math.PI / 2), color, fin, { at, rot, scale: [1, 0.86, 1] });
/** A doughnut cheap enough to stack by the dozen: dough, a dripping cap and a few loud sprinkles. */
function glazed(r: number, at: V3, seed: number, glaze: string = P.glaze): G[] {
  const q = new Rng(seed), t = r * 0.42, g = ring(r * 0.62, t * 1.09, 22, 8).rotateX(Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), th = Math.atan2(z, x), edge = -t * (0.12 + 0.22 * Math.sin(th * 5 + seed)); if (y < edge) { const d = Math.hypot(x, z), c = r * 0.62; p.setXYZ(i, (x / d) * (c + (d - c) * 0.8), edge, (z / d) * (c + (d - c) * 0.8)); } } g.computeVertexNormals();
  const out = [bun(r, P.dough, at), part(g, glaze, FIN.gloss, { at: [at[0], at[1] + 0.008, at[2]], scale: [1, 0.9, 1] })];
  for (let i = 0; i < 12; i++) { const a = q.range(0, TAU), e = q.range(0.5, 2.3), d = r * 0.62 + Math.cos(e) * t * 1.08; out.push(part(cyl(0.011, 0.011, 0.05, 4), q.pick(SPR), FIN.vinyl, { at: [at[0] + Math.cos(a) * d, at[1] + Math.sin(e) * t * 0.98 + 0.012, at[2] + Math.sin(a) * d], rot: [Math.PI / 2, q.range(0, 6), 0] })); } return out;
}
const trio = (c: string, fin: Finish = FIN.matte, up = 0): G => join([0, 1, 2].map((i) => { const a = (i / 3) * TAU + 0.5; return bun(0.165, c, [Math.cos(a) * 0.155, 0.07 + up, Math.sin(a) * 0.15], [0.12 * Math.cos(a), i, 0.12 * Math.sin(a)], fin); }));

const carrot = (at: V3, rot: V3, k = 1): G[] => [part(lathe([[0, 0], [0.018, 0.02], [0.06, 0.26], [0.045, 0.3], [0, 0.31]], 10), '#ff8a2b', FIN.vinyl, { at, rot, scale: k }), ...[-1, 0, 1].map((i) => part(lathe([[0, 0], [0.018, 0.05], [0, 0.16]], 6, 0).translate(0, 0.3, 0).rotateZ(i * 0.22), '#3fae6a', FIN.vinyl, { at, rot, scale: k }))];
/** What the pot is full of. */
const broth = (c: string, chunks: string[], fin: Finish): G => { const q = new Rng(4), out = [part(drum(0.205, 0.03, 0.008, 22), c, fin, { at: [0, 0.325, 0] })]; for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.04 + (i / 9) * 0.13; out.push(part(chamfer(0.06, 0.05, 0.06, 0.014), chunks[i % chunks.length], FIN.vinyl, { at: [Math.cos(a) * d, 0.345, Math.sin(a) * d], rot: [q.range(0, 1), q.range(0, 3), 0] })); } return join(out); };
const bowl = (c: string): G[] => [part(lathe([[0.1, 0], [0.14, 0.01], [0.24, 0.13], [0.265, 0.19], [0.24, 0.19], [0.13, 0.05], [0, 0.04]], 26, 1), P.teal, FIN.gloss), part(ring(0.252, 0.014, 26, 6).rotateX(Math.PI / 2), P.cream, FIN.gloss, { at: [0, 0.19, 0] }), part(drum(0.235, 0.02, 0.006, 24), c, FIN.gloss, { at: [0, 0.165, 0] })];

const SHEET = '#ffe2a0', SAUCE = '#e5452e', CHEESE = '#ffcf4a';
/** A square dish with wavy sheets poking out. */
function bake(top: string, sheet: string, sauce: string, blobs: string, fin: Finish): G {
  const out = [part(rbox(0.56, 0.16, 0.42, 0.05, 1), P.sky, FIN.gloss, { at: [0, 0.09, 0] })]; for (const k of [-1, 1]) out.push(part(rbox(0.07, 0.045, 0.2, 0.02, 1), P.sky, FIN.gloss, { at: [k * 0.3, 0.14, 0] }));
  out.push(part(rbox(0.49, 0.05, 0.35, 0.02, 1), sauce, FIN.gloss, { at: [0, 0.17, 0] }), part(rbox(0.47, 0.035, 0.33, 0.015, 1), sheet, FIN.matte, { at: [0, 0.2, 0], rot: [0, 0.05, 0] }), part(rbox(0.46, 0.045, 0.32, 0.02, 1), top, fin, { at: [0, 0.232, 0], rot: [0, -0.03, 0] }));
  const q = new Rng(8); for (let i = 0; i < 9; i++) out.push(part(ball(q.range(0.03, 0.055), 8), blobs, fin, { at: [q.range(-0.18, 0.18), 0.25, q.range(-0.11, 0.11)], scale: [1, 0.35, 1] })); return join(out);
}
const slice = (): G[] => { const out: G[] = []; for (let i = 0; i < 4; i++) out.push(part(rbox(0.36, 0.045, 0.27, 0.018, 1), SHEET, FIN.matte, { at: [0, 0.035 + i * 0.092, 0], rot: [0, (i % 2 ? 1 : -1) * 0.06, 0] }), part(rbox(0.375, 0.05, 0.285, 0.022, 1), i % 2 ? CHEESE : SAUCE, FIN.gloss, { at: [0, 0.08 + i * 0.092, 0], rot: [0, (i % 2 ? -1 : 1) * 0.05, 0] })); out.push(part(rbox(0.4, 0.05, 0.3, 0.02, 1), '#f5a52e', FIN.gloss, { at: [0, 0.405, 0] })); for (const [x, z] of [[-0.15, 0.15], [0.06, 0.155], [0.16, 0.15]] as const) out.push(part(lathe([[0, 0], [0.03, 0.03], [0.022, 0.14], [0, 0.15]], 8), '#f5a52e', FIN.gloss, { at: [x, 0.28, z] })); for (const k of [-1, 1]) out.push(part(ball(0.06, 8), '#3fae6a', FIN.vinyl, { at: [k * 0.05, 0.445, 0], scale: [1.1, 0.25, 0.6], rot: [0, k * 0.7, k * 0.3] })); return out; };

/** A fluted dome, like a jelly with a mortgage. */
const dome = (c: string, fin: Finish, k = 1): G => { const g = lathe([[0, 0], [0.235, 0], [0.245, 0.03], [0.215, 0.13], [0.15, 0.235], [0.07, 0.28], [0, 0.285]], 30, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + 0.055 * Math.cos(a * 10); p.setX(i, p.getX(i) * f * k); p.setZ(i, p.getZ(i) * f * k); } g.computeVertexNormals(); return part(g, c, fin); };
const mould = (fill: string, fin: Finish, rise: number): G => join([part(lathe([[0, 0], [0.13, 0], [0.16, 0.02], [0.235, 0.2], [0.255, 0.22], [0.235, 0.23], [0.2, 0.2], [0, 0.19]], 20, 0), '#f08a4e', FIN.brass), part(ball(0.215, 18), fill, fin, { at: [0, 0.2, 0], scale: [1, 0.22 + rise, 1] })]);
const currants = (c: string): G[] => Array.from({ length: 12 }, (_, i) => { const a = i * 2.4, e = 0.25 + (i / 12) * 1.1; return part(ball(0.022, 6), c, FIN.vinyl, { at: [Math.cos(a) * Math.cos(e) * 0.215, Math.sin(e) * 0.27, Math.sin(a) * Math.cos(e) * 0.215] }); });
const custard = (): G => { const g = lathe([[0, 0.318], [0.06, 0.312], [0.14, 0.262], [0.2, 0.19], [0.215, 0.16], [0.2, 0.15], [0.12, 0.2], [0, 0.25]], 60, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), d = Math.hypot(p.getX(i), p.getZ(i)); if (d > 0.13) p.setY(i, p.getY(i) - 0.03 - 0.04 * Math.sin(a * 5) * ((d - 0.13) / 0.08)); } g.computeVertexNormals(); return part(g, CHEESE, FIN.gloss, { scale: [1.08, 1, 1.08] }); };
const holly = (): G[] => [...[0, 1, 2].map((i) => part(ball(0.03, 8), P.tomato, FIN.gloss, { at: [Math.cos(i * 2.1) * 0.026, 0.335, Math.sin(i * 2.1) * 0.026] })), ...[-1, 1].map((k) => part(slab([[0, 0], [0.05, 0.035], [0.1, 0.03], [0.15, 0], [0.1, -0.03], [0.05, -0.035]], 0.014, 0.004), '#2c9a5c', FIN.vinyl, { at: [k * 0.02, 0.33, 0], rot: [-Math.PI / 2 + 0.3, 0, k > 0 ? 0.2 : Math.PI - 0.2] }))];

const BUILD: Record<Recipe, Partial<Record<Look, () => G>>> = {
  tower: {
    raw: () => trio('#fbeccb'), pale: () => trio('#f7e2b8', FIN.vinyl, 0.1), half: () => trio('#f0c27e', FIN.vinyl, 0.1), done: () => trio('#dc8f36', FIN.vinyl, 0.1), smoke: () => trio('#8d4e24', FIN.matte, 0.1), burnt: () => trio('#33221f', COALS, 0.1), bowl: () => trio('#dc8f36', FIN.vinyl),
    dressed: () => join([...glazed(0.215, [0, 0.09, 0], 1), ...glazed(0.18, [0.012, 0.245, 0], 4), ...glazed(0.145, [-0.008, 0.375, 0], 7)]),
    served: () => join([...glazed(0.23, [0, 0.1, 0], 1), ...glazed(0.195, [0.012, 0.265, 0], 4), ...glazed(0.16, [-0.008, 0.41, 0], 7), part(ball(0.055, 12), P.tomato, FIN.gloss, { at: [0, 0.5, 0] }), part(tube([[0, 0.54, 0], [0.01, 0.6, 0], [0.05, 0.64, 0]], 0.008, 6, 5), P.pine, FIN.vinyl)]),
  },
  soup: {
    raw: () => join([...carrot([-0.06, 0.05, 0.08], [0.2, 0.5, 1.75]), ...carrot([0.16, 0.05, -0.06], [0, -0.4, 1.5], 0.9), part(ball(0.11, 14), P.tomato, FIN.gloss, { at: [0.1, 0.1, 0.1], scale: [1, 0.86, 1] }), part(lathe([[0, 0], [0.07, 0.01], [0.1, 0.08], [0.05, 0.15], [0.012, 0.2], [0, 0.2]], 14), '#e9c7ef', FIN.gloss, { at: [-0.1, 0, -0.06] })]),
    cut: () => { const q = new Rng(2), c = ['#ff8a2b', P.tomato, '#ff8a2b', '#e9c7ef', '#5fbf7a']; return join(Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, d = Math.sqrt(i / 22) * 0.2; return part(chamfer(0.075, 0.06, 0.075, 0.016), c[i % 5], FIN.vinyl, { at: [Math.cos(a) * d, 0.035 + (0.2 - d) * 0.55, Math.sin(a) * d * 0.85], rot: [q.range(0, 3), q.range(0, 3), 0] }); })); },
    pale: () => broth('#cfe3c4', ['#ff8a2b', P.tomato, '#5fbf7a'], FIN.gloss), half: () => broth('#f2c66a', ['#ff8a2b', P.tomato, '#5fbf7a'], FIN.gloss), done: () => broth('#ff8a1f', ['#ffc04a', P.tomato, '#5fbf7a'], [0.12, 0, 0.12]), smoke: () => broth('#9c4a1e', ['#6b3018', '#7a3a1a'], FIN.matte), burnt: () => broth('#2a1a1d', ['#3d2a28', '#1f1316'], COALS),
    bowl: () => join(bowl('#ff8a1f')), served: () => join([...bowl('#ff8a1f'), part(ring(0.11, 0.016, 20, 6, 5).rotateX(Math.PI / 2), P.cream, FIN.gloss, { at: [0, 0.178, 0] }), ...[0, 1, 2].map((i) => part(chamfer(0.075, 0.06, 0.075, 0.014), P.dough, FIN.matte, { at: [Math.cos(i * 2.1) * 0.08, 0.2, Math.sin(i * 2.1) * 0.08], rot: [0.3, i, 0.2] })), part(ball(0.05, 8), '#3fae6a', FIN.vinyl, { at: [0, 0.2, 0], scale: [1.4, 0.3, 0.7] })]),
  },
  lasagna: {
    raw: () => join([...[0, 1, 2, 3].map((i) => part(rbox(0.4, 0.028, 0.28, 0.01, 1), i % 2 ? SHEET : '#ffd684', FIN.matte, { at: [-0.03, 0.02 + i * 0.03, 0], rot: [0, (i - 1.5) * 0.12, 0] })), part(cyl(0.07, 0.07, 0.17, 14), SAUCE, FIN.gloss, { at: [0.15, 0.2, -0.03] }), part(cyl(0.074, 0.074, 0.03, 14), P.cream, FIN.steel, { at: [0.15, 0.295, -0.03] }), part(slab([[-0.12, 0], [0.12, 0], [0.12, 0.1]], 0.1, 0.01), CHEESE, FIN.vinyl, { at: [-0.1, 0.125, 0.02] })]),
    cut: () => bake('#fff3d2', SHEET, SAUCE, '#ffe9a8', FIN.matte), pale: () => bake('#fff3d2', SHEET, SAUCE, '#ffe9a8', FIN.matte), half: () => bake('#ffe08a', SHEET, SAUCE, '#ffcf5a', FIN.vinyl), done: () => bake('#f7a62c', '#f2b84e', '#d8361f', '#ffdc62', FIN.gloss), smoke: () => bake('#8a4a1e', '#7a3f1c', '#6b2416', '#5a2d16', FIN.matte), burnt: () => bake('#2f2020', '#3a2724', '#2a1818', '#4a322c', COALS), bowl: () => bake('#f7a62c', '#f2b84e', '#d8361f', '#ffdc62', FIN.gloss), served: () => join(slice()),
  },
  pudding: {
    raw: () => mould('#ecc79a', FIN.gloss, 0), pale: () => mould('#ecc79a', FIN.gloss, 0).translate(0, 0.2, 0), half: () => mould('#c98a4e', FIN.vinyl, 0.25).translate(0, 0.2, 0), done: () => mould('#8a4424', FIN.vinyl, 0.6).translate(0, 0.2, 0), smoke: () => mould('#54291c', FIN.matte, 0.7).translate(0, 0.2, 0), burnt: () => mould('#291a1c', COALS, 0.5).translate(0, 0.2, 0), bowl: () => mould('#8a4424', FIN.vinyl, 0.6),
    dressed: () => join([dome('#8a4424', FIN.vinyl), ...currants('#3b1d22')]), lit: () => join([dome('#8a4424', FIN.vinyl), ...currants('#3b1d22'), custard(), ...holly()]), served: () => join([dome('#8a4424', FIN.vinyl), ...currants('#3b1d22'), custard(), ...holly()]),
  },
};
const cache = new Map<string, G>();
export function food(r: Recipe, look: Look): G { const k = `${r}:${look}`; let g = cache.get(k); if (!g) { g = (BUILD[r][look] ?? BUILD[r].raw!)(); cache.set(k, g); } return g; }
/** Cut everything during loading, so the first plate never stutters. */
export const allFood = (): G[] => (Object.keys(BUILD) as Recipe[]).flatMap((r) => (Object.keys(BUILD[r]) as Look[]).map((l) => food(r, l)));
export const forgetFood = (): void => { for (const g of cache.values()) g.dispose(); cache.clear(); };

/** Pick the look from the rules. `k` is the kitchen timer setting. */
export function lookOf(i: Item, k: number): Look {
  const s = MENU[i.recipe].steps[i.step], r = i.recipe;
  if (i.state === 'burnt') return 'burnt'; if (i.spot === 'pass') return 'served';
  if (i.state === 'held' && i.hot) return cookPhase(i, k) === 'smoke' ? 'smoke' : 'bowl';
  if (s?.cook && (i.state === 'cook' || i.state === 'work')) { const p = cookPhase(i, k); return p === 'raw' ? (i.cook > s.cook * 0.5 ? 'half' : 'pale') : p === 'gold' || p === 'done' ? 'done' : p === 'smoke' ? 'smoke' : 'burnt'; }
  if (!s) return r === 'tower' ? 'dressed' : r === 'pudding' ? 'lit' : 'bowl'; if (i.step === 0) return i.state === 'work' && (r === 'soup' || r === 'lasagna') && i.t > 0.34 ? 'cut' : 'raw';
  if (r === 'tower' && i.state === 'work' && i.t > 0.3) return 'dressed'; return r === 'soup' || r === 'lasagna' ? 'cut' : r === 'pudding' ? (i.state === 'work' ? 'dressed' : 'bowl') : 'bowl';
}

export const plateGeo = (): G => join([part(lathe([[0, 0], [0.19, 0], [0.21, 0.012], [0.33, 0.045], [0.345, 0.055], [0.33, 0.062], [0.2, 0.03], [0, 0.026]], 32, 0), P.white, FIN.gloss), part(ring(0.318, 0.011, 32, 5).rotateX(Math.PI / 2), P.glaze, FIN.gloss, { at: [0, 0.056, 0] })]);
export const dirtyPlateGeo = (): G => join([plateGeo(), part(ball(0.1, 10), '#a4562c', FIN.gloss, { at: [0.05, 0.03, 0.02], scale: [1.2, 0.12, 0.8] }), part(ball(0.05, 8), P.rose, FIN.gloss, { at: [-0.1, 0.034, -0.06], scale: [1, 0.2, 1] }), part(chamfer(0.06, 0.03, 0.05, 0.01), P.dough, FIN.matte, { at: [-0.04, 0.045, 0.1] })]);
