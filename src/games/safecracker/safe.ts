import * as THREE from 'three';
import { Scenery } from '../../kit/scenery';
import { column, glazePortrait, sign } from '../../kit/props';
import { FIN, ball, cyl, doughnut, drum, join, lathe, part, pill, rbox, ring, slab, type V3 } from '../../kit/geo';
import { P } from '../../kit/palette';
import { contactMaterial, toyMaterial } from '../../kit/materials';
import { drawn } from '../../kit/textures';
import { SIGNS } from './lines';
import { DOOR, HOLE, RIM, ROOM } from './space';

/** Enamel, velvet and trim for each safe on the way down. */
export const SKINS = [
  { enamel: P.teal, velvet: '#4a2150', trim: P.mustard }, { enamel: P.tomato, velvet: '#232c63', trim: P.mustard }, { enamel: '#3f6fe0', velvet: '#5a1f3f', trim: P.mustard }, { enamel: P.glaze, velvet: '#17474a', trim: P.mustard },
  { enamel: P.cream, velvet: '#4a2150', trim: P.mustard }, { enamel: P.dusk, velvet: '#5a1f3f', trim: P.cream }, { enamel: P.pine, velvet: '#5e1c33', trim: P.mustard }, { enamel: P.plum, velvet: '#1f2a5c', trim: P.lemon },
] as const;

/** The chamber. Only its edges show during play, and all of it shows, tiny, every time a door opens. */
export async function buildChamber(progress?: (k: number) => void): Promise<THREE.Group> {
  const s = new Scenery({ sky: '#8f86c9', ground: '#a0505a', power: 0.26, bounce: 0.5, bounceColor: '#c77a52', reach: 3 }), { w, h, back, front } = ROOM, d = front - back, mz = (front + back) / 2, f = -h / 2;
  s.plane(w, d, [0, f, mz], 'up', { mat: 'carpet', color: '#8c2450' }, 0.7); s.plane(w, d, [0, h / 2, mz], 'down', { mat: 'panel', color: '#6a5f88' }, 1);
  s.plane(w, h, [0, 0, back], 's', { mat: 'fabric', color: '#40193d' }, 0.6); s.plane(d, h, [-w / 2, 0, mz], 'e', { mat: 'panel', color: '#7d6d97' }, 0.7); s.plane(d, h, [w / 2, 0, mz], 'w', { mat: 'panel', color: '#7d6d97' }, 0.7);
  // quilted velvet on the back wall
  const nx = 10, ny = 7, qx = w / nx, qy = h / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x = -w / 2 + (i + 0.5) * qx, y = -h / 2 + (j + 0.5) * qy; if (Math.abs(x) < 3.6 && y > -3.2 && y < 2.4) continue;
    s.add(new THREE.SphereGeometry(1, 12, 8), { mat: 'fabric', color: '#55234f', at: [x, y, back + 0.0], scale: [qx * 0.56, qy * 0.56, 0.26], blocks: false, casts: false });
    s.add(ball(0.1, 8), { mat: 'gold', color: P.mustard, at: [x - qx / 2, y - qy / 2, back + 0.14], blocks: false, casts: false });
  }
  // brass ribs, like the inside of a very expensive submarine
  for (const x of [-7.2, 7.2]) { s.box(0.6, h, 0.5, { mat: 'glazed', color: '#b9791c', at: [x, 0, back + 0.25], r: 0.12, casts: false }); for (let j = 0; j < 8; j++) s.add(ball(0.13, 8), { mat: 'gold', color: P.lemon, at: [x, -6 + j * 1.7, back + 0.52], blocks: false, casts: false }); }
  for (const k of [-1, 1]) for (const z of [-3, 3.5]) s.box(0.4, h, 0.6, { mat: 'glazed', color: '#b9791c', at: [k * (w / 2 - 0.2), 0, z], r: 0.1, casts: false });
  s.box(w, 0.7, 0.35, { mat: 'wood', color: '#5d2620', at: [0, f + 0.35, back + 0.2], r: 0.08, casts: false }); s.box(w, 0.16, 0.5, { mat: 'gold', color: P.mustard, at: [0, f + 0.76, back + 0.24], r: 0.06, casts: false });
  // lamps either side explain the warm light
  for (const x of [-8.7, 8.7]) { bigSconce(s, [x, 2.3, back + 0.1]); }
  // the loot nobody is here for
  const bar = (x: number, y: number, z: number, yaw: number, c: string = P.mustard) => s.add(slab([[-0.62, -0.22], [0.62, -0.22], [0.5, 0.22], [-0.5, 0.22]], 0.62, 0.05), { mat: 'gold', color: c, at: [x, y, z], rot: [0, yaw, 0], contact: y < f + 0.3, casts: false });
  for (const [ox, oz] of [[-8.2, -4.4], [8.3, -4.5]] as const) for (let l = 0; l < 4; l++) for (let i = 0; i < 4 - l; i++) for (let j = 0; j < 2; j++) bar(ox + (i - (3 - l) / 2) * 1.02 * (ox < 0 ? 1 : 1), f + 0.24 + l * 0.46, oz + (j - 0.5) * 0.72 * (l % 2 ? 0.96 : 1), (l % 2) * 0.03, (i + j + l) % 5 ? P.mustard : P.lemon);
  // plinth under the safe
  s.add(lathe([[0, f], [3.9, f], [3.9, f + 0.5], [3.5, f + 0.65], [3.3, f + 0.95], [3.2, -4.4], [3.6, -4.2], [3.6, -3.87], [0, -3.87]], 4, 0), { mat: 'glazed', color: '#4a2150', at: [0, 0, -2.6], rot: [0, Math.PI / 4, 0], scale: [1.72, 1, 1.25], contact: true });
  for (const k of [-1, 1]) column(s, [k * 9.2, f, 2.6], h, 0.55, '#e9d3c0');
  s.lamp({ at: [0, 5.5, 4.5], color: '#ffd9a0', power: 34, range: 22, size: 1.6 }); s.lamp({ at: [-5, -2, 3], color: '#ff8fb6', power: 8, range: 12, size: 1 });
  s.occluders.add(new THREE.Box3(new THREE.Vector3(-RIM.w / 2, -RIM.h / 2, -RIM.depth), new THREE.Vector3(RIM.w / 2, RIM.h / 2, 0)));
  const g = await s.build(progress); g.name = 'chamber'; return g;
}
function bigSconce(s: Scenery, p: V3): void {
  s.add(rbox(0.7, 1.7, 0.2, 0.08), { mat: 'gold', color: P.mustard, at: p, blocks: false, casts: false });
  s.glow(ring(0.55, 0.23, 28, 12), '#ffc98a', 1.9, { at: [p[0], p[1] + 0.3, p[2] + 0.6] }); s.lamp({ at: [p[0], p[1] + 0.3, p[2] + 1.8], color: '#ffb877', power: 46, range: 13, size: 0.9 });
}

export interface SafeParts { body: THREE.BufferGeometry; trim: THREE.BufferGeometry; cover: THREE.BufferGeometry; coverTrim: THREE.BufferGeometry; wheel: THREE.BufferGeometry; feet: THREE.BufferGeometry }
/** Everything that stays the same from safe to safe. Enamel parts are white and take their colour from the material. */
export function safeParts(): SafeParts {
  const W = RIM.w, H = RIM.h, D = RIM.depth, t = (W - HOLE.w) / 2 - 0.06, u = (H - HOLE.h) / 2 - 0.06, E: V3 = [0.2, 0, 0], B = FIN.brass, white = '#ffffff';
  const body = join([
    part(rbox(W + 0.3, u + 0.12, D + 0.1, 0.16, 3), white, E, { at: [0, H / 2 - u / 2 + 0.06, -D / 2] }), part(rbox(W + 0.3, u + 0.12, D + 0.1, 0.16, 3), white, E, { at: [0, -H / 2 + u / 2 - 0.06, -D / 2] }),
    part(rbox(t + 0.15, H, D + 0.1, 0.14, 3), white, E, { at: [-W / 2 + t / 2 - 0.075, 0, -D / 2] }), part(rbox(t + 0.15, H, D + 0.1, 0.14, 3), white, E, { at: [W / 2 - t / 2 + 0.075, 0, -D / 2] }),
    part(rbox(W, H, 0.3, 0.1, 2), white, E, { at: [0, 0, -D - 0.05] }),
  ]);
  const frame: THREE.BufferGeometry[] = [];
  for (const k of [-1, 1]) {
    frame.push(part(rbox(W - 0.1, 0.13, 0.14, 0.05), P.mustard, B, { at: [0, k * (HOLE.h / 2 + 0.07), 0.05] }), part(rbox(0.13, H - 0.5, 0.14, 0.05), P.mustard, B, { at: [k * (HOLE.w / 2 + 0.07), 0, 0.05] }));
    for (const j of [-1, 1]) frame.push(part(ball(0.2, 14), P.lemon, B, { at: [k * (W / 2 - 0.12), j * (H / 2 - 0.06), 0.02] }));
    for (let i = 0; i < 9; i++) frame.push(part(ball(0.075, 8), P.lemon, B, { at: [-3.6 + i * 0.9, k * (H / 2 - 0.2), 0.06], scale: [1, 1, 0.6] }));
    for (let i = 0; i < 5; i++) frame.push(part(ball(0.075, 8), P.lemon, B, { at: [k * (W / 2 - 0.17), -2 + i, 0.06], scale: [1, 1, 0.6] }));
    // hinges on the left, for the door that always finds the Safecracker
    frame.push(part(cyl(0.16, 0.16, 0.8, 14), P.steel, FIN.steel, { at: [-HOLE.w / 2 - 0.02, k * 1.7, 0.12] }), part(ball(0.17, 12), P.mustard, B, { at: [-HOLE.w / 2 - 0.02, k * 1.7 + 0.42, 0.12] }), part(ball(0.17, 12), P.mustard, B, { at: [-HOLE.w / 2 - 0.02, k * 1.7 - 0.42, 0.12] }));
  }
  const feet = join([-1, 1].flatMap((k) => [-0.7, -D + 0.7].map((z) => part(lathe([[0, 0], [0.5, 0], [0.55, 0.12], [0.36, 0.3], [0.3, 0.5], [0, 0.5]], 18), P.mustard, B, { at: [k * 3.6, -H / 2 - 0.5, z] }))));
  const cw = W - 0.18, ch = H - 0.16, cd = 1.16;
  const cover = join([part(rbox(cw, ch, cd, 0.3, 4), white, E, { at: [0, 0, cd / 2] }), part(rbox(cw - 1.1, ch - 1.1, 0.2, 0.1, 3), white, [0.3, 0, 0], { at: [0, 0, cd] })]);
  const ct: THREE.BufferGeometry[] = [];
  for (const k of [-1, 1]) { ct.push(part(rbox(cw - 1.2, 0.09, 0.1, 0.04), P.mustard, B, { at: [0, k * (ch / 2 - 0.58), cd + 0.08] }), part(rbox(0.09, ch - 1.2, 0.1, 0.04), P.mustard, B, { at: [k * (cw / 2 - 0.58), 0, cd + 0.08] })); for (const j of [-1, 1]) ct.push(part(ball(0.17, 12), P.lemon, B, { at: [k * (cw / 2 - 0.34), j * (ch / 2 - 0.34), cd + 0.02], scale: [1, 1, 0.7] })); }
  // the dial: numbers all the way round, none of them used
  ct.push(part(drum(1.02, 0.2, 0.07, 36).rotateX(Math.PI / 2), P.ink, FIN.gloss, { at: [-1.5, 0.15, cd + 0.17] }), part(ring(1.02, 0.09, 36, 10), P.mustard, B, { at: [-1.5, 0.15, cd + 0.2] }), part(drum(0.42, 0.34, 0.08, 24).rotateX(Math.PI / 2), P.mustard, B, { at: [-1.5, 0.15, cd + 0.36] }));
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, r = 0.82, big = i % 3 === 0; ct.push(part(rbox(big ? 0.07 : 0.045, big ? 0.2 : 0.11, 0.03, 0.01, 1), P.cream, FIN.softGlow, { at: [-1.5 + Math.sin(a) * r, 0.15 + Math.cos(a) * r, cd + 0.285], rot: [0, 0, -a] })); }
  ct.push(part(slab([[-0.1, 0], [0.1, 0], [0, 0.18]], 0.06, 0.01), P.tomato, FIN.gloss, { at: [-1.5, 1.22, cd + 0.2], rot: [0, 0, Math.PI] }), part(drum(0.3, 0.2, 0.05, 20).rotateX(Math.PI / 2), P.mustard, B, { at: [1.6, 0.15, cd + 0.18] }));
  const wheel: THREE.BufferGeometry[] = [part(ball(0.3, 18), P.mustard, B, { scale: [1, 1, 0.8] })];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; wheel.push(part(pill(0.085, 0.72, 10), P.steel, FIN.steel, { at: [Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0], rot: [0, 0, -a] }), part(ball(0.17, 14), P.tomato, FIN.gloss, { at: [Math.sin(a) * 0.98, Math.cos(a) * 0.98, 0] })); }
  return { body, trim: join(frame), cover, coverTrim: join(ct), wheel: join(wheel), feet };
}

/** The door that carries the mechanism: velvet tray, brass frame, one stud per cell. Baked shading comes from Scenery. */
export async function buildDoor(): Promise<{ frame: THREE.Group; velvet: THREE.Mesh }> {
  const s = new Scenery({ sky: '#ffe6c8', ground: '#a06a86', power: 0.62, bounce: 0.3 }), { w, h, thick } = DOOR;
  s.box(w, h, thick - 0.1, { mat: 'gold', color: P.mustard, at: [0, 0, -thick / 2 - 0.05], r: 0.08 });
  // back of the door, seen for a moment as it swings: quilted, with the owner's portrait
  s.box(w - 0.5, h - 0.5, 0.1, { mat: 'fabric', color: P.rose, at: [0, 0, -thick - 0.04], r: 0.05, blocks: false });
  s.add(new THREE.PlaneGeometry(w - 0.5, h - 0.3, 40, 30), { mat: 'fabric', color: '#ffffff', at: [0, 0, 0.0], blocks: false, casts: false });
  const frame = await s.build(); let velvet: THREE.Mesh | null = null;
  // the velvet is its own mesh so each safe can have its own colour
  for (const m of [...frame.children] as THREE.Mesh[]) { m.matrixAutoUpdate = true; if (m.name === 'static-fabric' && !m.castShadow) velvet = m; }
  return { frame, velvet: velvet! };
}
export const backPoster = (): THREE.Mesh => { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.2), new THREE.MeshBasicMaterial({ map: drawn(256, 336, glazePortrait('Hands off')), color: new THREE.Color(0.9, 0.9, 0.9) })); m.rotation.y = Math.PI; m.position.set(0, 0, -DOOR.thick - 0.11); return m; };

/** A painted sign whose wording can change. Textures are drawn once and kept until the game is left. */
export function namePlate(texts: readonly string[], w: number, h: number, at: V3, bg: string = P.ink, fg: string = P.lemon): { mesh: THREE.Mesh; show: (n: number) => void; dispose: () => void } {
  const made = new Map<number, THREE.Texture>(), mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.92, 0.92, 0.92) }), mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); mesh.position.set(...at);
  const show = (n: number) => { const k = n % texts.length; let t = made.get(k); if (!t) { t = drawn(Math.round((w / h) * 104), 104, sign(texts[k], bg, fg)); made.set(k, t); } mat.map = t; }; show(0); return { mesh, show, dispose: () => { made.forEach((t) => t.dispose()); made.clear(); } };
}
export const safePlate = () => namePlate(SIGNS, 4.4, 0.72, [0, 2.08, 1.3]);

/** Eight is the last. Inside it, on a cushion, in its own spotlight: a garage remote. */
export function remoteOnCushion(): THREE.Group {
  const g = new THREE.Group(), cushion = new THREE.Mesh(join([
    part(rbox(2.2, 0.5, 1.9, 0.24, 4), P.rose, FIN.cloth, { at: [0, 0.25, 0] }), ...[[-1, -0.85], [1, -0.85], [-1, 0.85], [1, 0.85]].map(([x, z]) => part(ball(0.14, 10), P.mustard, FIN.brass, { at: [x, 0.25, z] })),
    part(rbox(2.9, 3.4, 2.5, 0.1, 2), P.teal, FIN.gloss, { at: [0, -1.72, 0] }), part(rbox(3.2, 0.2, 2.8, 0.08, 2), P.mustard, FIN.brass, { at: [0, -0.1, 0] }),
  ]), toyMaterial()); cushion.receiveShadow = true; cushion.castShadow = true;
  const remote = new THREE.Mesh(join([
    part(rbox(0.72, 1.12, 0.3, 0.14, 4), P.cream, FIN.vinyl), part(drum(0.23, 0.14, 0.05, 24).rotateX(Math.PI / 2), P.tomato, FIN.gloss, { at: [0, 0.18, 0.17] }), doughnut(0.16, P.glaze, 2, 8).rotateX(Math.PI / 2).translate(0, -0.28, 0.18),
    part(cyl(0.022, 0.03, 0.5, 8), P.steel, FIN.steel, { at: [0.22, 0.8, 0] }), part(ball(0.06, 10), P.tomato, FIN.gloss, { at: [0.22, 1.06, 0] }), part(ring(0.13, 0.03, 18, 8), P.mustard, FIN.brass, { at: [-0.2, 0.64, 0] }),
  ]), toyMaterial()); remote.castShadow = true; remote.name = 'remote'; remote.position.set(0, 1.45, 0); g.add(cushion, remote);
  const label = namePlate(['PRESS? NO.'], 1.9, 0.62, [0, -1.05, 1.27]); label.mesh.rotation.z = 0.03; g.add(label.mesh);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.9).rotateX(-Math.PI / 2), contactMaterial()); blob.position.y = 0.52; g.add(blob); return g;
}
