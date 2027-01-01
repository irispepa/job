import * as THREE from 'three';
import { FIN, ball, cyl, drum, join, lathe, part, rbox, ring, slab, tube, type Finish } from '../../kit/geo';
import { P } from '../../kit/palette';
import { toyMaterial } from '../../kit/materials';
import { Spring, damp } from '../../core/math';
import { SEATS } from './layout';

/** Four robot executives on their lunch break. They are courteous, hungry and very upright. */
const SUITS = ['#5b4a9c', P.rust, P.pine, '#3f5aa8'], SHELLS = [P.cream, '#ffd0dd', '#bfe6dc', '#ffe3a0'], TIES = [P.mustard, P.cream, P.tomato, P.glaze], PAINT: Finish = [0.34, 0.12, 0], LED: Finish = [0.5, 0, 2.2], EYE = '#9dfbe8';

function body(i: number): THREE.BufferGeometry {
  const suit = SUITS[i], g = [part(lathe([[0, -0.1], [0.24, -0.1], [0.28, 0.1], [0.27, 0.26], [0.17, 0.38], [0.08, 0.42], [0, 0.42]], 20, 1), suit, FIN.cloth, { scale: [1, 1, 0.74] }), part(slab([[-0.085, 0.4], [0.085, 0.4], [0, 0.06]], 0.05, 0.01), P.white, FIN.cloth, { at: [0, 0, 0.17], rot: [-0.18, 0, 0] }), part(slab([[-0.022, 0.37], [0.022, 0.37], [0.042, 0.13], [0, 0.07], [-0.042, 0.13]], 0.03, 0.008), TIES[i], FIN.gloss, { at: [0, 0, 0.195], rot: [-0.18, 0, 0] }), part(cyl(0.08, 0.1, 0.1, 12), P.ink, FIN.rubber, { at: [0, 0.43, 0] })];
  for (const k of [-1, 1]) g.push(part(slab([[0, 0], [0.11, 0.2], [0.135, 0.34], [0.07, 0.37]], 0.03, 0.01), suit, [0.7, 0, 0.1], { at: [0, 0.04, 0.19], rot: [-0.18, 0, 0], scale: [k, 1, 1] }), part(ball(0.1, 12), suit, FIN.cloth, { at: [k * 0.27, 0.27, 0], scale: [1, 0.8, 1] }));
  if (i === 1) for (let q = 0; q < 11; q++) { const a = (q / 10 - 0.5) * 2.4; g.push(part(ball(0.022, 8), P.white, FIN.gloss, { at: [Math.sin(a) * 0.14, 0.33 - Math.cos(a) * 0.06, 0.12 + Math.cos(a) * 0.09] })); } return join(g);
}
/** Forearms on the cloth, knife and fork at attention. */
function arms(i: number): THREE.BufferGeometry {
  const g: THREE.BufferGeometry[] = []; for (const k of [-1, 1]) { g.push(part(tube([[k * 0.27, 0.24, 0], [k * 0.34, 0.06, 0.1], [k * 0.25, 0.04, 0.3]], 0.05, 10, 7), SUITS[i], FIN.cloth), part(ring(0.05, 0.016, 12, 5), P.white, FIN.cloth, { at: [k * 0.25, 0.04, 0.3] }), part(ball(0.065, 10), P.white, FIN.vinyl, { at: [k * 0.24, 0.05, 0.36] }), part(cyl(0.011, 0.014, 0.2, 6), P.steel, FIN.steel, { at: [k * 0.24, 0.12, 0.37] })); if (k > 0) g.push(part(rbox(0.035, 0.15, 0.01, 0.004, 1), '#e3ebf7', FIN.steel, { at: [0.24, 0.27, 0.37] })); else { g.push(part(rbox(0.05, 0.03, 0.012, 0.004, 1), '#e3ebf7', FIN.steel, { at: [-0.24, 0.23, 0.37] })); for (const q of [-1, 0, 1]) g.push(part(cyl(0.005, 0.006, 0.09, 5), '#e3ebf7', FIN.steel, { at: [-0.24 + q * 0.019, 0.28, 0.37] })); } } return join(g);
}
function head(i: number): THREE.BufferGeometry {
  const w = 0.44, h = 0.36, g = [part(rbox(w, h, 0.36, 0.12, 2), SHELLS[i], PAINT, { at: [0, h / 2, 0] }), part(rbox(w * 0.84, h * 0.72, 0.05, 0.07, 1), '#dfe6f2', [0.16, 1, 0], { at: [0, h * 0.5, 0.165] }), part(rbox(w * 0.74, h * 0.58, 0.05, 0.055, 1), '#2c1a44', FIN.gloss, { at: [0, h * 0.5, 0.18] })]; for (const k of [-1, 1]) g.push(part(cyl(0.055, 0.07, 0.05, 12), TIES[i], FIN.vinyl, { at: [k * w * 0.52, h * 0.5, 0], rot: [0, 0, Math.PI / 2] }));
  if (i === 0) g.push(part(lathe([[0, 0], [0.19, 0], [0.19, 0.015], [0.115, 0.025], [0.11, 0.16], [0.125, 0.18], [0, 0.18]], 20, 0), P.ink, FIN.cloth, { at: [0, h - 0.01, 0], rot: [0, 0, 0.1] }), part(ring(0.07, 0.011, 18, 6), P.mustard, FIN.brass, { at: [0.085, h * 0.56, 0.215] }), part(tube([[0.15, 0.17, 0.2], [0.2, 0.06, 0.18], [0.16, -0.04, 0.14]], 0.006, 8, 5), P.mustard, FIN.brass));
  else if (i === 1) { for (let q = 0; q < 8; q++) { const a = q * 2.4, d = Math.sqrt(q / 8) * 0.14; g.push(part(ball(0.075, 10), '#b9a8d6', FIN.matte, { at: [Math.cos(a) * d, h + 0.03 - d * 0.25, Math.sin(a) * d] })); } for (const k of [-1, 1]) g.push(part(ball(0.03, 8), P.mustard, FIN.brass, { at: [k * 0.25, 0.08, 0.02] })); }
  else if (i === 2) { g.push(part(cyl(0.012, 0.014, 0.12, 6), P.steel, FIN.steel, { at: [0, h + 0.05, 0] }), part(ball(0.035, 10), P.tomato, [0.4, 0, 0.8], { at: [0, h + 0.13, 0] }), part(tube([[0.24, h * 0.5, 0.03], [0.24, 0.06, 0.16], [0.1, 0.03, 0.24]], 0.01, 10, 5), P.ink, FIN.rubber), part(ball(0.024, 8), P.ink, FIN.rubber, { at: [0.1, 0.03, 0.24] })); }
  else for (const k of [-1, 1]) g.push(part(tube([[0, 0.1, 0.22], [k * 0.07, 0.07, 0.23], [k * 0.16, 0.1, 0.21], [k * 0.19, 0.16, 0.19]], 0.022, 10, 6), P.cocoa, FIN.matte), part(slab([[-0.06, 0], [0.06, 0], [0.05, 0.03], [-0.05, 0.03]], 0.03, 0.006), P.cocoa, FIN.matte, { at: [k * 0.09, h * 0.84, 0.2], rot: [0, 0, -k * 0.3] }));
  return join(g);
}
const arc = (r: number, up: boolean, x: number, y: number): THREE.BufferGeometry => part(ring(r, r * 0.3, 10, 5, Math.PI), EYE, LED, { at: [x, y, 0], rot: [0, 0, up ? 0 : Math.PI] });
const MOOD = {
  calm: () => join([-1, 1].map((k) => part(ball(0.036, 10), EYE, LED, { at: [k * 0.075, 0, 0], scale: [1, 1.15, 0.3] })).concat([part(rbox(0.09, 0.014, 0.01, 0.004, 1), EYE, LED, { at: [0, -0.075, 0] })])),
  happy: () => join([arc(0.036, true, -0.075, 0), arc(0.036, true, 0.075, 0), arc(0.055, false, 0, -0.045)]),
  wow: () => join([-1, 1].map((k) => part(ball(0.05, 12), EYE, LED, { at: [k * 0.08, 0.01, 0], scale: [1, 1.1, 0.3] })).concat([part(ring(0.024, 0.01, 12, 5), EYE, LED, { at: [0, -0.075, 0] })])),
  cross: () => join([...[-1, 1].map((k) => part(rbox(0.075, 0.03, 0.012, 0.008, 1), '#ffb07a', LED, { at: [k * 0.078, 0.005, 0], rot: [0, 0, k * 0.42] })), part(ring(0.05, 0.012, 10, 5, Math.PI), '#ffb07a', LED, { at: [0, -0.1, 0] })]),
};
export type DinerMood = keyof typeof MOOD;

const DY = 0.8, DZ = -2.32;
interface Diner { root: THREE.Group; head: THREE.Group; lean: Spring; nod: Spring; mood: DinerMood; wow: number; happy: number; look: number; phase: number }
export class Diners {
  readonly group = new THREE.Group(); readonly list: Diner[] = []; private readonly eyes = {} as Record<DinerMood, THREE.InstancedMesh>; private readonly M = new THREE.Matrix4(); private t = 0;
  constructor() {
    const mat = toyMaterial(); SEATS.forEach((x, i) => { const root = new THREE.Group(), h = new THREE.Group(), b = new THREE.Mesh(join([body(i), arms(i)]), mat); h.position.set(0, 0.46, 0.02); h.add(new THREE.Mesh(head(i), mat)); root.add(b, h); root.position.set(x, DY, DZ); this.group.add(root); this.list.push({ root, head: h, lean: new Spring(0, 0, 130, 11), nod: new Spring(0, 0, 180, 10), mood: 'calm', wow: 0, happy: 0, look: 0, phase: i * 1.7 }); });
    for (const m of Object.keys(MOOD) as DinerMood[]) { const e = new THREE.InstancedMesh(MOOD[m](), mat, 4); e.frustumCulled = false; this.eyes[m] = e; this.group.add(e); }
  }
  /** Everybody leans in for a good slam. The one being served is overcome. */
  gasp(seat: number, big: boolean): void { this.list.forEach((d, i) => { const near = i === seat; if (!big && !near) return; d.wow = big ? 0.75 : 0.35; d.happy = near ? 3.4 : big ? 1.5 : 0; d.lean.kick(near ? 5 : 3.4 - Math.abs(i - seat) * 0.5); d.nod.kick(near ? -5 : -3); d.look = Math.sign(seat - i) * Math.min(1, Math.abs(seat - i)) * 0.5; }); }
  cheer(): void { for (const d of this.list) { d.happy = 99; d.nod.kick(-4); } }
  /** `worry` runs 0 to 1 as patience runs out, or -1 for nobody waiting. */
  update(dt: number, worry: readonly number[], eating: readonly number[], dark: boolean): void {
    this.t += dt; const count = { calm: 0, happy: 0, wow: 0, cross: 0 }; this.list.forEach((d, i) => {
      d.wow = Math.max(0, d.wow - dt); d.happy = Math.max(0, d.happy - dt); const w = worry[i], eat = eating[i] > 0, t = this.t * 1.2 + d.phase; d.lean.target = d.wow > 0 ? 0.3 : eat ? 0.16 + Math.sin(this.t * 13 + i) * 0.03 : w > 0.6 ? 0.14 : 0.02; d.lean.step(dt); d.nod.target = eat && d.wow <= 0 ? Math.sin(this.t * 13 + i) * 0.16 : 0; d.nod.step(dt); if (d.wow <= 0) d.look = damp(d.look, Math.sin(t * 0.6) * 0.35 * (w > 0.5 ? 0.2 : 1), 3, dt);
      const shake = w > 0.72 ? Math.sin(this.t * 34) * 0.012 * w : 0; d.root.rotation.x = d.lean.x; d.root.position.x = SEATS[i] + shake; d.root.position.y = DY + Math.sin(t) * 0.006; d.root.position.z = DZ + d.lean.x * 0.3; d.head.rotation.set(d.nod.x + d.lean.x * -0.4, d.look, Math.sin(t * 0.8) * 0.05);
      d.mood = d.wow > 0 ? 'wow' : d.happy > 0 || eat ? 'happy' : dark ? 'wow' : w > 0.62 ? 'cross' : 'calm'; d.root.updateMatrixWorld(true); this.eyes[d.mood].setMatrixAt(count[d.mood]++, this.M.makeTranslation(0, 0.19, 0.212).premultiply(d.head.matrixWorld));
    });
    for (const m of Object.keys(this.eyes) as DinerMood[]) { this.eyes[m].count = count[m]; this.eyes[m].visible = count[m] > 0; this.eyes[m].instanceMatrix.needsUpdate = true; }
  }
  warm(): void { for (const e of Object.values(this.eyes)) { e.count = 1; e.visible = true; } }
}
export { drum };
