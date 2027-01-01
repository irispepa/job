import * as THREE from 'three';
import { glazePortrait, lightShaft, sconce } from '../../../kit/props';
import { ball, drum, lathe, ring } from '../../../kit/geo';
import { P } from '../../../kit/palette';
import { Rng } from '../../../core/rng';
import { COVER, COVER_H, ROOMS, SLEEPER, TURRET } from '../layout';
import { RoomSet, flatDoughnut, label } from './set';

const R = ROOMS[2], W = R.w, D = R.d, H = R.h, Z = R.cz, NEAR = Z + D / 2, FAR = Z - D / 2;
/** Key light falls through this grating, so the floor is striped like a cage. */
const GRATE = { x: 0, z: -55, w: 9, d: 13 };
const bars = (g: CanvasRenderingContext2D, w: number, h: number, a: string, b: string): void => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; for (let x = -h; x < w + h; x += h * 1.1) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h * 0.55, h); g.lineTo(x + h * 1.1, 0); g.lineTo(x + h * 0.55, 0); g.fill(); } };
const screen = (i: number) => (g: CanvasRenderingContext2D, w: number, h: number): void => {
  const c = [P.teal, P.sky, P.glaze, P.mint][i % 4]; g.fillStyle = P.ink; g.fillRect(0, 0, w, h); g.fillStyle = c; g.globalAlpha = 0.28; g.fillRect(0, 0, w, h); g.globalAlpha = 1; g.strokeStyle = g.fillStyle = c; g.lineWidth = h * 0.03; const k = i % 6;
  if (k === 0) flatDoughnut(g, w / 2, h / 2, h * 0.34, c); else if (k === 1) { g.beginPath(); for (let x = 0; x <= 20; x++) g.lineTo((x / 20) * w, h * (0.5 + 0.3 * Math.sin(x * 1.3) * Math.sin(x * 0.4))); g.stroke(); } else if (k === 2) { for (let y = 0; y < 6; y++) g.fillRect(w * 0.1, h * (0.14 + y * 0.13), w * (0.3 + ((y * 37) % 50) / 100), h * 0.06); } else if (k === 3) { g.strokeRect(w * 0.15, h * 0.2, w * 0.7, h * 0.6); g.fillRect(w * 0.45, h * 0.35, w * 0.12, h * 0.45); g.beginPath(); g.arc(w * 0.51, h * 0.28, h * 0.09, 0, 7); g.fill(); } else if (k === 4) { g.beginPath(); g.arc(w / 2, h / 2, h * 0.36, 0, 7); g.moveTo(w / 2, h / 2); g.lineTo(w * 0.72, h * 0.3); g.stroke(); g.beginPath(); g.arc(w * 0.42, h * 0.62, h * 0.05, 0, 7); g.fill(); } else { g.font = `800 ${h * 0.3}px Futura, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ALL FINE', w / 2, h / 2, w * 0.9); }
  g.globalAlpha = 0.18; g.fillStyle = P.ink; for (let y = 0; y < h; y += h / 24) g.fillRect(0, y, w, h / 48); g.globalAlpha = 1;
};

/** The vault: cold light through a grating, red lamps, a wall of little doors, and one very large pastry gun. */
export function dressSecurity(s: RoomSet, lasagna: boolean): void {
  const steel = '#7f93c8', dark = '#3a4684', r = new Rng(4);
  s.plane(W, D, [0, 0, Z], 'up', { mat: 'concrete', color: '#b5b0c8' }, 0.36); s.plane(W, D, [0, H, Z], 'down', { mat: 'concrete', color: '#3a4274' }, 0.7);
  s.plane(D, H, [-W / 2, H / 2, Z], 'e', { mat: 'panel', color: steel }, 0.45); s.plane(D, H, [W / 2, H / 2, Z], 'w', { mat: 'panel', color: steel }, 0.45); s.doorWall(W, H, FAR, 's', 2.5, 2.72, { mat: 'panel', color: steel });
  // round way in
  const a0 = Math.acos(0.841 / 1.72), arc = Array.from({ length: 41 }, (_, i) => { const a = Math.PI + a0 - (i / 40) * (Math.PI + 2 * a0); return new THREE.Vector2(Math.cos(a) * 1.72, Math.max(0, 1.5 + Math.sin(a) * 1.72)); });
  const hole = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-W / 2, 0), ...arc, new THREE.Vector2(W / 2, 0), new THREE.Vector2(W / 2, H), new THREE.Vector2(-W / 2, H)]));
  s.add(hole, { mat: 'panel', color: steel, at: [0, 0, NEAR], rot: [0, Math.PI, 0], blocks: false, casts: false }); s.add(new THREE.TorusGeometry(1.82, 0.16, 10, 44), { mat: 'metal', color: '#c3cce0', at: [0, 1.5, NEAR - 0.05], blocks: false }); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; if (Math.sin(a) < -0.75) continue; s.add(drum(0.06, 0.12, 0.02, 10), { mat: 'gold', color: P.mustard, at: [Math.cos(a) * 1.82, 1.5 + Math.sin(a) * 1.82, NEAR - 0.18], rot: [Math.PI / 2, 0, 0], blocks: false }); }
  // ribs, pipes and a ceiling you would not want to be under
  for (let i = 0; i < 6; i++) { const z = NEAR - 0.6 - i * 4.15; for (const k of [-1, 1]) { s.box(0.5, H, 0.55, { mat: 'metal', color: dark, at: [k * (W / 2 - 0.15), H / 2, z], r: 0.08 }); s.box(0.9, 0.5, 0.5, { mat: 'metal', color: dark, at: [k * (W / 2 - 0.5), H - 0.4, z], rot: [0, 0, k * 0.5], r: 0.08, blocks: false }); } s.box(W, 0.36, 0.5, { mat: 'metal', color: dark, at: [0, H - 0.18, z], r: 0.06, casts: false }); }
  for (const [x, y, q, c] of [[-7.9, 4.3, 0.16, P.tomato], [-7.5, 4.55, 0.1, P.mustard], [7.9, 4.35, 0.2, P.teal], [7.45, 4.6, 0.08, P.glaze]] as const) s.pipe([[x, y, NEAR], [x, y, Z + 2], [x * 0.98, y, FAR]], q, c, 'paint');
  // the grating and the hard light above it
  for (let i = 0; i <= 12; i++) s.box(GRATE.w, 0.1, 0.16, { mat: 'metal', color: P.ink, at: [GRATE.x, H - 0.03, GRATE.z - GRATE.d / 2 + (i * GRATE.d) / 12], blocks: false, casts: false }); for (let i = 0; i <= 4; i++) s.box(0.14, 0.12, GRATE.d, { mat: 'metal', color: P.ink, at: [GRATE.x - GRATE.w / 2 + (i * GRATE.w) / 4, H - 0.04, GRATE.z], blocks: false, casts: false });
  s.glow(new THREE.PlaneGeometry(GRATE.w, GRATE.d), '#a9c8ff', 1.25, { at: [GRATE.x, H - 0.005, GRATE.z], rot: [Math.PI / 2, 0, 0] });
  const lid = new THREE.Shape([[-20, -24], [20, -24], [20, 24], [-20, 24]].map(([a, b]) => new THREE.Vector2(a, b))); for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) { const x = -GRATE.w / 2 + k * (GRATE.w / 2) + 0.2, y = -GRATE.d / 2 + i * (GRATE.d / 6) + 0.18, w = GRATE.w / 2 - 0.4, h = GRATE.d / 6 - 0.62; lid.holes.push(new THREE.Path([[x, y], [x, y + h], [x + w, y + h], [x + w, y]].map(([a, b]) => new THREE.Vector2(a, b)))); }
  const grid = new THREE.Mesh(new THREE.ShapeGeometry(lid), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide })); grid.rotation.x = Math.PI / 2; grid.position.set(GRATE.x, H + 0.4, GRATE.z); grid.castShadow = true; grid.name = 'grate'; s.extra.push(grid);
  for (const z of [-50.5, -55, -59.5]) { s.lamp({ at: [0, H - 0.5, z], color: '#8fb4ff', power: 8, range: 12, size: 1.6 }); for (const k of [-1, 1]) { const m = lightShaft(3.6, 5.2, '#a9c8ff', 0.075); m.position.set(k * 2.2 + 0.6, H / 2, z); m.rotation.y = k * 0.25; s.extra.push(m); } }
  // wall of deposit boxes, each with somebody's lunch in it
  for (const k of [-1, 1]) for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) {
    const z = NEAR - 8.3 - i * 0.92 - (i > 3 ? 1.2 : 0), y = 0.5 + j * 0.78; if (k > 0 && Math.abs(z - R.hatches[0].z) < 1.5) continue; if (k < 0 && Math.abs(z - R.hatches[1].z) < 1.5) continue; const open = r.chance(0.1), c = r.pick(['#8ea0cf', '#8ea0cf', '#7d8fc2', '#d6b25e', '#9fb0da']);
    s.box(0.1, 0.68, 0.8, { mat: 'metal', color: open ? P.ink : c, at: [k * (W / 2 - 0.04), y, z], r: 0.03, blocks: false, casts: false }); if (open) s.box(0.66, 0.68, 0.06, { mat: 'metal', color: c, at: [k * (W / 2 - 0.36), y, z + 0.42], rot: [0, k * 0.25, 0], blocks: false }); else s.add(drum(0.08, 0.06, 0.02, 10), { mat: 'gold', color: P.mustard, at: [k * (W / 2 - 0.12), y, z - 0.22 * k], rot: [0, 0, Math.PI / 2], blocks: false, casts: false });
  }
  for (const k of [-1, 1]) s.booth(R.hatches[k > 0 ? 0 : 1], '#b04a66', P.mustard); for (const k of [-1, 1]) for (const i of [0, 1, 2, 3, 4, 5]) sconce(s, [k * (W / 2 - 0.42), 2.75, NEAR - 0.6 - i * 4.15], -k * Math.PI / 2, '#ffb070', 5.5);
  // cover: steel strongboxes with hazard tops
  const stripes = (g: CanvasRenderingContext2D, w: number, h: number) => bars(g, w, h, P.mustard, P.ink);
  COVER.forEach(([x, z, w], i) => {
    const c = ['#b9c4e6', '#e2708a', '#62c0b0'][i % 3]; s.box(w, COVER_H - 0.16, 0.84, { mat: 'metal', color: c, at: [x, (COVER_H - 0.16) / 2, z], r: 0.09, contact: true }); s.box(w + 0.1, 0.18, 0.94, { mat: 'paint', color: P.cream, at: [x, COVER_H - 0.09, z], r: 0.07 });
    const n = Math.round(w / 0.95); for (let q = 0; q < n; q++) for (const k of [-1, 1]) { const px = x - w / 2 + ((q + 0.5) * w) / n; s.box(w / n - 0.16, 0.9, 0.06, { mat: 'metal', color: ['#dfe6fa', '#f29ab0', '#93ddcc'][i % 3], at: [px, 0.7, z + k * 0.43], r: 0.03, blocks: false }); s.add(ring(0.12, 0.03, 16, 6), { mat: 'gold', color: P.mustard, at: [px, 0.74, z + k * 0.49], blocks: false }); }
    s.signs.add(w * 0.96, 0.13, [x, 0.14, z + 0.435], 0, stripes, 0.85, 90);
  });
  // the gun's own corner
  s.add(lathe([[0, 0], [1.75, 0], [1.75, 0.3], [1.6, 0.5], [0, 0.5]], 32, 1), { mat: 'metal', color: '#c75068', at: [TURRET.x, 0.02, TURRET.z], contact: false }); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; s.add(ball(0.07, 8), { mat: 'gold', color: P.mustard, at: [TURRET.x + Math.cos(a) * 1.74, 0.33, TURRET.z + Math.sin(a) * 1.74], blocks: false }); }
  s.add(lathe([[0, 0], [2.9, 0], [2.9, 0.1], [2.75, 0.16], [0, 0.16]], 40, 1), { mat: 'metal', color: dark, at: [TURRET.x, 0, TURRET.z], contact: false }); s.add(ring(2.78, 0.045, 48, 6), { mat: 'paint', color: P.ink, at: [TURRET.x, 0.15, TURRET.z], rot: [Math.PI / 2, 0, 0], blocks: false }); s.glow(ring(2.5, 0.03, 48, 6), P.tomato, 2.4, { at: [TURRET.x, 0.17, TURRET.z], rot: [Math.PI / 2, 0, 0] }); s.lamp({ at: [TURRET.x, 0.9, TURRET.z + 1.6], color: '#ff5a48', power: 14, range: 8.5, size: 0.6 }); s.lamp({ at: [TURRET.x, 2.6, TURRET.z - 2.4], color: '#ff7a60', power: 8, range: 8, size: 0.5 });
  // screens, in case the operator is bored
  const back = FAR + 0.5; for (const k of [-1, 1]) { s.box(5.6, 3.4, 0.5, { mat: 'metal', color: P.ink, at: [k * 5.2, 2.5, FAR + 0.25], r: 0.08 }); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const x = k * 5.2 - 2.15 + i * 1.07, y = 1.45 + j * 1.05; s.box(1.02, 1.0, 0.12, { mat: 'paint', color: ['#4a5690', '#56639e'][(i + j) % 2], at: [x, y, back + 0.04], r: 0.07, blocks: false }); s.signs.add(0.84, 0.72, [x, y + 0.04, back + 0.115], 0, screen(i * 3 + j + (k > 0 ? 7 : 0)), 1.5, 105); } s.lamp({ at: [k * 5, 2.4, FAR + 1.5], color: '#5fd0e0', power: 7, range: 8, size: 1 }); s.solid(4.6, 0.95, 0.6, { mat: 'metal', color: steel, at: [k * 5.2, 0.48, FAR + 0.85], r: 0.07, contact: true }); for (let i = 0; i < 12; i++) s.glow(drum(0.05, 0.03, 0.01, 10), r.pick([P.tomato, P.mustard, P.teal, P.glaze]), 1.8, { at: [k * 5.2 - 2 + i * 0.36, 0.97, FAR + 0.95 + (i % 2) * 0.1] }); }
  s.portal(FAR + 0.08, 2.5, 2.72, 1, '#ffd069', 'gold', 0.2); s.signs.add(2.2, 0.34, [0, 3.2, FAR + 0.36], 0, label('PENTHOUSE. WIPE FEET.', P.ink, P.blush), 1.4, 150);
  // side desks and warning signs
  for (const [x, z, d] of [[-8.6, -49.6, 3.4], [8.6, -47.9, 2.6]] as const) { s.box(0.8, 0.1, d, { mat: 'metal', color: '#a5b5e0', at: [x, 0.95, z], r: 0.04 }); s.box(0.62, 0.9, d - 0.2, { mat: 'paint', color: dark, at: [x, 0.45, z], r: 0.04, contact: true }); s.lamp({ at: [x * 0.9, 1.9, z], color: '#62d6c8', power: 4, range: 5, size: 0.4 }); }
  s.hang(1.7, 1.15, [-4.6, 2.9, NEAR - 0.1], Math.PI, label('TURRET IN USE.\nTHANK YOU FOR\nNOT DYING.', P.tomato, P.cream), 1.2); s.hang(1.3, 1.6, [4.4, 2.8, NEAR - 0.1], Math.PI, glazePortrait('Nice try', P.night), 1); for (const k of [-1, 1]) { s.glow(ball(0.15, 12), P.tomato, 3, { at: [k * 2.7, 3.5, NEAR - 0.2] }); s.add(drum(0.2, 0.1, 0.03, 14), { mat: 'metal', color: P.ink, at: [k * 2.7, 3.5, NEAR - 0.06], rot: [Math.PI / 2, 0, 0], blocks: false }); s.lamp({ at: [k * 2.7, 3.4, NEAR - 0.7], color: '#ff6a50', power: 5, range: 6, size: 0.2 }); }
  for (const [x, z] of [[-8.55, -46], [8.55, -60.3]] as const) for (let i = 0; i < 3; i++) s.add(lathe([[0, 0], [0.26, 0], [0.28, 0.06], [0.28, 0.5], [0.24, 0.56], [0, 0.56]], 16, 1), { mat: 'paint', color: [P.tomato, P.mustard, P.teal][i], at: [x + (i === 2 ? 0 : (i - 0.5) * 0.02), i === 2 ? 0.57 : 0, z + (i === 2 ? 0.3 : i * 0.6)], contact: i !== 2 });
  if (lasagna) { s.lamp({ at: [SLEEPER.x - 0.4, 2.9, SLEEPER.z + 1.4], color: '#ffc98a', power: 15, range: 7, size: 0.5 }); s.contact(SLEEPER.x, 0.16, SLEEPER.z + 0.2, 1.9, 2.2); }
  // painted walkway and hazard apron
  for (const [x, z, w, d] of [[-2.1, Z + 2, 0.1, 15], [2.1, Z + 2, 0.1, 15]] as const) s.box(w, 0.012, d, { mat: 'paint', color: P.mustard, at: [x, 0.008, z], r: 0.002, blocks: false, casts: false });
  const apron = new THREE.Vector3(TURRET.x, 0.02, TURRET.z + 4.3); s.signs.add(7.6, 0.5, [apron.x, apron.y, apron.z], 0, stripes, 0.62, 60, -Math.PI / 2);
}
