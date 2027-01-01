import * as THREE from 'three';
import { column, glazePortrait, lightShaft, plant, rope, sconce, sign } from '../../../kit/props';
import { doughnut, drum, join, lathe, ring, type V3 } from '../../../kit/geo';
import { ROOMS } from '../layout';
import { RoomSet, label } from './set';
import { P } from '../../../kit/palette';
import { toyMaterial } from '../../../kit/materials';

/** Lobby of Glaze Tower: 16 by 22 metres, six high. Player enters at +z and the lift is at -z. */
export const LOBBY = { w: 16, d: 22, h: 6 };

export function dressLobby(s: RoomSet): void {
  const { w, d, h } = LOBBY, X = 0, Z = 0, at = (x: number, y: number, z: number): V3 => [X + x, y, Z + z], wall = '#f0a6ad', trim = P.cream, wood = '#8a3d2c';
  s.plane(w, d, at(0, 0, 0), 'up', { mat: 'tile', color: '#e6c6a6' }, 0.34);
  s.plane(3.4, d - 2, at(0, 0.012, 0), 'up', { mat: 'carpet', color: '#c42a5c' }, 0.34);
  for (const k of [-1, 1]) s.plane(0.12, d - 2, at(k * 1.64, 0.016, 0), 'up', { mat: 'fabric', color: P.mustard }, 0.4);
  s.plane(w, d, at(0, h, 0), 'down', { mat: 'plaster', color: '#fbe6cf' }, 0.6);
  for (const [face, x, z, len] of [['e', -w / 2, 0, d], ['w', w / 2, 0, d], ['n', 0, d / 2, w]] as const) s.plane(len, h, at(x, h / 2, z), face, { mat: 'plaster', color: wall }, 0.42);
  s.doorWall(w, h, -d / 2, 's', 2.5, 2.72, { mat: 'plaster', color: wall }); for (const H of ROOMS[0].hatches) s.booth(H, '#a3405a', P.cream);
  s.sunWall(d + 14, h + 2, at(-w / 2, 0, 0), 'z', [-4.7, 0, 4.7].map((z) => [-z, 3.35, 2.4, 3.8])).sunRoof(w + 2, d + 14, at(0, h, 0));
  // wainscot, rails and cornice give the walls depth
  const rail = (x: number, z: number, len: number, along: 'x' | 'z') => {
    const dims = (t: number, hh: number): [number, number, number] => (along === 'x' ? [len, hh, t] : [t, hh, len]);
    s.box(...dims(0.1, 1.15), { mat: 'wood', color: wood, at: at(x, 0.58, z), turn: true, r: 0.01 }); s.box(...dims(0.17, 0.09), { mat: 'gold', color: P.mustard, at: at(x, 1.19, z), r: 0.03 }); s.box(...dims(0.16, 0.2), { mat: 'wood', color: '#5d2620', at: at(x, 0.1, z), r: 0.03 });
    s.box(...dims(0.3, 0.16), { mat: 'plaster', color: trim, at: at(x, h - 0.1, z), r: 0.05 }); s.box(...dims(0.18, 0.14), { mat: 'plaster', color: trim, at: at(x, h - 0.28, z), r: 0.05 });
    const n = Math.round(len / 1.1); for (let i = 0; i < n; i++) { const q = -len / 2 + (i + 0.5) * (len / n); s.box(...(along === 'x' ? [0.78, 0.66, 0.13] : [0.13, 0.66, 0.78]) as [number, number, number], { mat: 'wood', color: '#9c4a33', at: at(along === 'x' ? x + q : x, 0.66, along === 'x' ? z : z + q), r: 0.03, blocks: false }); }
  };
  rail(-w / 2, 0, d, 'z'); rail(w / 2, 0, d, 'z'); rail(-5.2, -d / 2, 5.4, 'x'); rail(5.2, -d / 2, 5.4, 'x'); for (const k of [-1, 1]) rail(k * 5, d / 2, 6, 'x');
  for (const x of [-4.9, 4.9]) for (const z of [-7, -2.4, 2.4, 7]) column(s, at(x, 0, z), h);
  for (const z of [-7, -2.4, 2.4, 7]) s.box(w, 0.34, 0.5, { mat: 'plaster', color: trim, at: at(0, h - 0.17, z), r: 0.06 });
  // tall windows on the left, letting in the evening
  for (const z of [-4.7, 0, 4.7]) {
    s.glow(new THREE.PlaneGeometry(2.3, 3.7), '#ffb873', 1.9, { at: at(-w / 2 + 0.03, 3.35, z), rot: [0, Math.PI / 2, 0] });
    for (const k of [-1, 0, 1]) s.box(0.12, 3.8, 0.1, { mat: 'paint', color: P.cream, at: at(-w / 2 + 0.07, 3.35, z + k * 1.18), blocks: false }); for (const y of [1.45, 2.7, 4.0, 5.25]) s.box(0.12, 0.1, 2.45, { mat: 'paint', color: P.cream, at: at(-w / 2 + 0.07, y, z), blocks: false });
    for (const k of [-1, 1]) s.add(lathe([[0.1, 0], [0.2, 0.1], [0.15, 1.3], [0.24, 4.1], [0.1, 4.15]], 12), { mat: 'fabric', color: P.rose, at: at(-w / 2 + 0.2, 1.25, z + k * 1.45), scale: [0.7, 1, 1.25], blocks: false });
    s.lamp({ at: at(-w / 2 + 0.7, 3.4, z), color: '#ffa35c', power: 2.6, range: 10, size: 0.9 });
    for (let i = 0; i < 2; i++) { const m = lightShaft(2.1, 7.6, '#ffb070', 0.1); m.position.set(X - w / 2 + 2.55, 2.1, Z + z + (i - 0.5) * 0.9); m.rotation.set(0, Math.PI / 2, 0); m.rotateX(0.0); m.rotation.order = 'YXZ'; m.rotation.set(0, 0, 0); m.rotation.z = -0.9; s.group.add(m); }
  }
  for (const z of [-9, -4.7, 0, 4.7, 9]) sconce(s, at(w / 2 - 0.08, 2.9, z), -Math.PI / 2, '#ffc07a', 5.5); for (const x of [-6, 6]) sconce(s, at(x, 2.9, d / 2 - 0.08), Math.PI, '#ffc07a', 4);
  // the lift, and the way out
  for (const k of [-1, 1]) s.box(1.1, 3.5, 0.3, { mat: 'glazed', color: '#3d2140', at: at(k * 2.06, 1.75, -d / 2 + 0.05), r: 0.05 }); s.box(5.2, 0.6, 0.3, { mat: 'glazed', color: '#3d2140', at: at(0, 3.22, -d / 2 + 0.05), r: 0.05 }); s.portal(-d / 2 + 0.08, 2.5, 2.72, 1, '#ffd069', 'gold', 0.2);
  s.signs.add(0.9, 0.3, at(0, 3.24, -d / 2 + 0.215), 0, label('LIFT', P.ink, P.mint), 1.5, 200);
  s.box(3.4, 3.1, 0.16, { mat: 'glazed', color: '#3d2140', at: at(0, 1.55, d / 2 - 0.02), r: 0.05 }); for (const k of [-1, 1]) { s.glow(new THREE.PlaneGeometry(1.4, 2.5), '#ffb873', 1.5, { at: at(k * 0.78, 1.42, d / 2 - 0.11), rot: [0, Math.PI, 0] }); s.add(ring(0.22, 0.04, 20, 8), { mat: 'gold', color: P.mustard, at: at(k * 0.26, 1.15, d / 2 - 0.16), blocks: false }); s.box(0.07, 2.6, 0.1, { mat: 'gold', color: P.mustard, at: at(k * 1.5, 1.42, d / 2 - 0.12), blocks: false }); }
  s.hang(4.4, 1.05, at(0, 4.5, -d / 2 + 0.12), 0, sign('GLAZE TOWER', P.ink, P.glaze), 1.5); s.hang(3.2, 0.5, at(0, 3.6, d / 2 - 0.1), Math.PI, label('THANK YOU FOR LEAVING', P.ink, P.lemon), 1.1); s.lamp({ at: at(0, 3.7, -d / 2 + 1.6), color: '#ff9ac0', power: 9, range: 8, size: 0.6 });
  s.hang(1.5, 1.9, at(-5.2, 3.3, -d / 2 + 0.1), 0, glazePortrait('Eat. Comply.'), 0.95); s.hang(1.5, 1.9, at(5.2, 3.3, -d / 2 + 0.1), 0, glazePortrait('I see you', P.dusk), 0.95);
  [-6.8, 2.35, 6.9].forEach((z, i) => s.hang(1.3, 1.6, at(w / 2 - 0.1, 3, z), -Math.PI / 2, glazePortrait(['Me', 'Also me', 'Still me'][i], [P.rust, P.pine, P.night][i]), 0.8));
  // reception desk: a long curve with a bell nobody answers
  for (let i = 0; i < 9; i++) { const a = -0.72 + i * 0.18, r = 4.4, x = Math.sin(a) * r, z = -5.6 - 4.4 + Math.cos(a) * r; s.box(0.84, 1.06, 0.55, { mat: 'wood', color: wood, at: at(x, 0.53, z), rot: [0, a, 0], r: 0.03 }); s.box(0.62, 0.72, 0.6, { mat: 'glazed', color: P.glaze, at: at(x, 0.52, z), rot: [0, a, 0], r: 0.05, blocks: false }); s.box(0.86, 0.09, 0.78, { mat: 'glazed', color: P.cream, at: at(x, 1.1, z), rot: [0, a, 0], r: 0.04, contact: false }); s.collide(0.8, 1.1, 0.7, at(x, 0.55, z), a); }
  s.contact(X, 0, Z - 5.8, 6.4, 1.5); s.add(lathe([[0, 0], [0.09, 0], [0.09, 0.02], [0.07, 0.05], [0, 0.08]], 16), { mat: 'gold', color: P.mustard, at: at(0.4, 1.15, -5.5), blocks: false });
  for (const [x, z, k] of [[-6.9, -9.9, 1.25], [6.9, -9.9, 1.25], [-6.9, 9.8, 1.15], [6.9, 9.8, 1.15], [-3.2, -9.9, 1], [3.2, -9.9, 1]] as const) plant(s, at(x, 0, z), k, Math.round(x * 7 + z));
  for (const k of [-1, 1]) for (const z of [4.6, 7]) rope(s, at(k * 2.05, 0, z), at(k * 2.05, 0, z + 2.2));
  // sofas
  for (const z of [0, 4.7]) for (const k of [1]) { const sx = 6.3 * k; s.solid(0.95, 0.42, 2.3, { mat: 'fabric', color: P.teal, at: at(sx, 0.3, z), r: 0.14, contact: true }); s.box(0.3, 0.75, 2.3, { mat: 'fabric', color: P.teal, at: at(sx + 0.5, 0.68, z), r: 0.13 }); for (const e of [-1, 1]) s.box(0.95, 0.42, 0.28, { mat: 'fabric', color: P.pine, at: at(sx, 0.56, z + e * 1.15), r: 0.13 }); s.box(0.4, 0.4, 0.14, { mat: 'fabric', color: P.mustard, at: at(sx + 0.2, 0.72, z - 0.6), rot: [0.2, -0.3, 0.3], r: 0.07, blocks: false }); }
  // the statue: a doughnut of unreasonable size on a plinth
  s.add(lathe([[0, 0], [1.5, 0], [1.5, 0.2], [1.32, 0.26], [1.2, 0.34], [1.14, 0.95], [1.28, 1.04], [1.28, 1.16], [0, 1.16]], 40, 1), { mat: 'glazed', color: P.cream, at: at(0, 0, 0.3), contact: true }); s.collide(2.6, 1.2, 2.6, at(0, 0.6, 0.3)); s.add(ring(1.19, 0.05, 40, 8), { mat: 'gold', color: P.mustard, at: at(0, 0.64, 0.3), rot: [Math.PI / 2, 0, 0], blocks: false });
  s.add(drum(0.12, 0.7, 0.02), { mat: 'gold', color: P.mustard, at: at(0, 1.45, 0.3) });
  const big = new THREE.Mesh(join([doughnut(1.35, P.glaze, 3, 40).rotateX(Math.PI / 2), doughnut(1.35, P.glaze, 8, 40).rotateX(-Math.PI / 2)]), toyMaterial()); // iced on both sides, so it never turns its back
  big.castShadow = big.receiveShadow = true; big.position.set(X, 3.0, Z + 0.3); big.name = 'statue'; s.group.add(big);
  big.updateMatrixWorld(); s.occluders.add(new THREE.Box3(new THREE.Vector3(X - 1.2, 1.9, Z), new THREE.Vector3(X + 1.2, 4.1, Z + 0.6)));
  // skylight over the statue
  s.glow(drum(1.5, 0.04, 0.01, 40), '#cfe2ff', 1.7, { at: at(0, h - 0.02, 0.3) }); s.add(ring(1.55, 0.12, 40, 8), { mat: 'gold', color: P.mustard, at: at(0, h - 0.04, 0.3), rot: [Math.PI / 2, 0, 0], blocks: false }); s.lamp({ at: at(0, h - 0.5, 0.3), color: '#bcd4ff', power: 13, range: 12, size: 1.1, dir: [0, -1, 0], cone: 62 });
  s.spin.push(big);
}
