import * as THREE from 'three';
import { FIN, ball, drum, join, lathe, part, rbox, ring, type V3 } from '../../kit/geo';
import { P } from '../../kit/palette';
import { glazePortrait } from '../../kit/props';
import { Rng } from '../../core/rng';
import { BACK, FRONT, SEATS, SPOTS, TOP, WALL } from './layout';
import { KitchenSet, label, poster } from './set';

/** Copper, used on everything he is proud of. */
export const COPPER = '#f08a4e';
const TEAL = '#2b9fa6', TEAL2 = '#47b3b4', TEAL3 = '#1f8b97', CREAM = '#f7ead6', H = 3.7, HALF = 5.9;
/** Heat lamps hang between the seats, so nobody's face is behind one. */
export const LAMPS = [-1.56, -0.78, 0, 0.78, 1.56] as const;
const PASS = { x: 1.72, y0: 1.0, y1: 2.34 }, DOOR = { x0: 4.2, x1: 5.16, y1: 2.24 };

/** Barnaby Glaze's executive kitchen, and a slice of the dining room behind it. */
export function dressKitchen(s: KitchenSet): void {
  const r = new Rng(12);
  // shell: teal tiles to shoulder height, a cream band, then warm plaster
  s.plane(HALF * 2, 3.6, [0, 0, 0.2], 'up', { mat: 'tile', color: '#e9cdb4' }, 0.3);
  const wall = (x0: number, x1: number, y0: number, y1: number): void => { s.plane(x1 - x0, y1 - y0, [(x0 + x1) / 2, (y0 + y1) / 2, WALL], 's', { mat: 'plaster', color: y0 > 2.3 ? '#f6c3b2' : CREAM }, 0.3); };
  wall(-HALF, -PASS.x, 0, 2.44); wall(PASS.x, DOOR.x0, 0, 2.44); wall(DOOR.x1, HALF, 0, 2.44); wall(-PASS.x, PASS.x, 0, PASS.y0); wall(-PASS.x, PASS.x, PASS.y1, 2.44); wall(DOOR.x0, DOOR.x1, DOOR.y1, 2.44); s.plane(HALF * 2, H - 2.44, [0, (H + 2.44) / 2, WALL], 's', { mat: 'plaster', color: '#f6c3b2' }, 0.3);
  const holes: Array<[number, number, number, number]> = [[-PASS.x, PASS.y0, PASS.x, PASS.y1], [DOOR.x0, 0, DOOR.x1, DOOR.y1]];
  s.tiles(-HALF, HALF, 0.84, 2.34, 0.215, { at: [0, 0, WALL] }, (_i, j, q) => (j === 6 ? P.glaze : q.chance(0.1) ? TEAL2 : q.chance(0.12) ? TEAL3 : TEAL), holes); s.box(HALF * 2, 0.07, 0.09, { mat: 'gold', color: P.mustard, at: [0, 2.38, WALL + 0.04], blocks: false });
  for (const k of [-1, 1]) { s.plane(3.6, H, [k * HALF, H / 2, 0.2], k < 0 ? 'e' : 'w', { mat: 'plaster', color: '#efb0a4' }, 0.4); s.tiles(-1.6, 2, 0.1, 2.34, 0.215, { at: [k * (HALF - 0.005), 0, 0.2], rot: [0, -k * Math.PI / 2, 0] }, (_i, j, q) => (j === 9 ? P.glaze : q.chance(0.2) ? TEAL2 : TEAL), [], 9); }
  s.box(HALF * 2, 0.2, 0.2, { mat: 'plaster', color: P.cream, at: [0, H - 0.1, WALL + 0.08], r: 0.06, blocks: false });
  backCounter(s); frontCounter(s); pass(s); hood(s); oven(s); corner(s); dining(s, r); shelves(s, r);
}

/** Cupboards with brass handles and a worktop. */
function cupboards(s: KitchenSet, x0: number, x1: number, z: number, face: 1 | -1, top: 'metal' | 'wood', depth = 0.84): void {
  const w = x1 - x0, n = Math.max(1, Math.round(w / 0.62)), cx = (x0 + x1) / 2;
  s.box(w, 0.74, depth - 0.12, { mat: 'paint', color: '#f6c6b4', at: [cx, 0.45, z], r: 0.02, contact: true }); s.box(w, 0.1, depth - 0.2, { mat: 'paint', color: P.plum, at: [cx, 0.05, z], blocks: false });
  s.box(w + 0.02, 0.09, depth, top === 'metal' ? { mat: 'metal', color: '#c9d2e0', at: [cx, TOP - 0.05, z], r: 0.03 } : { mat: 'glazed', color: '#ffeeda', at: [cx, TOP - 0.05, z], r: 0.03 });
  for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) * w) / n; s.box(w / n - 0.07, 0.58, 0.05, { mat: 'paint', color: '#ffd8c6', at: [x, 0.48, z + face * (depth / 2 - 0.05)], r: 0.02, blocks: false }); s.box(0.2, 0.035, 0.05, { mat: 'gold', color: P.mustard, at: [x, 0.68, z + face * (depth / 2)], r: 0.015, blocks: false }); }
}
function backCounter(s: KitchenSet): void {
  cupboards(s, -5.7, -PASS.x - 0.02, BACK, 1, 'metal'); cupboards(s, PASS.x + 0.02, 3.55, BACK, 1, 'metal'); s.box(PASS.x * 2, 0.86, 0.72, { mat: 'paint', color: '#f6c6b4', at: [0, 0.45, BACK], r: 0.02, contact: true });
  for (let i = 0; i < 5; i++) s.box(0.6, 0.62, 0.05, { mat: 'paint', color: P.blush, at: [(i - 2) * 0.67, 0.5, BACK + 0.36], r: 0.02, blocks: false });
  // deep fryer: a steel tub with two wells
  const fx = (SPOTS.fryer0.x + SPOTS.fryer1.x) / 2; s.box(1.56, 0.3, 0.8, { mat: 'metal', color: '#dfe6f0', at: [fx, TOP - 0.06, BACK + 0.02], r: 0.05 }); s.box(1.4, 0.2, 0.05, { mat: 'paint', color: P.tomato, at: [fx, 0.72, BACK + 0.42], r: 0.02, blocks: false }); for (const x of [fx - 0.5, fx, fx + 0.5]) s.add(drum(0.05, 0.05, 0.01, 14), { mat: 'gold', color: P.mustard, at: [x, 0.72, BACK + 0.46], rot: [Math.PI / 2, 0, 0], blocks: false });
  for (const q of ['fryer0', 'fryer1'] as const) { const x = SPOTS[q].x; for (const k of [-1, 1]) { s.box(0.05, 0.09, 0.62, { mat: 'metal', color: '#eef3fa', at: [x + k * 0.33, TOP + 0.11, BACK + 0.03], r: 0.02, blocks: false }); s.box(0.7, 0.09, 0.05, { mat: 'metal', color: '#eef3fa', at: [x, TOP + 0.11, BACK + 0.03 + k * 0.31], r: 0.02, blocks: false }); } }
  // range: black iron, two rings
  const hx = (SPOTS.hob0.x + SPOTS.hob1.x) / 2; s.box(1.42, 0.16, 0.8, { mat: 'paint', color: '#3a2a4c', at: [hx, TOP - 0.04, BACK + 0.02], r: 0.04 }); s.box(1.42, 0.22, 0.05, { mat: 'paint', color: '#3a2a4c', at: [hx, 0.73, BACK + 0.42], r: 0.02, blocks: false }); for (const x of [-0.45, -0.15, 0.15, 0.45]) s.add(drum(0.05, 0.05, 0.01, 14), { mat: 'gold', color: P.mustard, at: [hx + x, 0.74, BACK + 0.46], rot: [Math.PI / 2, 0, 0], blocks: false });
  for (const q of ['hob0', 'hob1'] as const) s.add(ring(0.2, 0.025, 20, 6), { mat: 'metal', color: P.slate, at: [SPOTS[q].x, TOP + 0.06, BACK], rot: [Math.PI / 2, 0, 0], blocks: false });
}
function frontCounter(s: KitchenSet): void {
  const z = FRONT + 0.06; cupboards(s, -5.7, 5.7, z, -1, 'wood', 0.98);
  // the side we see: ink plinth, pink tiles and the house motto
  s.box(11.4, 0.86, 0.06, { mat: 'paint', color: '#8d2f58', at: [0, 0.44, z + 0.45], r: 0.01 }); s.tiles(-5.7, 5.7, -0.02, 0.8, 0.205, { at: [0, 0, z + 0.485] }, (i, j) => (j === 3 ? P.cream : (i + j) % 2 ? P.glaze : P.rose), [[-1.3, 0.56, 1.3, 0.76]], 5); s.box(11.4, 0.05, 0.05, { mat: 'gold', color: P.mustard, at: [0, 0.84, z + 0.5], r: 0.02, blocks: false });
  s.hang(2.5, 0.17, [0, 0.655, z + 0.5], 0, label('BARNABY GLAZE  EXECUTIVE KITCHEN', P.ink, P.lemon), 1);
  // board station: a runner under the two boards
  for (const q of ['board0', 'board1'] as const) { const p = SPOTS[q]; s.box(0.66, 0.05, 0.56, { mat: 'wood', color: q === 'board0' ? '#f0c58a' : '#e9b878', at: [p.x, TOP + 0.02, p.z], r: 0.02, turn: true }); s.add(ring(0.045, 0.014, 12, 6), { mat: 'gold', color: P.mustard, at: [p.x + (q === 'board0' ? -0.27 : 0.27), TOP + 0.05, p.z - 0.2], rot: [Math.PI / 2, 0, 0], blocks: false }); }
  // sink: steel rim, dark bowl, swan tap
  const k = SPOTS.sink; s.box(0.82, 0.04, 0.72, { mat: 'metal', color: '#e6ecf5', at: [k.x, TOP + 0.01, k.z], r: 0.02 }); s.box(0.66, 0.02, 0.54, { mat: 'paint', color: '#41506e', at: [k.x, TOP + 0.03, k.z + 0.02], r: 0.01, blocks: false }); s.pipe([[k.x + 0.3, TOP, k.z - 0.34], [k.x + 0.3, TOP + 0.36, k.z - 0.34], [k.x + 0.22, TOP + 0.47, k.z - 0.24], [k.x + 0.1, TOP + 0.44, k.z - 0.12], [k.x + 0.08, TOP + 0.34, k.z - 0.1]], 0.032, P.mustard); for (const q of [-1, 1]) s.add(ball(0.045, 10), { mat: 'glazed', color: q > 0 ? P.tomato : P.sky, at: [k.x + 0.3 + q * 0.09, TOP + 0.1, k.z - 0.33], blocks: false });
  // fountain base and the torch's trivet
  const fx = (SPOTS.fount0.x + SPOTS.fount1.x) / 2; s.add(lathe([[0, 0], [0.34, 0], [0.38, 0.03], [0.36, 0.1], [0.3, 0.12], [0, 0.12]], 26, 1), { mat: 'gold', color: P.mustard, at: [fx, TOP, FRONT - 0.18], contact: true }); for (const q of ['fount0', 'fount1'] as const) s.add(drum(0.27, 0.04, 0.012, 24), { mat: 'glazed', color: P.cream, at: [SPOTS[q].x, TOP + 0.02, SPOTS[q].z] });
  const t = SPOTS.torch; s.add(drum(0.29, 0.05, 0.015, 24), { mat: 'metal', color: '#4a3a58', at: [t.x, TOP + 0.025, t.z], contact: true }); s.add(ring(0.27, 0.02, 24, 6), { mat: 'gold', color: COPPER, at: [t.x, TOP + 0.055, t.z], rot: [Math.PI / 2, 0, 0], blocks: false });
}
function pass(s: KitchenSet): void {
  const { x, y0, y1 } = PASS, marble = '#fff3e2';
  s.box(x * 2 + 0.3, 0.1, 1.5, { mat: 'glazed', color: marble, at: [0, y0 - 0.03, -1.5], r: 0.035 }); s.box(x * 2 + 0.34, 0.05, 0.05, { mat: 'gold', color: P.mustard, at: [0, y0 - 0.04, -0.75], r: 0.02, blocks: false });
  for (const k of [-1, 1]) { s.box(0.18, y1 - y0 + 0.22, 0.4, { mat: 'glazed', color: COPPER, at: [k * (x + 0.05), (y0 + y1) / 2, WALL], r: 0.05 }); s.add(ball(0.11, 14), { mat: 'gold', color: P.mustard, at: [k * (x + 0.05), y1 + 0.34, WALL + 0.16], blocks: false }); }
  s.box(x * 2 + 0.34, 0.2, 0.44, { mat: 'glazed', color: COPPER, at: [0, y1 + 0.1, WALL], r: 0.06 }); s.hang(2.3, 0.2, [0, 0.74, BACK + 0.4], 0, label('SMILE. THEY CAN SEE YOU.', P.ink, P.lemon), 1.05);
  for (const q of LAMPS) s.lamp({ at: [q, 1.95, -1.1], color: '#ffae62', power: 1.15, range: 2.4, size: 0.12 });
}
function hood(s: KitchenSet): void {
  const x0 = -4.52, x1 = -1.86, cx = (x0 + x1) / 2, w = x1 - x0;
  s.occluders.add(new THREE.Box3(new THREE.Vector3(x0, 2.25, WALL), new THREE.Vector3(x1, 3, WALL + 0.6)));
  s.glow(new THREE.BoxGeometry(w * 0.7, 0.03, 0.18), '#ffe0a8', 1.6, { at: [cx, 2.2, WALL + 0.34] }); for (const x of [-0.8, 0.1, 0.9]) s.lamp({ at: [cx + x, 2.1, WALL + 0.5], color: '#ffe2bd', power: 1.5, range: 2.6, size: 0.25 });
}
function oven(s: KitchenSet): void {
  const cx = (SPOTS.oven0.x + SPOTS.oven1.x) / 2, w = 1.74, d = 0.98, z = WALL + d / 2, mouth = 0.74, h = 0.94, sh = new THREE.Shape(); // brick front with one wide arch
  sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, h); sh.lineTo(-w / 2, h); const hole = new THREE.Path(); hole.moveTo(-mouth, 0.05); hole.lineTo(mouth, 0.05); hole.lineTo(mouth, 0.42); hole.bezierCurveTo(mouth, 0.74, -mouth, 0.74, -mouth, 0.42); sh.holes.push(hole);
  s.add(new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1, curveSegments: 10 }), { mat: 'brick', color: '#d9694a', at: [cx, TOP, z + d / 2 - 0.13], blocks: false });
  for (const k of [-1, 1]) s.box(0.12, h, d - 0.1, { mat: 'brick', color: '#c95a40', at: [cx + k * (w / 2 - 0.06), TOP + h / 2, z - 0.05], r: 0.02 }); s.box(w - 0.1, 0.05, d - 0.1, { mat: 'concrete', color: '#b4705a', at: [cx, TOP + 0.03, z], r: 0.01, blocks: false });
  s.plane(w - 0.1, h, [cx, TOP + h / 2, WALL + 0.05], 's', { mat: 'brick', color: '#8a3a2a' }, 0.2); for (const q of [-0.5, 0, 0.5]) s.lamp({ at: [cx + q, TOP + 0.62, WALL + 0.3], color: '#ff7a2a', power: 2.6, range: 1.5, size: 0.1 });
  const arch = Array.from({ length: 13 }, (_, i): V3 => { const a = Math.PI - (i / 12) * Math.PI; return [cx + Math.cos(a) * (mouth + 0.02), TOP + 0.4 + Math.sin(a) * 0.27, z + d / 2 + 0.01]; }); s.pipe([[cx - mouth - 0.02, TOP + 0.05, z + d / 2 + 0.01], ...arch, [cx + mouth + 0.02, TOP + 0.05, z + d / 2 + 0.01]], 0.035, P.mustard); s.lamp({ at: [cx, TOP + 0.3, z + d / 2 + 0.5], color: '#ff8a3a', power: 1, range: 2, size: 0.3 });
}
function corner(s: KitchenSet): void {
  // doorway to the dining room; the door itself swings
  for (const x of [DOOR.x0 - 0.04, DOOR.x1 + 0.04]) s.box(0.14, DOOR.y1, 0.26, { mat: 'gold', color: P.mustard, at: [x, DOOR.y1 / 2, WALL + 0.02], r: 0.04 }); s.box(DOOR.x1 - DOOR.x0 + 0.28, 0.16, 0.3, { mat: 'gold', color: P.mustard, at: [(DOOR.x0 + DOOR.x1) / 2, DOOR.y1 + 0.06, WALL + 0.02], r: 0.05 }); s.signs.add(0.8, 0.13, [(DOOR.x0 + DOOR.x1) / 2, DOOR.y1 + 0.06, WALL + 0.18], 0, label('GUESTS. DO NOT SPLASH.', P.ink, P.mint), 1.1);
  s.lamp({ at: [4.3, 2.7, -0.2], color: '#ffe6c4', power: 2, range: 3.4, size: 0.4 }); s.box(0.9, 0.02, 0.9, { mat: 'fabric', color: P.rose, at: [4.15, 0.02, -0.42], r: 0.005, blocks: false });
  // posters
  s.hang(0.62, 0.78, [-5.1, 1.8, WALL + 0.06], 0, poster('SYNERGY', 'Stir together. Cry alone.', P.teal, (g, w, h) => { g.fillStyle = P.cream; g.beginPath(); g.arc(w * 0.5, h * 0.95, w * 0.3, Math.PI, 0); g.fill(); g.strokeStyle = P.cocoa; g.lineWidth = w * 0.05; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(w * 0.5, h * 0.7); g.lineTo(w * (0.5 + k * 0.28), h * 0.12); g.stroke(); } g.fillStyle = P.glaze; g.beginPath(); g.ellipse(w * 0.5, h * 0.68, w * 0.27, h * 0.07, 0, 0, 7); g.fill(); }), 0.95);
  for (const [x, y] of [[5.62, 1.75]] as const) s.hang(0.5, 0.64, [x, y, WALL + 0.06], 0, poster('AMBITION', 'Rises until you open it.', P.tomato, (g, w, h) => { g.fillStyle = P.dough; g.beginPath(); g.ellipse(w * 0.5, h * 0.6, w * 0.3, h * 0.28, 0, 0, 7); g.fill(); g.fillStyle = P.cream; g.fillRect(w * 0.2, h * 0.68, w * 0.6, h * 0.3); }), 0.95);
}
function dining(s: KitchenSet, r: Rng): void {
  const z = -5.2, wall = '#7a2450'; s.plane(13, 4, [0, 2, z], 's', { mat: 'fabric', color: wall }, 0.4); s.plane(13, 3.8, [0, 0.0, -3.4], 'up', { mat: 'carpet', color: '#a3325c' }, 0.5); for (const k of [-1, 1]) s.plane(3.7, 4, [k * 2.9, 2, -3.4], k < 0 ? 'e' : 'w', { mat: 'fabric', color: wall }, 0.4); s.plane(5.8, 3.7, [0, 3.0, -3.4], 'down', { mat: 'plaster', color: '#d98a86' }, 0.5);
  s.box(5.8, 0.9, 0.08, { mat: 'wood', color: '#7c3430', at: [0, 0.45, z + 0.06], blocks: false }); s.box(5.8, 0.07, 0.12, { mat: 'gold', color: P.mustard, at: [0, 0.93, z + 0.07], r: 0.02, blocks: false });
  s.hang(1.02, 1.24, [0, 1.72, z + 0.06], 0, glazePortrait('Chew for me', P.pine), 1); for (const k of [-1, 1]) { s.add(ring(0.16, 0.07, 22, 8), { mat: 'glazed', color: P.glaze, at: [k * 1.15, 1.8, z + 0.14], blocks: false }); s.glow(ball(0.1, 12), '#ffc98a', 2.3, { at: [k * 1.15, 1.8, z + 0.2] }); s.lamp({ at: [k * 1.15, 1.85, z + 0.6], color: '#ffb070', power: 3.6, range: 4, size: 0.2 }); }
  for (const k of [-1, 0, 1]) { s.glow(drum(0.16, 0.05, 0.02, 18), '#ffd9a0', 2, { at: [k * 1.5, 2.86, -3.1] }); s.lamp({ at: [k * 1.5, 2.7, -3.0], color: '#ffcf9a', power: 3, range: 4, size: 0.3 }); }
  // chairs for very upright guests
  for (const q of SEATS) { s.add(lathe([[0, 0], [0.24, 0], [0.27, 0.1], [0.24, 0.7], [0.12, 0.84], [0, 0.86]], 18, 1), { mat: 'fabric', color: P.plum, at: [q, 0.6, -2.5], scale: [1, 1, 0.35], blocks: false }); s.add(ring(0.25, 0.022, 20, 6, Math.PI), { mat: 'gold', color: P.mustard, at: [q, 1.26, -2.44], scale: [1, 0.9, 1], blocks: false }); }
  for (const x of [-4.9, -3.9]) s.box(0.3, 0.3, 0.3, { mat: 'paint', color: P.plum, at: [x, r.range(0.1, 0.2), -4] });
}
function shelves(s: KitchenSet, r: Rng): void {
  // spices between the pass and the oven, and a clock that is always lunchtime
  for (const [x, y, n] of [[-1.98, 1.72, 0], [-5.1, 1.28, 5]] as const) for (let i = 0; i < n; i++) s.add(drum(0.06, 0.2, 0.02, 12), { mat: 'glazed', color: r.pick([P.tomato, P.mustard, P.mint, P.cream, P.sky]), at: [x + (i - (n - 1) / 2) * 0.15, y, WALL + 0.12] });
  s.box(0.9, 0.05, 0.2, { mat: 'wood', color: P.crust, at: [-5.1, 1.16, WALL + 0.12] });
  s.add(drum(0.2, 0.08, 0.02, 26), { mat: 'gold', color: P.mustard, at: [3.52, 2.62, WALL + 0.05], rot: [Math.PI / 2, 0, 0], blocks: false }); s.signs.add(0.32, 0.32, [3.52, 2.62, WALL + 0.1], 0, (g, w) => { const c = w / 2; g.fillStyle = P.mustard; g.fillRect(0, 0, w, w); g.fillStyle = P.cream; g.beginPath(); g.arc(c, c, c * 0.98, 0, 7); g.fill(); g.fillStyle = P.rose; g.font = `800 ${w * 0.2}px Futura, sans-serif`; g.textAlign = 'center'; g.fillText('LUNCH', c, w * 0.34); g.strokeStyle = P.ink; g.lineWidth = w * 0.06; g.lineCap = 'round'; g.beginPath(); g.moveTo(c, c); g.lineTo(c, w * 0.42); g.moveTo(c, c); g.lineTo(w * 0.74, w * 0.62); g.stroke(); });
  for (const [x, c] of [[-4.72, P.mint], [-4.95, P.cream]] as const) s.add(lathe([[0, 0], [0.09, 0], [0.11, 0.14], [0.06, 0.24], [0.07, 0.3], [0, 0.3]], 14), { mat: 'glazed', color: c, at: [x, TOP, BACK - 0.2] });
}

/** The polished pieces: hood and oven roof. Loose from the baked set so they catch real reflections. */
export function copperwork(): THREE.BufferGeometry {
  const x0 = -4.52, x1 = -1.86, cx = (x0 + x1) / 2, w = x1 - x0, out: THREE.BufferGeometry[] = [], ox = (SPOTS.oven0.x + SPOTS.oven1.x) / 2; const prof: Array<[number, number]> = [[1, 0], [0.86, 0.12], [0.66, 0.3], [0.52, 0.52], [0.46, 0.8]];
  const pos: number[] = [], idx: number[] = [], ring1 = (k: number, y: number): void => { const hw = (w / 2) * k, d = 0.2 + 0.46 * k, n = 5; for (let i = 0; i <= n; i++) pos.push(-hw, y, (d * i) / n); for (let i = 1; i < 12; i++) pos.push(-hw + (2 * hw * i) / 12, y, d); for (let i = n; i >= 0; i--) pos.push(hw, y, (d * i) / n); }; for (const [k, y] of prof) ring1(k, y); const m = pos.length / 3 / prof.length; for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < m - 1; i++) { const a = j * m + i; idx.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); out.push(part(g, COPPER, FIN.brass, { at: [cx, 2.38, WALL] }), part(rbox(w * 0.47, 0.8, 0.44, 0.06, 2), COPPER, FIN.brass, { at: [cx, 3.55, WALL + 0.2] }), part(rbox(w * 0.5, 0.07, 0.48, 0.03, 1), P.mustard, FIN.brass, { at: [cx, 3.17, WALL + 0.22] }), part(rbox(w + 0.1, 0.17, 0.74, 0.06, 2), P.mustard, FIN.brass, { at: [cx, 2.32, WALL + 0.33] }));
  for (let i = 0; i < 11; i++) out.push(part(ball(0.03, 8), P.cream, FIN.steel, { at: [cx + (i - 5) * (w / 11), 2.32, WALL + 0.71] })); out.push(part(rbox(1.86, 0.14, 1.06, 0.06, 2), COPPER, FIN.brass, { at: [ox, TOP + 1.0, WALL + 0.49] }), part(rbox(1.9, 0.05, 1.1, 0.02, 1), P.mustard, FIN.brass, { at: [ox, TOP + 0.93, WALL + 0.49] })); return join(out);
}
