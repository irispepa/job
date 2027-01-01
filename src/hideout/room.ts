import * as THREE from 'three';
import { Scenery } from '../kit/scenery';
import { ball, doughnut, drum, lathe, part, rbox, ring, FIN, tube, type V3, join, pill, slab } from '../kit/geo';
import { P } from '../kit/palette';
import { toyMaterial } from '../kit/materials';
import { drawn } from '../kit/textures';
import { sign } from '../kit/props';
import { Rng } from '../core/rng';

/** The hideout: a garage under a closed doughnut shop. 11 by 7 metres. Camera looks along -z. */
export const ROOM = { w: 11.4, d: 7, h: 4.1 };

/** The getaway van. Shared by the hideout and anyone who parks it. Faces +x. */
export function vanGeometry(): THREE.BufferGeometry {
  const body = '#3f6fe0', b: THREE.BufferGeometry[] = [];
  const side: Array<[number, number]> = [[-2.05, 0.42], [2.0, 0.42], [2.14, 0.62], [2.1, 1.05], [1.62, 1.22], [1.1, 2.0], [0.86, 2.14], [-1.9, 2.14], [-2.08, 1.95]];
  b.push(part(slab(side, 1.7, 0.1), body, FIN.gloss)); b.push(part(rbox(4.2, 0.3, 1.78, 0.1), P.cream, FIN.gloss, { at: [0.02, 0.98, 0] }));
  b.push(part(rbox(0.06, 0.66, 1.42, 0.05), P.sky, [0.08, 0.3, 0.08], { at: [1.4, 1.6, 0], rot: [0, 0, 0.58] }));
  for (const s of [1, -1]) {
    b.push(part(slab([[0.55, 1.28], [1.3, 1.28], [0.98, 1.86], [0.55, 1.92]], 0.05, 0.015), P.sky, [0.08, 0.3, 0.08], { at: [0, 0, s * 0.86] }));
    b.push(part(slab([[-0.14, 1.28], [0.44, 1.28], [0.44, 1.92], [-0.14, 1.92]], 0.05, 0.015), P.sky, [0.08, 0.3, 0.08], { at: [0, 0, s * 0.86] }));
    b.push(part(rbox(0.16, 0.05, 0.04, 0.02), P.steel, FIN.steel, { at: [0.4, 1.12, s * 0.91] })); b.push(part(rbox(0.1, 0.18, 0.2, 0.04), P.ink, FIN.vinyl, { at: [1.25, 1.4, s * 1.0] }));
    for (const x of [-1.25, 1.28]) { b.push(part(drum(0.42, 0.3, 0.07, 26), P.ink, FIN.rubber, { at: [x, 0.42, s * 0.78], rot: [Math.PI / 2, 0, 0] }), part(drum(0.24, 0.32, 0.03, 20), P.cream, FIN.gloss, { at: [x, 0.42, s * 0.79], rot: [Math.PI / 2, 0, 0] }), part(ball(0.07, 10), P.mustard, FIN.brass, { at: [x, 0.42, s * 0.95] }), part(ring(0.47, 0.07, 20, 8, Math.PI), P.night, FIN.vinyl, { at: [x, 0.44, s * 0.87] })); }
    b.push(part(drum(0.15, 0.08, 0.03, 18), P.lemon, FIN.softGlow, { at: [2.14, 0.8, s * 0.6], rot: [0, 0, Math.PI / 2] }), part(rbox(0.05, 0.24, 0.14, 0.02), P.tomato, FIN.softGlow, { at: [-2.14, 1.0, s * 0.72] }));
  }
  b.push(part(rbox(0.16, 0.2, 1.84, 0.06), P.steel, FIN.steel, { at: [2.14, 0.48, 0] }), part(rbox(0.16, 0.2, 1.84, 0.06), P.steel, FIN.steel, { at: [-2.14, 0.48, 0] }), part(rbox(0.05, 0.16, 0.4, 0.02), P.white, FIN.vinyl, { at: [2.2, 0.66, 0] }));
  for (const z of [0, 0.01]) b.push(part(rbox(0.3, 0.12 + z, 0.012, 0.004), P.tomato, FIN.vinyl, { at: [-1.1, 1.62, 0.858 + z] }));
  const d = doughnut(0.46, P.glaze, 2, 26); d.rotateX(Math.PI / 2 - 0.15); d.translate(-0.85, 2.58, 0.0); b.push(d, part(drum(0.16, 0.12, 0.03), P.steel, FIN.steel, { at: [-0.85, 2.18, 0] }));
  return join(b);
}
/** Cover story for the side of the van. Hang it on the side that faces the camera. */
export function vanSign(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 0.74), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.5, map: drawn(1024, 370, (g, w, h) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = P.cream; g.beginPath(); g.ellipse(w / 2, h * 0.47, w * 0.47, h * 0.42, 0, 0, 7); g.fill(); g.lineWidth = 12; g.strokeStyle = P.glaze; g.stroke(); g.fillStyle = P.rose; g.font = '800 104px Futura, "Avenir Next Condensed", sans-serif'; g.fillText('NORMAL VAN', w / 2, h * 0.4, w * 0.8); g.fillStyle = P.ink; g.font = '700 46px "Avenir Next", Futura, sans-serif'; g.fillText('bread, probably', w / 2, h * 0.66, w * 0.6);
  }) })); m.name = 'vansign'; return m;
}
/** The big safe nobody discusses. Door is a separate group hinged on its left edge. Origin on the floor, faces +z. */
export function bigSafe(): { root: THREE.Group; door: THREE.Group; dial: THREE.Mesh; wheel: THREE.Mesh } {
  const mat = toyMaterial(), mesh = (g: THREE.BufferGeometry) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }, steel = '#5b6a8c', root = new THREE.Group(), door = new THREE.Group();
  const wall = (w: number, h: number, d: number, at: V3) => part(rbox(w, h, d, 0.06, 3), steel, [0.38, 0.55, 0], { at });
  const box = [wall(0.22, 2.3, 1.3, [-1.02, 1.25, -0.65]), wall(0.22, 2.3, 1.3, [1.02, 1.25, -0.65]), wall(2.26, 0.22, 1.3, [0, 2.32, -0.65]), wall(2.26, 0.22, 1.3, [0, 0.2, -0.65]), wall(2.2, 2.2, 0.16, [0, 1.25, -1.26])];
  for (const x of [-0.85, 0.85]) for (const z of [-0.2, -1.1]) box.push(part(drum(0.13, 0.12, 0.03), P.ink, FIN.rubber, { at: [x, 0.05, z] })); for (const x of [-1.02, 1.02]) for (const y of [0.3, 0.9, 1.6, 2.2]) box.push(part(ball(0.045, 10), P.mustard, FIN.brass, { at: [x, y, 0.0], scale: [1, 1, 0.5] }));
  root.add(mesh(join(box))); door.position.set(-0.9, 1.26, 0.02); const D = [part(rbox(1.84, 1.94, 0.2, 0.08, 4), '#6f80a6', [0.34, 0.6, 0], { at: [0.9, 0, 0] }), part(rbox(1.6, 1.7, 0.22, 0.06, 3), steel, [0.34, 0.6, 0], { at: [0.9, 0, 0.02] }), part(ring(0.3, 0.035, 36, 10), P.mustard, FIN.brass, { at: [0.9, 0.36, 0.14] }), part(slab([[-0.05, 0], [0.05, 0], [0, -0.09]], 0.03, 0.008), P.tomato, FIN.gloss, { at: [0.9, 0.79, 0.15] })];
  for (const y of [-0.62, 0.62]) D.push(part(pill(0.07, 0.3, 12), P.mustard, FIN.brass, { at: [-0.02, y, 0.05] })); for (const y of [-0.6, 0, 0.6]) D.push(part(drum(0.06, 0.34, 0.015, 14), P.steel, FIN.steel, { at: [1.76, y, -0.06], rot: [0, 0, Math.PI / 2] })); door.add(mesh(join(D)));
  const marks = drawn(512, 512, (g) => { g.fillStyle = P.ink; g.fillRect(0, 0, 512, 512); g.translate(256, 256); g.fillStyle = P.cream; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 58px Futura, sans-serif'; for (let i = 0; i < 50; i++) { g.save(); g.rotate((i / 50) * Math.PI * 2); g.fillRect(-2, -248, 4, i % 5 ? 18 : 34); g.restore(); } for (let i = 0; i < 10; i++) { g.save(); g.rotate((i / 10) * Math.PI * 2); g.fillText(String(i), 0, -178); g.restore(); } g.beginPath(); g.fillStyle = P.mustard; g.arc(0, 0, 120, 0, 7); g.fill(); g.fillStyle = P.ink; g.beginPath(); g.arc(0, 0, 100, 0, 7); g.fill(); });
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.27, 40), new THREE.MeshStandardMaterial({ map: marks, roughness: 0.35, metalness: 0.2 })); dial.position.set(0.9, 0.36, 0.155); dial.name = 'dial'; door.add(dial);
  const W: THREE.BufferGeometry[] = [part(ring(0.25, 0.032, 30, 10), P.mustard, FIN.brass), part(ball(0.07, 14), P.mustard, FIN.brass, { at: [0, 0, 0.03] })]; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; W.push(part(pill(0.024, 0.2, 8), P.mustard, FIN.brass, { at: [Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.01], rot: [0, 0, a - Math.PI / 2] }), part(ball(0.045, 10), P.tomato, FIN.gloss, { at: [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0] })); }
  const wheel = mesh(join(W)); wheel.position.set(0.9, -0.38, 0.24); wheel.name = 'wheel'; door.add(wheel); root.add(door); return { root, door, dial, wheel };
}

export function dressHideout(s: Scenery, decorated: boolean): { board: THREE.Mesh } {
  const { w, d, h } = ROOM, brick = '#b8625a';
  s.plane(w, d, [0, 0, 0], 'up', { mat: 'concrete', color: '#a98f9a' }, 0.3); s.plane(w, h, [0, h / 2, -d / 2], 's', { mat: 'brick', color: brick }, 0.34); s.plane(d, h, [-w / 2, h / 2, 0], 'e', { mat: 'brick', color: brick }, 0.34); s.plane(d, h, [w / 2, h / 2, 0], 'w', { mat: 'brick', color: '#9f5257' }, 0.34);
  s.box(w, 0.3, 0.12, { mat: 'paint', color: P.plum, at: [0, 0.15, -d / 2 + 0.06], r: 0.03 });
  for (const x of [-3.6, 0.2, 4]) s.box(0.26, 0.26, d, { mat: 'wood', color: '#6b4330', at: [x, h - 0.25, 0], turn: true }); for (const z of [-2.2, 0.6]) s.add(drum(0.09, w, 0.01, 12), { mat: 'metal', color: '#c9785a', at: [0, h - 0.55, z], rot: [0, 0, Math.PI / 2] });
  // rug, sofa, telly
  s.plane(4.2, 2.7, [-1.15, 0.012, 0.25], 'up', { mat: 'carpet', color: '#2e8d8a' }, 0.25); s.plane(3.8, 2.3, [-1.15, 0.018, 0.25], 'up', { mat: 'carpet', color: P.mustard }, 0.25); s.plane(3.5, 2.0, [-1.15, 0.024, 0.25], 'up', { mat: 'carpet', color: '#c5486a' }, 0.25);
  const sofa: V3 = [-1.15, 0, -1.15]; s.box(2.6, 0.42, 0.95, { mat: 'fabric', color: '#7d4fa0', at: [sofa[0], 0.32, sofa[2]], r: 0.14, contact: true }); s.box(2.6, 0.8, 0.3, { mat: 'fabric', color: '#7d4fa0', at: [sofa[0], 0.72, sofa[2] - 0.42], rot: [-0.14, 0, 0], r: 0.14 }); for (const k of [-1, 1]) { s.box(0.32, 0.5, 1.0, { mat: 'fabric', color: '#693f8a', at: [sofa[0] + k * 1.35, 0.5, sofa[2]], r: 0.15 }); s.box(1.16, 0.18, 0.78, { mat: 'fabric', color: '#8f60b4', at: [sofa[0] + k * 0.6, 0.57, sofa[2] + 0.06], r: 0.08 }); } s.box(0.44, 0.44, 0.16, { mat: 'fabric', color: P.lemon, at: [sofa[0] - 0.95, 0.82, sofa[2] - 0.12], rot: [-0.25, 0.3, 0.2], r: 0.08, blocks: false });
  // crate table with plans and doughnuts
  s.box(1.1, 0.4, 0.66, { mat: 'wood', color: '#c98d52', at: [-1.15, 0.2, 0.55], contact: true }); s.box(0.5, 0.012, 0.36, { mat: 'paint', color: P.cream, at: [-1.3, 0.408, 0.55], rot: [0, 0.3, 0], blocks: false }); s.box(0.4, 0.06, 0.3, { mat: 'paint', color: P.glaze, at: [-0.85, 0.43, 0.5], rot: [0, -0.3, 0], blocks: false });
  // kitchenette
  s.box(2.3, 0.86, 0.7, { mat: 'paint', color: P.teal, at: [-4.25, 0.43, -2.95], contact: true }); s.box(2.4, 0.08, 0.8, { mat: 'wood', color: '#dba262', at: [-4.25, 0.9, -2.93] }); for (const x of [-5, -4.25, -3.5]) { s.box(0.66, 0.66, 0.04, { mat: 'paint', color: '#1db3a8', at: [x, 0.45, -2.58], blocks: false }); s.add(ball(0.035, 8), { mat: 'gold', color: P.mustard, at: [x + 0.22, 0.55, -2.54], blocks: false }); } s.add(lathe([[0, 0], [0.24, 0], [0.26, 0.05], [0.26, 0.34], [0.28, 0.36], [0.23, 0.36], [0.22, 0.28], [0, 0.28]], 22, 1), { mat: 'metal', color: '#c9ccd8', at: [-4.7, 0.94, -2.95] }); s.box(2.2, 0.06, 0.34, { mat: 'wood', color: '#8a5a38', at: [-4.25, 1.95, -3.3] });
  for (let i = 0; i < 8; i++) s.add(lathe([[0, 0], [0.07, 0], [0.085, 0.16], [0.07, 0.18], [0, 0.14]], 12), { mat: 'glazed', color: [P.glaze, P.cream, P.mustard, P.sky][i % 4], at: [-5.15 + i * 0.26, 1.98, -3.3], blocks: false });
  // clothes rail on the left wall
  for (const z of [-0.9, 1.4]) s.add(drum(0.03, 1.9, 0.005, 8), { mat: 'metal', color: P.steel, at: [-5.25, 0.95, z] }); s.add(drum(0.03, 2.4, 0.005, 8), { mat: 'metal', color: P.steel, at: [-5.25, 1.88, 0.25], rot: [Math.PI / 2, 0, 0] });
  const coats = [P.glaze, '#ff8a1f', P.tomato, '#b58a4a', P.rose, P.white, '#2f59c4']; coats.forEach((c, i) => { const z = -0.72 + i * 0.32; s.add(slab([[-0.1, 1.78], [0.1, 1.78], [0.32, 1.62], [0.36, 1.05], [0.25, 1.05], [0.24, 1.35], [0.28, 0.55], [-0.28, 0.55], [-0.24, 1.35], [-0.25, 1.05], [-0.36, 1.05], [-0.32, 1.62]], 0.13, 0.04), { mat: 'fabric', color: c, at: [-5.25, 0.02, z], rot: [0, (i % 3) * 0.12 - 0.1, 0] }); }); s.contact(-5.25, 0, 0.25, 0.7, 2.4);
  // shelves and clutter on the right
  for (const y of [0.5, 1.2, 1.9]) s.box(0.5, 0.06, 1.8, { mat: 'wood', color: '#8a5a38', at: [5.4, y, -1.9], turn: true }); for (const [y, z, c] of [[0.66, -2.4, P.tomato], [0.66, -1.9, P.mustard], [1.36, -2.3, P.teal], [1.36, -1.5, P.glaze], [2.06, -2.0, P.sky]] as const) s.box(0.36, 0.26, 0.42, { mat: 'paint', color: c, at: [5.4, y, z], r: 0.05 });
  for (let i = 0; i < 3; i++) s.add(ring(0.3, 0.13, 22, 10), { mat: 'asphalt', color: '#4a4058', at: [5.0, 0.13 + i * 0.25, 2.5], rot: [Math.PI / 2, 0, 0], contact: i === 0 });
  // the floor has been lived on: tools, cones, flex, a bag that is definitely laundry
  const cone = (x: number, z: number, lie = 0) => { s.add(lathe([[0.2, 0], [0.19, 0.03], [0.05, 0.48], [0.035, 0.5], [0, 0.5]], 18, 1), { mat: 'paint', color: '#ff7a1a', at: [x, lie ? 0.17 : 0.02, z], rot: [lie ? 1.42 : 0, lie, 0], contact: true }); if (!lie) { s.box(0.42, 0.03, 0.42, { mat: 'paint', color: '#ff7a1a', at: [x, 0.015, z] }); s.add(lathe([[0.14, 0.2], [0.145, 0.2], [0.11, 0.31], [0.1, 0.31]], 18, 0), { mat: 'paint', color: P.white, at: [x, 0.02, z], scale: 1.04, blocks: false }); } };
  cone(4.75, 1.35); cone(-4.6, 2.35, 0.7);
  s.box(0.78, 0.3, 0.42, { mat: 'paint', color: P.tomato, at: [3.55, 0.15, 1.75], rot: [0, 0.35, 0], r: 0.04, contact: true }); s.add(tube([[-0.2, 0.3, 0], [-0.17, 0.42, 0], [0.17, 0.42, 0], [0.2, 0.3, 0]], 0.022, 12, 6), { mat: 'metal', color: P.steel, at: [3.55, 0, 1.75], rot: [0, 0.35, 0], blocks: false });
  for (const [x, z, a, l] of [[3.0, 1.9, 0.9, 0.42], [3.05, 2.1, 2.1, 0.34]] as const) s.add(pill(0.028, l, 8), { mat: 'metal', color: P.steel, at: [x, 0.03, z], rot: [Math.PI / 2, 0, a], blocks: false });
  s.add(tube([[2.2, 0.02, 2.4], [1.6, 0.02, 2.0], [1.9, 0.02, 1.5], [2.9, 0.02, 1.4], [3.4, 0.02, 0.6], [4.6, 0.02, 0.3]], 0.022, 50, 6), { mat: 'paint', color: P.mustard, blocks: false });
  s.add(lathe([[0, 0], [0.34, 0.02], [0.4, 0.2], [0.3, 0.42], [0.12, 0.56], [0.16, 0.66], [0, 0.62]], 18), { mat: 'fabric', color: '#d9b98a', at: [-2.2, 0, 2.55], scale: 0.8, contact: true }); s.add(ring(0.13, 0.025, 14, 6), { mat: 'fabric', color: P.crust, at: [-2.2, 0.44, 2.55], scale: 0.8, rot: [Math.PI / 2, 0, 0], blocks: false });
  for (const [x, z, r, c] of [[2.6, 2.3, 0.3, P.night], [0.9, 2.4, 0.2, P.teal], [-3.5, 2.5, 0.24, P.rose]] as const) s.add(new THREE.CircleGeometry(r, 20), { mat: 'glazed', color: c, at: [x, 0.006, z], rot: [-Math.PI / 2, 0, 0], scale: [1, 0.7, 1], blocks: false, casts: false });
  // corkboard: a real one, with string
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.5), new THREE.MeshStandardMaterial({ roughness: 0.95, color: '#e8d9cc' })); board.position.set(-1.15, 2.35, -d / 2 + 0.09); board.receiveShadow = true; s.group.add(board); s.box(2.66, 1.66, 0.07, { mat: 'wood', color: '#7a4a2c', at: [-1.15, 2.35, -d / 2 + 0.04], r: 0.03, blocks: false });
  // neon sign left over from upstairs
  const neon = (pts: V3[], c: string) => s.glow(tube(pts, 0.025, 30, 8), c, 3); neon([[1.15, 3.35, -3.4], [1.35, 3.6, -3.4], [1.65, 3.62, -3.4], [1.85, 3.35, -3.4], [1.65, 3.08, -3.4], [1.35, 3.1, -3.4], [1.15, 3.35, -3.4]], P.glaze); s.glow(ring(0.11, 0.02, 20, 8), P.glaze, 3, { at: [1.5, 3.35, -3.4] }); s.lamp({ at: [1.5, 3.3, -3.0], color: P.glaze, power: 5, range: 5, size: 0.4 });
  s.group.add(Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.42), new THREE.MeshBasicMaterial({ map: drawn(512, 144, sign('NOT A HIDEOUT', P.ink, P.lemon)) })), { name: 'sign' })); s.group.getObjectByName('sign')!.position.set(3.1, 2.86, -d / 2 + 0.03);
  // pendant lamps
  for (const [x, z, k] of [[-1.15, 0.1, 7.5], [3, 0.4, 9], [-4.3, -2, 7]] as const) { s.add(drum(0.012, 0.9, 0.002, 6), { mat: 'paint', color: P.ink, at: [x, h - 0.45, z], blocks: false }); s.add(lathe([[0.05, 0.28], [0.1, 0.26], [0.34, 0.02], [0.36, 0], [0.3, 0.02], [0.05, 0.24]], 24, 1), { mat: 'glazed', color: P.tomato, at: [x, h - 1.15, z], blocks: false }); s.glow(ball(0.1, 12), '#ffd9a0', 3.2, { at: [x, h - 1.08, z] }); s.lamp({ at: [x, h - 1.3, z], color: '#ffc98c', power: k, range: 9, size: 0.3, dir: [0, -1, 0], cone: 75 }); }
  if (decorated) { // what is left of the party, for good
    const cs = [P.glaze, P.mustard, P.teal, P.sky, P.tomato], r = new Rng(2027), flag = (x: number, y: number, z: number, i: number): void => { s.add(slab([[-0.12, 0], [0.12, 0], [0, -0.26]], 0.02, 0.005), { mat: 'fabric', color: cs[i % 5], at: [x, y, z], blocks: false }); };
    for (let i = 0; i < 26; i++) flag(-w / 2 + 0.3 + i * ((w - 0.6) / 25), h - 0.18 - Math.sin(((i % 9) / 8) * Math.PI) * 0.26, -0.6, i);
    // balloons tied to things that should not fly: the sofa, the van, the safe
    for (const [x, y, z, n] of [[-2.55, 1.95, -1.5, 3], [0.1, 2.75, -2.75, 3], [5.15, 2.75, -0.9, 3], [-5.05, 2.55, -1.2, 2]] as const) for (let i = 0; i < n; i++) { const bx = x + (i - (n - 1) / 2) * 0.34, by = y + (i % 2) * 0.28, c = cs[(i + Math.round(x * 3) + 30) % 5]; s.add(ball(0.2, 14), { mat: 'glazed', color: c, at: [bx, by, z + (i % 2) * 0.12], scale: [0.9, 1.14, 0.9], blocks: false }); s.add(tube([[bx, by - 0.22, z], [x + (bx - x) * 0.4, by - 0.6, z], [x, y - 0.95, z]], 0.008, 6, 4), { mat: 'paint', color: P.cream, blocks: false }); }
    // streamers over the beams, and confetti nobody will ever finish sweeping up
    for (let k = 0; k < 6; k++) { const x = [-4.9, -3.6, -2.3, 0.25, 4.4, 5.2][k], z = k % 2 ? -1.9 : -0.9, c = cs[k % 5]; s.add(tube(Array.from({ length: 22 }, (_, i) => [x + Math.cos(i * 1.1) * 0.075, h - 0.38 - i * (0.045 + (k % 3) * 0.012), z + Math.sin(i * 1.1) * 0.075] as V3), 0.014, 60, 4), { mat: 'paint', color: c, blocks: false }); }
    const bit = new THREE.PlaneGeometry(0.1, 0.062).rotateX(-Math.PI / 2); for (let i = 0; i < 260; i++) { const x = r.range(-w / 2 + 0.2, w / 2 - 0.2), z = r.range(-2.2, 3.2); s.add(bit, { mat: 'paint', color: i % 6 ? cs[i % 5] : P.cream, at: [x, 0.03 + r.range(0, 0.012), z], rot: [r.range(-0.12, 0.12), r.range(0, 6.3), r.range(-0.12, 0.12)], blocks: false, casts: false }); }
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.312), new THREE.MeshBasicMaterial({ map: drawn(1024, 164, sign('HAPPY NEW YEAR 2027', P.glaze, P.cream)) })); banner.name = 'banner'; banner.scale.setScalar(1.45); banner.position.set(-1.15, 3.42, -d / 2 + 0.14); banner.rotation.z = 0.02; s.group.add(banner);
  }
  return { board };
}
