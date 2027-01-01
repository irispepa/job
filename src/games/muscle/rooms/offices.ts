import * as THREE from 'three';
import { glazePortrait, plant } from '../../../kit/props';
import { ball, drum, lathe, type V3 } from '../../../kit/geo';
import { P } from '../../../kit/palette';
import { glassMaterial } from '../../../kit/materials';
import { CABINETS, ISLAND, ISLANDS, MEETING, OFFICE_PLANTS, ROOMS } from '../layout';
import { Rng } from '../../../core/rng';
import { RoomSet, chamfer, flatDoughnut, label, poster } from './set';
import { skyline } from './city';

const R = ROOMS[1], W = R.w, D = R.d, H = R.h, Z = R.cz, NEAR = Z + D / 2, FAR = Z - D / 2;

/** Office chair, left wherever its owner fled. */
function chair(s: RoomSet, x: number, z: number, yaw: number, color: string): void {
  const at = (a: number, y: number, b: number): V3 => [x + a * Math.cos(yaw) + b * Math.sin(yaw), y, z - a * Math.sin(yaw) + b * Math.cos(yaw)];
  s.box(0.5, 0.12, 0.48, { mat: 'fabric', color, at: at(0, 0.48, 0), rot: [0, yaw, 0], r: 0.05 }); s.box(0.46, 0.52, 0.1, { mat: 'fabric', color, at: at(0, 0.86, 0.24), rot: [0, yaw, 0], r: 0.05 }); s.add(drum(0.035, 0.4, 0.01, 8), { mat: 'metal', color: P.steel, at: [x, 0.25, z], blocks: false });
  for (let i = 0; i < 2; i++) s.box(0.54, 0.05, 0.07, { mat: 'paint', color: P.ink, at: [x, 0.07, z], rot: [0, yaw + i * 1.57, 0], blocks: false }); s.contact(x, 0, z, 0.5, 0.5);
}

/** Open-plan offices at dusk: cool mint room, a slab of pink sunset, warm pools over every desk. */
export function dressOffices(s: RoomSet): void {
  const mint = '#8ccbb6', low = '#2f7f86', cream = P.cream;
  s.plane(W, D, [0, 0, Z], 'up', { mat: 'carpet', color: '#9a92c4' }, 0.4); s.plane(2.2, D, [-2.55, 0.012, Z], 'up', { mat: 'carpet', color: '#e27a9c' }, 0.4); s.plane(8.4, 2.2, [5.8, 0.013, -25.4], 'up', { mat: 'carpet', color: '#e27a9c' }, 0.4);
  s.plane(W, D, [0, H, Z], 'down', { mat: 'plaster', color: '#e9ddd2' }, 0.7);
  // walls: solid on the left and both ends, one long window on the right
  s.plane(D, H, [-W / 2, H / 2, Z], 'e', { mat: 'plaster', color: mint }, 0.45); s.doorWall(W, H, FAR, 's', 2.5, 2.5, { mat: 'plaster', color: mint }); s.doorWall(W, H, NEAR, 'n', 2.5, 2.72, { mat: 'plaster', color: mint });
  s.plane(D, 0.85, [W / 2, 0.425, Z], 'w', { mat: 'plaster', color: mint }, 0.4); s.plane(D, 0.55, [W / 2, H - 0.275, Z], 'w', { mat: 'plaster', color: mint }, 0.4); s.box(0.5, 0.1, D, { mat: 'paint', color: cream, at: [W / 2 - 0.02, 0.88, Z], r: 0.03 });
  const posts = [NEAR - 0.15, -17.8, -21.5, -24.15, -26.65, -29.6, -33.8, FAR + 0.15]; for (const z of posts) s.box(0.34, H, 0.3, { mat: 'paint', color: cream, at: [W / 2 + 0.05, H / 2, z], r: 0.05 }); for (let i = 1; i < 12; i++) s.box(0.08, 2.5, 0.06, { mat: 'paint', color: cream, at: [W / 2 + 0.05, 2.1, NEAR - i * 2], r: 0.02, blocks: false }); s.box(0.1, 0.07, D, { mat: 'paint', color: cream, at: [W / 2 + 0.05, 2.5, Z], blocks: false });
  s.signs.add(46, 13, [W / 2 + 7, 3.2, Z - 2], -Math.PI / 2, skyline(['#4b4f9e', '#e97ba0', '#ffc27d'], '#a4618f', '#6d4683', '#3c2c63', '#ffd58a'), 1.15, 44);
  for (const z of [-16, -19.7, -22.8, -28.2, -31.7, -36]) s.lamp({ at: [W / 2 - 0.5, 2.1, z], color: '#ff8fa0', power: 3.2, range: 9, size: 0.8 });
  s.sunWall(D + 16, H + 2, [W / 2 + 0.05, 0, Z], 'z', [[7.6 - 0.15, 2.15, 4.6, 2.5], [2.6, 2.15, 4.6, 2.5], [-2.55, 2.15, 4.5, 2.5], [-8.3, 2.15, 6.2, 2.5]], 3).sunRoof(W + 2, D + 16, [0, H, Z]);
  // dado, rails, beams
  const dado = (x: number, z: number, len: number, along: 'x' | 'z') => { const dims = (t: number, h: number): [number, number, number] => (along === 'x' ? [len, h, t] : [t, h, len]); s.box(...dims(0.08, 0.85), { mat: 'paint', color: low, at: [x, 0.43, z], r: 0.01 }); s.box(...dims(0.14, 0.07), { mat: 'wood', color: '#e0a067', at: [x, 0.88, z] }); s.box(...dims(0.12, 0.14), { mat: 'paint', color: P.night, at: [x, 0.07, z] }); };
  dado(-W / 2, Z, D, 'z'); for (const k of [-1, 1]) for (const z of [FAR, NEAR]) dado(k * 5.8, z, 8.2, 'x'); dado(W / 2, Z, D, 'z');
  for (let i = 0; i < 6; i++) s.box(W, 0.3, 0.34, { mat: 'plaster', color: '#f6ead8', at: [0, H - 0.15, NEAR - 2 - i * 4], r: 0.05 }); s.pipe([[-6.5, H - 0.5, NEAR], [-6.5, H - 0.5, FAR]], 0.17, P.tomato, 'paint'); s.pipe([[-5.95, H - 0.44, NEAR], [-5.95, H - 0.44, FAR]], 0.09, P.mustard, 'paint'); for (let i = 0; i < 7; i++) s.box(0.06, 0.5, 0.5, { mat: 'metal', color: P.slate, at: [-6.4, H - 0.3, NEAR - 1.6 - i * 3.6], blocks: false });
  s.portal(NEAR - 0.08, 2.5, 2.72, -1, '#ffd069', 'gold', 0.2); s.portal(FAR + 0.08, 2.5, 2.5, 1, P.tomato, 'glazed', 0.24); for (const H2 of R.hatches) s.booth(H2, low, P.cream);
  s.signs.add(2.4, 0.42, [0, 2.96, FAR + 0.36], 0, label('SECURITY. PLEASE KNOCK.', P.ink, P.lemon), 1.25, 170); s.signs.add(1.9, 0.34, [0, 3.14, NEAR - 0.38], Math.PI, label('GROUND FLOOR', P.ink, P.mint), 1.1, 150);

  // desk islands
  const wood = '#e6ad74', screens = [P.tomato, P.mustard, '#e8638f', P.teal], seats = [P.mustard, P.tomato, P.teal, P.glaze];
  ISLANDS.forEach(({ x, z }, n) => {
    const { w, d, desk, screen } = ISLAND;
    for (const k of [-1, 1]) { s.box(w, 0.07, d / 2 - 0.05, { mat: 'wood', color: wood, at: [x, desk - 0.035, z + k * (d / 4)], r: 0.03 }); for (const e of [-1, 0, 1]) s.box(e ? 0.1 : 0.4, desk - 0.07, d / 2 - 0.16, { mat: 'paint', color: cream, at: [x + e * (w / 2 - 0.08), (desk - 0.07) / 2, z + k * (d / 4)] }); }
    s.box(w + 0.06, screen - 0.3, 0.07, { mat: 'fabric', color: screens[n], at: [x, 0.3 + (screen - 0.3) / 2, z], r: 0.03 }); s.box(w + 0.12, 0.05, 0.11, { mat: 'paint', color: cream, at: [x, screen, z], r: 0.02, blocks: false }); for (const e of [-1, 1]) s.box(0.06, screen - 0.3, d * 0.8, { mat: 'fabric', color: screens[n], at: [x + e * (w / 2), 0.3 + (screen - 0.3) / 2, z], r: 0.03 });
    for (const e of [-1, 1]) for (const k of [-1, 1]) {
      const dx = x + e * 0.78; chair(s, dx + 0.15 * k, z + k * 1.36, k > 0 ? 0.25 * e : Math.PI + 0.5 * e, seats[n]); s.box(0.44, 0.025, 0.15, { mat: 'paint', color: cream, at: [dx, desk + 0.015, z + k * 0.64], rot: [0, 0.06 * e, 0], blocks: false });
      s.add(lathe([[0, 0], [0.045, 0], [0.05, 0.1], [0.04, 0.1], [0.036, 0.02], [0, 0.02]], 10, 0), { mat: 'glazed', color: [P.glaze, P.lemon, P.sky, cream][(n + e + k + 4) % 4], at: [dx + 0.42, desk, z + k * 0.58], blocks: false }); s.box(0.22, 0.03 + ((n + e + 2) % 3) * 0.03, 0.3, { mat: 'paint', color: cream, at: [dx - 0.46, desk + 0.03, z + k * 0.55], rot: [0, 0.3 * k, 0], blocks: false });
    }
    s.signs.add(0.34, 0.26, [x - 0.3, 1.14, z + 0.045], 0, label('REMAIN\nDELIGHTED', P.lemon, P.ink), 0.9, 180); s.signs.add(0.3, 0.3, [x + 0.35, 1.12, z + 0.045], 0, (g, w2, h2) => { g.fillStyle = P.blush; g.fillRect(0, 0, w2, h2); flatDoughnut(g, w2 / 2, h2 / 2, h2 * 0.4); }, 0.9, 180);
    // pendant lamp: a pool of warm light on every island
    s.add(drum(0.02, 0.9, 0.005, 6), { mat: 'metal', color: P.ink, at: [x, H - 0.45, z], blocks: false }); s.add(lathe([[0.06, 0.34], [0.12, 0.3], [0.34, 0.06], [0.46, 0], [0.44, 0], [0.3, 0.07], [0.05, 0.28]], 24, 1), { mat: 'glazed', color: P.mustard, at: [x, H - 1.25, z], blocks: false }); s.glow(ball(0.15, 14), '#ffdc9a', 2.6, { at: [x, H - 1.18, z] }); s.lamp({ at: [x, H - 1.35, z], color: '#ffc27a', power: 26, range: 7.5, size: 0.3, dir: [0, -1, 0], cone: 80 });
  });

  // meeting room behind glass
  const M = MEETING, glass = glassMaterial(), pane = (w: number, x: number, z: number, yaw: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.5), glass); m.position.set(x, 1.35, z); m.rotation.y = yaw; m.renderOrder = 3; s.extra.push(m); };
  const bar = (x: number, z: number, w: number, d: number, y: number, h: number) => s.box(w, h, d, { mat: 'paint', color: P.night, at: [x, y, z], r: 0.02 });
  const depth = M.z1 - M.z0, mz = (M.z0 + M.z1) / 2; pane(depth, M.x1, mz, Math.PI / 2); pane(M.door[0] - M.x0, (M.x0 + M.door[0]) / 2, M.z1, 0); bar(M.x1, mz, 0.12, depth, 0.05, 0.1); bar(M.x1, mz, 0.12, depth, 2.65, 0.12); bar((M.x0 + M.x1) / 2, M.z1, M.x1 - M.x0, 0.12, 2.65, 0.12); bar((M.x0 + M.door[0]) / 2, M.z1, M.door[0] - M.x0, 0.12, 0.05, 0.1);
  for (const z of [M.z1, M.z1 - depth / 3, M.z1 - (depth * 2) / 3, M.z0 + 0.06]) bar(M.x1, z, 0.14, 0.12, 1.3, 2.6); for (const x of [M.x0 + 0.06, -8, M.door[0], M.door[1]]) bar(x, M.z1, 0.12, 0.14, 1.3, 2.6); s.plane(depth, H - 2.7, [M.x1, 2.7 + (H - 2.7) / 2, mz], 'e', { mat: 'plaster', color: mint }, 0.6); s.plane(M.x1 - M.x0, H - 2.7, [(M.x0 + M.x1) / 2, 2.7 + (H - 2.7) / 2, M.z1], 's', { mat: 'plaster', color: mint }, 0.6);
  s.signs.add(1.7, 0.3, [-7.5, 2.65, M.z1 + 0.09], 0, label('THE IDEAS HOLE', P.night, P.lemon), 1.1, 150);
  s.add(drum(0.66, 0.08, 0.03, 30), { mat: 'wood', color: '#a8553a', at: [-6.9, 0.74, -34.2], scale: [1.95, 1, 1], contact: false }); s.box(1.5, 0.66, 0.5, { mat: 'paint', color: P.ink, at: [-6.9, 0.35, -34.2], contact: true }); [[-8, -33.1, 0.1], [-6.9, -33, -0.1], [-5.8, -33.1, -0.3], [-8, -35.3, 3.2], [-5.8, -35.3, 2.9]].forEach(([x, z, y], i) => chair(s, x, z, y, [P.glaze, P.teal][i % 2]));
  s.hang(3, 1.75, [-7, 2, FAR + 0.08], 0, (g, w, h) => { g.fillStyle = P.cream; g.fillRect(0, 0, w, h); g.fillStyle = P.ink; g.font = `800 ${h * 0.13}px Futura, sans-serif`; g.textAlign = 'left'; g.fillText('SYNERGY, Q4', w * 0.06, h * 0.17); [0.25, 0.4, 0.33, 0.62, 0.9].forEach((v, i) => { g.fillStyle = [P.teal, P.mustard, P.tomato, P.sky, P.glaze][i]; g.fillRect(w * (0.08 + i * 0.1), h * (0.92 - v * 0.62), w * 0.075, h * v * 0.62); }); flatDoughnut(g, w * 0.8, h * 0.56, h * 0.3); }, 1.35, P.night); s.lamp({ at: [-7, 2.1, FAR + 1.2], color: '#ffe2c0', power: 7, range: 7, size: 0.5 }); s.lamp({ at: [-7, H - 0.5, -33], color: '#ffc890', power: 6, range: 6, size: 0.5 });

  // motivation
  const hands = (g: CanvasRenderingContext2D, w: number, h: number) => { for (let i = 0; i < 5; i++) flatDoughnut(g, w * (0.2 + i * 0.15), h * (0.62 - (i % 2) * 0.12), h * 0.14); }, one = (g: CanvasRenderingContext2D, w: number, h: number) => flatDoughnut(g, w / 2, h * 0.52, h * 0.34), none = (g: CanvasRenderingContext2D, w: number, h: number) => { g.fillStyle = P.dough; for (let i = 0; i < 26; i++) g.fillRect(w * (0.2 + ((i * 37) % 60) / 100), h * (0.7 + ((i * 13) % 12) / 100), w * 0.03, h * 0.02); }, peak = (g: CanvasRenderingContext2D, w: number, h: number) => { g.fillStyle = P.dusk; g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.5, h * 0.2); g.lineTo(w, h); g.fill(); g.fillStyle = P.glaze; g.beginPath(); g.moveTo(w * 0.33, h * 0.47); g.lineTo(w * 0.5, h * 0.2); g.lineTo(w * 0.67, h * 0.47); g.lineTo(w * 0.56, h * 0.41); g.lineTo(w * 0.47, h * 0.5); g.fill(); };
  const up = 2.25; ([[-16.5, 'TEAMWORK', 'Many hands. One payslip. Mine.', P.sky, hands], [-18.9, 'FOCUS', 'Look at it. Now look away.', P.blush, one], [-21.2 + 0.1, 'SHARING', 'We tried it. Never again.', P.mint, none]] as const).forEach(([z, a, b, c, art]) => s.hang(1.15, 1.5, [-W / 2 + 0.06, up, z], Math.PI / 2, poster(a, b, c, art))); s.hang(1.15, 1.5, [-W / 2 + 0.06, up, -29.3], Math.PI / 2, poster('AMBITION', 'Climb. I own the top.', P.lemon, peak));
  s.hang(1.5, 1.9, [5.6, 2.15, FAR + 0.08], 0, glazePortrait('Watching. Lovingly.', P.teal), 0.95); for (let i = 0; i < 3; i++) s.hang(0.62, 0.78, [2.5 + i * 0.85, 2.15, FAR + 0.08], 0, glazePortrait(['Jan: me', 'Feb: me', 'Mar: me'][i], [P.rust, P.pine, P.dusk][i]), 0.95, '#8a3d2c'); s.signs.add(2.5, 0.28, [3.35, 2.82, FAR + 0.04], 0, label('EMPLOYEE OF THE MONTH', P.tomato, P.cream), 1, 130);
  for (const k of [-1, 1]) { s.hang(1.5, 1.05, [k * 4.2, 2.15, NEAR - 0.08], Math.PI, label(k < 0 ? 'SMILE.\nIT IS IN\nTHE LEASE.' : 'DAYS SINCE\nLAST HUG:\n0', k < 0 ? P.glaze : P.teal, P.cream), 1); s.lamp({ at: [k * 4.2, 3, NEAR - 1.2], color: '#ffd2a0', power: 4, range: 5, size: 0.4 }); }
  // wall clock that only shows doughnut time
  s.add(drum(0.42, 0.08, 0.03, 28), { mat: 'glazed', color: cream, at: [-W / 2 + 0.06, 2.9, -26.9 - 0.2], rot: [0, 0, Math.PI / 2], blocks: false }); s.ringDoughnut(0.34, [-W / 2 + 0.14, 2.9, -27.1], [0, Math.PI / 2, 0]);
  // filing cabinets, plants and the copier corner
  for (const [x, z, n] of CABINETS) for (let i = 0; i < n; i++) { const along = Math.abs(x) > 9, px = along ? x : x + i * 0.56, pz = along ? z + i * 0.56 : z, dx = along ? -Math.sign(x) * 0.29 : 0, dz = along ? 0 : 0.29; s.solid(0.54, 1.15, 0.54, { mat: 'metal', color: [P.teal, '#d9784a', P.dusk][i % 3], at: [px, 0.575, pz], contact: true }); for (let q = 0; q < 3; q++) s.box(along ? 0.03 : 0.44, 0.3, along ? 0.44 : 0.03, { mat: 'metal', color: [P.mint, '#f0a06a', P.sky][i % 3], at: [px + dx * 0.97, 0.22 + q * 0.36, pz + dz * 0.97], r: 0.01, blocks: false }); }
  for (const [x, z, k] of OFFICE_PLANTS) plant(s, [x, 0, z], k, Math.round(x * 7 + z));
  // strip lights down the aisle, paper on the floor, bins that were nearly used
  for (const [x, z] of [[-1.6, -17.6], [-1.6, -22.4], [3.2, -22.6], [-4.4, -27.6], [2.6, -30.4], [0.4, -34.6]] as const) { s.box(0.24, 0.09, 2.2, { mat: 'paint', color: cream, at: [x, H - 0.62, z], r: 0.03, blocks: false }); s.glow(chamfer(0.14, 0.04, 2.1, 0.01), '#d9fff0', 1.7, { at: [x, H - 0.68, z] }); for (const e of [-0.9, 0.9]) s.box(0.02, 0.5, 0.02, { mat: 'metal', color: P.ink, at: [x, H - 0.34, z + e], blocks: false }); s.lamp({ at: [x, H - 0.95, z], color: '#d8fbea', power: 5.5, range: 6.5, size: 0.8 }); }
  const r = new Rng(21); for (let i = 0; i < 46; i++) { const g = new THREE.PlaneGeometry(0.21, 0.3), x = r.range(-8.6, 8.6), z = r.range(FAR + 1, NEAR - 1); if (ISLANDS.some((q) => Math.abs(x - q.x) < 1.8 && Math.abs(z - q.z) < 1)) continue; s.add(g, { mat: 'paint', color: r.pick([P.cream, P.white, P.blush, P.cream]), at: [x, 0.02 + i * 0.0004, z], rot: [-Math.PI / 2, 0, r.range(0, 6)], blocks: false, casts: false }); }
  for (const [x, z] of [[-3.2, -18.3], [3.4, -20.2], [-1.9, -24.9], [3.9, -30.4]] as const) { s.add(lathe([[0, 0.02], [0.15, 0], [0.19, 0.34], [0.17, 0.34], [0.13, 0.05], [0, 0.05]], 14, 0), { mat: 'metal', color: P.tomato, at: [x, 0, z], contact: true }); for (let i = 0; i < 4; i++) s.add(ball(0.07, 6), { mat: 'paint', color: P.cream, at: [x + Math.cos(i * 2) * 0.07, 0.3, z + Math.sin(i * 2) * 0.07], blocks: false }); }
}
