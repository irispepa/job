import * as THREE from 'three';
import { glazePortrait, plant } from '../../../kit/props';
import { ball, cyl, drum, lathe, ring } from '../../../kit/geo';
import { P } from '../../../kit/palette';
import { HALL, LIFT } from '../layout';
import { RoomSet, flatDoughnut, label, poster, roundHole } from './set';
import { skyline } from './city';

/** Padded lift with a doughnut for a lamp. `z0` is the near door. */
export function dressLift(s: RoomSet, z0: number, floors: string): void {
  const w = LIFT.w, d = LIFT.d, h = 2.9, z = z0 - d / 2; s.plane(w, d, [0, 0, z], 'up', { mat: 'tile', color: '#d9a9b4' }, 0.3); s.plane(w, d, [0, h, z], 'down', { mat: 'plaster', color: P.cream }, 0.4);
  for (const k of [-1, 1]) {
    s.box(0.12, h, d, { mat: 'wood', color: '#8a3d2c', at: [k * (w / 2 + 0.04), h / 2, z], r: 0.01 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { s.box(0.14, 0.6, 0.66, { mat: 'fabric', color: '#d4497c', at: [k * (w / 2 - 0.03), 1.05 + j * 0.62, z0 - 0.36 - i * 0.74], r: 0.07, blocks: false }); if (i < 3 && j < 2) s.add(ball(0.035, 8), { mat: 'gold', color: P.mustard, at: [k * (w / 2 - 0.1), 1.36 + j * 0.62, z0 - 0.73 - i * 0.74], blocks: false }); }
    s.pipe([[k * (w / 2 - 0.16), 0.86, z0 - 0.3], [k * (w / 2 - 0.16), 0.86, z0 - d + 0.3]], 0.035, P.mustard, 'gold'); s.signs.add(0.62, 0.4, [k * (w / 2 - 0.17), 0.46, z], -k * Math.PI / 2, label(k < 0 ? 'NO\nSINGING' : 'MIND THE\nMANNERS', P.lemon, P.ink), 0.9, 150);
  }
  for (const e of [0.06, d - 0.06]) { for (const k of [-1, 1]) s.box(0.22, h, 0.12, { mat: 'gold', color: '#ffd069', at: [k * (w / 2 - 0.09), h / 2, z0 - e], r: 0.03 }); s.box(w, h - 2.68, 0.12, { mat: 'gold', color: '#ffd069', at: [0, 2.7 + (h - 2.7) / 2, z0 - e], r: 0.02 }); }
  s.add(ring(0.52, 0.17, 30, 10), { mat: 'glazed', color: P.glaze, at: [0, h - 0.06, z], rot: [Math.PI / 2, 0, 0], blocks: false }); s.glow(ring(0.52, 0.06, 30, 8), '#ffe0b0', 2.4, { at: [0, h - 0.24, z], rot: [Math.PI / 2, 0, 0] }); s.lamp({ at: [0, h - 0.5, z], color: '#ffcf9a', power: 6.5, range: 5, size: 0.5 });
  s.signs.add(0.9, 0.2, [0, 2.79, z0 - d + 0.135], 0, label(floors, P.ink, P.mint), 1.5, 220); s.signs.add(0.9, 0.2, [0, 2.79, z0 - 0.135], Math.PI, label('DOING LIFT', P.ink, P.mint), 1.2, 220); s.sunRoof(w + 1.4, d + 0.6, [0, h + 0.1, z]);
}

/** The calm bit: a short corridor outside the security room, with a bench and a round door. */
export function dressHall(s: RoomSet): void {
  const w = HALL.w, z0 = -38, d = HALL.d, h = 3.3, z = z0 - d / 2, wall = '#8d7fb4'; s.plane(w, d, [0, 0, z], 'up', { mat: 'wood', color: '#a8643f', turn: true }, 0.34); s.plane(1.7, d, [0, 0.012, z], 'up', { mat: 'carpet', color: '#3f5fa8' }, 0.34); s.plane(w, d, [0, h, z], 'down', { mat: 'plaster', color: '#e9cdb8' }, 0.5);
  for (const k of [-1, 1]) { s.plane(d, h, [k * (w / 2), h / 2, z], k < 0 ? 'e' : 'w', { mat: 'plaster', color: wall }, 0.36); s.box(0.1, 1.05, d, { mat: 'wood', color: '#6e2c3c', at: [k * (w / 2), 0.53, z], r: 0.01 }); s.box(0.17, 0.08, d, { mat: 'gold', color: P.mustard, at: [k * (w / 2), 1.08, z] }); s.box(0.26, 0.16, d, { mat: 'plaster', color: P.cream, at: [k * (w / 2), h - 0.09, z], r: 0.05 }); for (let i = 0; i < 6; i++) s.box(0.13, 0.62, 0.8, { mat: 'wood', color: '#8d3f48', at: [k * (w / 2), 0.56, z0 - 0.6 - i * 1.15], r: 0.03, blocks: false }); }
  s.doorWall(w, h, z0 - 0.1, 'n', 2.5, 2.5, { mat: 'plaster', color: wall }); s.portal(z0 - 0.12, 2.5, 2.5, -1, P.tomato, 'glazed', 0.2); s.signs.add(1.7, 0.3, [0, 2.95, z0 - 0.32], Math.PI, label('OFFICES', P.ink, P.mint), 1.1, 150);
  s.add(roundHole(w, h), { mat: 'plaster', color: wall, at: [0, 0, -44.96], blocks: false, casts: false }); s.add(ring(1.84, 0.13, 44, 10), { mat: 'metal', color: '#c3cce0', at: [0, 1.5, -44.9], blocks: false }); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; if (Math.sin(a) > -0.75) s.add(drum(0.055, 0.1, 0.02, 10), { mat: 'gold', color: P.mustard, at: [Math.cos(a) * 1.84, 1.5 + Math.sin(a) * 1.84, -44.79], rot: [Math.PI / 2, 0, 0], blocks: false }); }
  for (const z1 of [-39.6, -43]) { s.add(drum(0.34, 0.1, 0.04, 26), { mat: 'gold', color: P.mustard, at: [0, h - 0.06, z1], blocks: false }); s.glow(ring(0.24, 0.07, 24, 8), '#ffd59c', 2.3, { at: [0, h - 0.14, z1], rot: [Math.PI / 2, 0, 0] }); s.lamp({ at: [0, h - 0.5, z1], color: '#ffc68a', power: 8, range: 6, size: 0.35 }); }
  s.hang(1.05, 1.35, [-w / 2 + 0.06, 2.05, -40], Math.PI / 2, glazePortrait('Shh. Guards.', P.dusk), 0.9); s.hang(1.05, 1.35, [w / 2 - 0.06, 2.05, -42.2], -Math.PI / 2, poster('VIGILANCE', 'Our turret operator never blinks.', P.sky, (g, a, b) => { flatDoughnut(g, a * 0.32, b * 0.5, b * 0.2); flatDoughnut(g, a * 0.68, b * 0.5, b * 0.2); }), 0.95);
  // bench for thinking about what you have done
  s.box(0.5, 0.1, 1.7, { mat: 'wood', color: '#e0a067', at: [-w / 2 + 0.34, 0.5, -42.4], r: 0.04 }); for (const e of [-0.65, 0.65]) s.box(0.42, 0.46, 0.1, { mat: 'metal', color: P.ink, at: [-w / 2 + 0.34, 0.24, -42.4 + e], contact: true }); s.box(0.44, 0.1, 0.6, { mat: 'fabric', color: P.mustard, at: [-w / 2 + 0.34, 0.58, -42.1], r: 0.05, blocks: false }); plant(s, [w / 2 - 0.45, 0, -39.1], 0.95, 12);
  for (const k of [-1, 1]) { s.box(0.14, 0.3, 0.14, { mat: 'metal', color: P.ink, at: [k * 2.06, 2.62, -44.75] }); s.glow(ball(0.11, 12), P.tomato, 2.8, { at: [k * 1.98, 2.62, -44.6] }); } s.lamp({ at: [0, 2.2, -44], color: '#ff7860', power: 3.4, range: 4, size: 0.4 }); s.signs.add(2.4, 0.26, [0, 2.98, -44.74], 0, label('TURRET ROOM. QUIET PLEASE.', P.ink, P.lemon), 1.3, 150); s.sunRoof(w + 1.4, d + 1, [0, h + 0.1, z]);
}

/** Outside the front door, where careers end. Built well away from the tower; the front step faces +z. */
export const STEP = { x: 60, z: 0 };
export function dressDoorstep(s: RoomSet): void {
  const X = STEP.x, stone = '#e9c9b4'; s.plane(26, 12, [X, 0, 6], 'up', { mat: 'concrete', color: '#b98fa0' }, 0.5); s.plane(26, 3, [X, -0.1, 13.4], 'up', { mat: 'asphalt', color: '#6a5b86' }, 0.8);
  for (const k of [-1, 1]) s.plane(11.4, 8, [X + k * 7.3, 4, 0], 's', { mat: 'plaster', color: '#dd8f9c' }, 0.55); s.plane(3.2, 4.4, [X, 5.8, 0], 's', { mat: 'plaster', color: '#dd8f9c' }, 0.55);
  for (const k of [-1, 1]) { s.box(11.2, 0.9, 0.2, { mat: 'concrete', color: stone, at: [X + k * 7.3, 0.45, 0.06] }); for (let i = 0; i < 3; i++) { const x = X + k * (3.6 + i * 3.2); s.box(1.9, 2.9, 0.16, { mat: 'plaster', color: P.cream, at: [x, 2.9, 0.02], r: 0.05 }); s.glow(new THREE.PlaneGeometry(1.55, 2.5), '#ffb562', 1.35, { at: [x, 2.9, 0.11] }); s.box(0.08, 2.5, 0.08, { mat: 'paint', color: P.cream, at: [x, 2.9, 0.13], blocks: false }); s.box(1.55, 0.08, 0.08, { mat: 'paint', color: P.cream, at: [x, 3.2, 0.13], blocks: false }); s.box(2.1, 0.14, 0.4, { mat: 'concrete', color: stone, at: [x, 1.4, 0.15], r: 0.04 }); s.lamp({ at: [x, 2.6, 1], color: '#ffb877', power: 3, range: 5, size: 0.6 }); } }
  // doorway with its lit hall behind
  for (const k of [-1, 1]) { s.box(0.42, 3.5, 0.6, { mat: 'glazed', color: P.cream, at: [X + k * 1.56, 1.75, 0.1], r: 0.07 }); s.add(cyl(0.1, 0.1, 3.3, 12), { mat: 'gold', color: P.mustard, at: [X + k * 1.95, 1.9, 2.5], contact: true }); } s.box(3.7, 0.4, 0.66, { mat: 'glazed', color: P.cream, at: [X, 3.6, 0.1], r: 0.09 });
  s.plane(3, 3, [X, 0.14, -1.5], 'up', { mat: 'carpet', color: '#c42a5c' }, 0.4); s.plane(3, 3.4, [X, 1.7, -3], 's', { mat: 'plaster', color: '#f0a6ad' }, 0.5); for (const k of [-1, 1]) s.plane(3, 3.4, [X + k * 1.5, 1.7, -1.5], k < 0 ? 'e' : 'w', { mat: 'plaster', color: '#f0a6ad' }, 0.5); s.plane(3, 3, [X, 3.4, -1.5], 'down', { mat: 'plaster', color: P.cream }, 0.5); s.lamp({ at: [X, 2.6, -1.4], color: '#ffc98a', power: 6, range: 7, size: 0.5 }); s.hang(1, 1.25, [X, 2, -2.94], 0, glazePortrait('Goodbye', P.teal), 1.2);
  // awning, steps, mat
  for (let i = 0; i < 9; i++) s.box(0.5, 0.07, 2.9, { mat: 'fabric', color: i % 2 ? P.cream : P.glaze, at: [X - 2 + i * 0.5, 3.62 - 0.0, 1.5], rot: [0.16, 0, 0], r: 0.02 }); for (let i = 0; i < 9; i++) s.add(drum(0.25, 0.07, 0.02, 14), { mat: 'fabric', color: i % 2 ? P.cream : P.glaze, at: [X - 2 + i * 0.5, 3.36, 2.95], rot: [Math.PI / 2, 0, 0], blocks: false });
  s.box(4.6, 0.14, 2.2, { mat: 'concrete', color: stone, at: [X, 0.07, 1.1], r: 0.03 }); s.box(1.9, 0.03, 1, { mat: 'fabric', color: '#8a5a3a', at: [X, 0.16, 1.35], blocks: false }); s.signs.add(1.6, 0.66, [X, 0.18, 1.35], 0, label('MIND HOW\nYOU GO', '#8a5a3a', P.cream), 0.9, 140, -Math.PI / 2);
  s.hang(3.6, 0.72, [X, 4.5, 0.1], 0, label('GLAZE TOWER', P.ink, P.glaze), 1.7); s.lamp({ at: [X, 4.2, 1.4], color: '#ff9ac0', power: 8, range: 6, size: 0.5 }); for (const k of [-1, 1]) { s.glow(ball(0.17, 14), '#ffe0a8', 2.6, { at: [X + k * 2.05, 2.5, 0.42] }); s.lamp({ at: [X + k * 2.05, 2.5, 0.8], color: '#ffb877', power: 5, range: 5, size: 0.2 }); plant(s, [X + k * 2.9, 0, 1], 1.3, 5 + k); for (let i = 0; i < 4; i++) s.add(ball(0.62, 12), { mat: 'fabric', color: P.pine, at: [X + k * (4.6 + i * 1.15), 0.5, 0.9], scale: [1.1, 0.95, 0.8], contact: true, blocks: false }); }
  for (const k of [-1, 1]) { s.add(lathe([[0, 0], [0.24, 0], [0.2, 0.2], [0.07, 0.34], [0.06, 3.4], [0, 3.4]], 14, 1), { mat: 'metal', color: P.night, at: [X + k * 5.4, 0, 4.6], contact: true }); s.glow(ring(0.24, 0.11, 24, 10), '#ffe0a8', 2.4, { at: [X + k * 5.4, 3.7, 4.6] }); s.lamp({ at: [X + k * 5.4, 3.4, 4.8], color: '#ffc98a', power: 9, range: 8, size: 0.3 }); }
  s.signs.add(60, 16, [X, 6, 34], Math.PI, skyline(['#4b4f9e', '#c97ba8', '#ffc27d'], '#8a5a9a', '#5d4683', '#3c2c63', '#ffd58a'), 1, 16); s.lamp({ at: [X, 7, 9], color: '#9a92ff', power: 5, range: 18, size: 3 });
}
