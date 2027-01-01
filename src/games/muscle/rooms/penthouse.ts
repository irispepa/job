import * as THREE from 'three';
import { column, glazePortrait, lightShaft, plant, sconce } from '../../../kit/props';
import { ball, drum, lathe, rbox, ring, type V3 } from '../../../kit/geo';
import { P } from '../../../kit/palette';
import { ROOMS, STAGE } from '../layout';
import { RoomSet, label } from './set';
import { skyline } from './city';

const R = ROOMS[3], W = R.w, D = R.d, H = R.h, Z = R.cz, NEAR = Z + D / 2, FAR = Z - D / 2, FLOOR = STAGE.z;

/** Glaze's boardroom: moonlight and the whole city on two sides, one chandelier, and a stage for being important on. */
export function dressPenthouse(s: RoomSet): void {
  const wall = '#5f62b4', trim = P.cream, dark = '#4a2350', gold = P.mustard;
  s.plane(W, D - 3, [0, 0, Z + 1.5], 'up', { mat: 'tile', color: '#b9aed0' }, 0.36); s.plane(W, D, [0, H, Z], 'down', { mat: 'plaster', color: '#8a7fc0' }, 0.7);
  // round rug that is, on reflection, a doughnut
  for (const [r0, r1, c, y] of [[1.6, 5.6, '#d4467f', 0.012], [5.6, 6.0, P.dough, 0.014], [1.25, 1.6, P.dough, 0.014]] as const) s.add(new THREE.RingGeometry(r0, r1, 56, Math.max(2, Math.round((r1 - r0) / 0.45))), { mat: 'carpet', color: c, at: [0, y, -82], rot: [-Math.PI / 2, 0, 0], blocks: false, casts: false }); for (let i = 0; i < 46; i++) { const a = i * 2.4, q = 2.1 + ((i * 53) % 33) / 10; s.add(new THREE.PlaneGeometry(0.34, 0.1), { mat: 'carpet', color: [P.cream, P.mustard, P.teal, P.sky][i % 4], at: [Math.cos(a) * q, 0.018, -82 + Math.sin(a) * q], rot: [-Math.PI / 2, 0, i], blocks: false, casts: false }); }
  // solid ends, glass sides
  s.doorWall(W, H, NEAR, 'n', 2.5, 2.72, { mat: 'plaster', color: wall }); s.plane(W, H, [0, H / 2, FAR], 's', { mat: 'plaster', color: wall }, 0.45);
  const night = skyline(['#18205a', '#47509a', '#d0709c'], '#4b4f9e', '#343a80', '#24265e', '#ffdc96', true, 9);
  for (const k of [-1, 1]) {
    s.box(0.5, 0.5, D, { mat: 'glazed', color: dark, at: [k * (W / 2 + 0.1), 0.25, Z], r: 0.05 }); s.box(0.6, 0.9, D, { mat: 'plaster', color: wall, at: [k * (W / 2 + 0.1), H - 0.45, Z], r: 0.05 }); s.box(0.2, 0.1, D, { mat: 'gold', color: gold, at: [k * (W / 2 - 0.18), H - 0.92, Z], r: 0.03, blocks: false }); s.box(0.2, 0.08, D, { mat: 'gold', color: gold, at: [k * (W / 2 - 0.16), 0.5, Z], r: 0.03, blocks: false });
    for (let i = 0; i <= 5; i++) { const z = NEAR - 0.3 - (i * (D - 0.6)) / 5; s.box(0.5, H, 0.5, { mat: 'plaster', color: trim, at: [k * (W / 2 + 0.05), H / 2, z], r: 0.08 }); s.add(ring(0.3, 0.05, 4, 6), { mat: 'gold', color: gold, at: [k * (W / 2 + 0.05), H - 1.2, z], rot: [Math.PI / 2, 0, Math.PI / 4], scale: [1.25, 1.25, 1], blocks: false }); }
    for (let i = 0; i < 5; i++) { const z = NEAR - 0.3 - ((i + 0.5) * (D - 0.6)) / 5; s.box(0.08, H - 1.4, 0.08, { mat: 'paint', color: P.ink, at: [k * (W / 2 + 0.1), H / 2, z], blocks: false }); s.box(0.08, 0.08, D / 5, { mat: 'paint', color: P.ink, at: [k * (W / 2 + 0.1), 3.9, z], blocks: false }); if (i % 2 === 0) for (const e of [-1, 1]) s.add(lathe([[0.1, 0], [0.24, 0.1], [0.16, 1.5], [0.28, 5.2], [0.1, 5.3]], 12), { mat: 'fabric', color: P.rose, at: [k * (W / 2 - 0.3), 0.6, z + e * 2], scale: [0.7, 1, 1.3], blocks: false }); s.lamp({ at: [k * (W / 2 - 0.8), 3.4, z], color: '#8aa6ff', power: 5, range: 9, size: 1 }); }
    s.signs.add(60, 16, [k * (W / 2 + 12), 4.6, Z], -k * Math.PI / 2, night, 1.4, 33);
  }
  s.sunWall(D + 20, H + 2, [-W / 2 - 0.1, 0, Z], 'z', [-9.36, -4.68, 0, 4.68, 9.36].map((z) => [z, 3.4, 4.1, 5.2]), 2).sunRoof(W + 4, D + 20, [0, H, Z]);
  const grad = (k: number, z: number) => { const m = lightShaft(3.4, 8.6, '#9db4ff', 0.06); m.position.set(-W / 2 + 3.2, 3, z + k * 0.8); m.rotation.z = -0.86; s.extra.push(m); }; for (let i = 0; i < 5; i++) grad(0, NEAR - 0.3 - ((i + 0.5) * (D - 0.6)) / 5);
  // panels, cornice
  const panelled = (x: number, z: number, len: number, dir: 1 | -1) => { s.box(len, 1.25, 0.1, { mat: 'wood', color: '#6e2c3c', at: [x, 0.63, z], turn: true, r: 0.01 }); s.box(len, 0.1, 0.18, { mat: 'gold', color: gold, at: [x, 1.28, z], r: 0.03 }); const n = Math.round(len / 1.3); for (let i = 0; i < n; i++) { const px = x - len / 2 + ((i + 0.5) * len) / n; s.box(0.95, 0.74, 0.14, { mat: 'wood', color: '#8d3f48', at: [px, 0.68, z], r: 0.03, blocks: false }); s.box(1, 3.4, 0.08, { mat: 'plaster', color: '#7479c8', at: [px, 3.5, z + dir * 0.02], r: 0.03, blocks: false }); } s.box(len, 0.26, 0.34, { mat: 'plaster', color: trim, at: [x, H - 0.14, z], r: 0.07 }); };
  for (const k of [-1, 1]) panelled(k * 6.85, NEAR - 0.04, 10.3, -1); panelled(0, FAR + 0.04, W, 1); s.portal(NEAR - 0.08, 2.5, 2.72, -1, '#ffd069', 'gold', 0.2); s.signs.add(2, 0.36, [0, 3.18, NEAR - 0.38], Math.PI, label('SECURITY', P.ink, P.mint), 1.1, 130); for (const q of R.hatches) s.booth(q, '#8a3a72', P.cream);
  for (const x of [-9.4, -4.4, 4.4, 9.4]) sconce(s, [x, 3.2, NEAR - 0.1], Math.PI, '#ffbf78', 7);
  // the chandelier: a doughnut the size of a family car
  const cy = H - 1.5; s.add(ring(2.1, 0.42, 48, 14), { mat: 'paint', color: P.dough, at: [0, cy, -82], rot: [Math.PI / 2, 0, 0], blocks: false, casts: false }); s.add(ring(2.1, 0.45, 48, 14), { mat: 'glazed', color: P.glaze, at: [0, cy - 0.05, -82], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.94], blocks: false, casts: false });
  for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283; s.glow(ball(0.13, 10), '#ffd79a', 3, { at: [Math.cos(a) * 2.1, cy - 0.52, -82 + Math.sin(a) * 2.1] }); } for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283; s.pipe([[Math.cos(a) * 2.1, cy, -82 + Math.sin(a) * 2.1], [Math.cos(a) * 0.2, H, -82 + Math.sin(a) * 0.2]], 0.03, gold, 'gold'); } s.lamp({ at: [0, cy - 0.9, -82], color: '#ffd59a', power: 24, range: 13, size: 1.6 });
  // the stage
  s.plane(W, 3.2, [0, 0.5, FAR + 1.6], 'up', { mat: 'wood', color: '#9c4a33' }, 0.4); s.box(W, 0.5, 0.2, { mat: 'wood', color: '#6e2c3c', at: [0, 0.25, FLOOR - 0.1], r: 0.03 }); s.box(W, 0.1, 0.4, { mat: 'gold', color: gold, at: [0, 0.5, FLOOR - 0.06], r: 0.04 }); for (let i = 0; i < 17; i++) s.glow(ball(0.07, 10), '#ffd79a', 2.6, { at: [-10.4 + i * 1.3, 0.3, FLOOR + 0.05] }); s.lamp({ at: [-5, 0.7, FLOOR + 0.8], color: '#ffb877', power: 5, range: 6, size: 1.5 }); s.lamp({ at: [5, 0.7, FLOOR + 0.8], color: '#ffb877', power: 5, range: 6, size: 1.5 });
  // boardroom table, one chair that matters and eight that do not
  s.add(rbox(8.6, 0.18, 1.3, 0.09, 3), { mat: 'glazed', color: P.glaze, at: [0, 1.32, FLOOR - 1.5] }); for (let i = 0; i < 15; i++) s.add(ball(0.17, 10), { mat: 'glazed', color: P.glaze, at: [-4.1 + i * 0.586, 1.24, FLOOR - 0.86], scale: [1, 0.8 + ((i * 7) % 5) * 0.28, 0.7], blocks: false }); s.box(7.8, 0.72, 0.9, { mat: 'paint', color: P.dough, at: [0, 0.86, FLOOR - 1.5], r: 0.1 });
  for (let i = 0; i < 9; i++) { const x = -4 + i; s.add(lathe([[0, 0], [0.14, 0], [0.03, 0.05], [0.03, 0.12], [0.2, 0.16], [0, 0.17]], 14, 0), { mat: 'glazed', color: P.cream, at: [x, 1.41, FLOOR - 1.5 + (i % 2) * 0.24], blocks: false }); s.ringDoughnut(0.15, [x, 1.63, FLOOR - 1.5 + (i % 2) * 0.24], [Math.PI / 2, 0, 0]); }
  s.box(1.9, 3.3, 0.35, { mat: 'fabric', color: P.rose, at: [0, 2.2, FAR + 0.5], r: 0.16 }); s.box(2.2, 3.6, 0.24, { mat: 'gold', color: gold, at: [0, 2.25, FAR + 0.34], r: 0.11 }); s.ringDoughnut(0.75, [0, 4.35, FAR + 0.5], [0, 0, 0]); for (let i = 0; i < 9; i++) s.add(ball(0.035, 8), { mat: 'gold', color: gold, at: [-0.6 + (i % 3) * 0.6, 1.9 + Math.floor(i / 3) * 0.6, FAR + 0.68], blocks: false });
  s.hang(3.4, 3.6, [-6, 3.4, FAR + 0.1], 0, glazePortrait('Founder. Visionary. Me.', P.rose), 1.05); s.hang(3.4, 3.6, [6, 3.4, FAR + 0.1], 0, glazePortrait('From behind: also me', P.teal), 1.05); s.signs.add(4.6, 0.9, [0, 5.75, FAR + 0.1], 0, label('GLAZE', '#3c3a80', '#ffc4dc'), 1.9, 110); for (const k of [-1, 0, 1]) s.lamp({ at: [k * 6, 4.9, FAR + 2], color: k ? '#ffcf9a' : '#ff8fc0', power: 13, range: 8, size: 0.6 });
  for (const k of [-1, 1]) { column(s, [k * 11, 0, FLOOR + 0.35] as V3, H, 0.3, P.cream); plant(s, [k * 4.2, 0, NEAR - 0.7], 1.3, 3 + k); }
  // low sofas by the glass
  for (const k of [-1, 1]) for (const z of [-82 + 0.6]) { s.solid(0.95, 0.42, 2.6, { mat: 'fabric', color: P.teal, at: [k * 10.9, 0.3, z], r: 0.14, contact: true }); s.box(0.3, 0.8, 2.6, { mat: 'fabric', color: P.teal, at: [k * 11.35, 0.7, z], r: 0.13 }); for (const e of [-1, 1]) s.box(0.95, 0.42, 0.28, { mat: 'fabric', color: P.pine, at: [k * 10.9, 0.56, z + e * 1.3], r: 0.13 }); }
  void drum;
}
