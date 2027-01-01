import * as THREE from 'three';
import { assemble, BONES, createRig, type BoneName, type Build, type Rig } from '../characters/rig';
import { toEuler, type Pose } from '../characters/clips';
import { FIN, Kit, P, ball, cyl, drum, face, lathe, limbs, pill, rbox, ring, slab, trunk } from '../characters/parts';
import { clamp, damp } from '../core/math';
import { toyMaterial } from '../kit/materials';
import { join, part } from '../kit/geo';

const MOVERS = BONES.filter((b) => !/^(root|brow|eye|lid|mouth|hat|prop)/.test(b));
interface Look { mouth?: number; smile?: number; brow?: number; worry?: number; lid?: number; x?: number; y?: number }
/** A guest on the crew's skeleton, sprung between poses. */
class Figure {
  readonly root = new THREE.Group(); readonly rig: Rig; readonly mesh: THREE.SkinnedMesh; look: Look = {}; talk = 0; stiff = 1; private readonly goal = new Map<BoneName, [number, number, number]>(); private readonly pos = new Map<BoneName, THREE.Vector3>(); private readonly vel = new Map<BoneName, THREE.Vector3>();
  private readonly move = new THREE.Vector3(); private readonly moveV = new THREE.Vector3(); private readonly moveTo = new THREE.Vector3(); private squash = 1; private squashV = 0; private readonly now = { mouth: 0, smile: 0, brow: 0, worry: 0, lid: 0, x: 0, y: 0 }; private blink = 2; private t = 0;
  constructor(protected readonly build: Build, make: (k: Kit, b: Build) => void, private readonly idle: Pose) { this.rig = createRig(build); const k = new Kit(); make(k, build); this.mesh = new THREE.SkinnedMesh(assemble(this.rig, k.pieces), toyMaterial()); this.mesh.bind(this.rig.skeleton, new THREE.Matrix4()); this.mesh.castShadow = false; this.mesh.frustumCulled = false; this.root.add(this.rig.bones.root, this.mesh); for (const b of MOVERS) { this.pos.set(b, new THREE.Vector3()); this.vel.set(b, new THREE.Vector3()); } this.pose(idle); for (const b of MOVERS) this.pos.get(b)!.set(...this.goal.get(b)!); }
  pose(p: Pose, stiff = 1): void { this.stiff = stiff; for (const b of MOVERS) this.goal.set(b, toEuler(b, (p[b] as number[]) ?? (this.idle[b] as number[]) ?? [0, 0, 0])); this.moveTo.set(...(p.move ?? this.idle.move ?? [0, 0, 0])); }
  boing(v: number): void { this.squashV += v; }
  update(dt: number): void {
    this.t += dt; const h = dt / 2, B = this.rig.bones;
    for (const b of MOVERS) { const g = this.goal.get(b)!, p = this.pos.get(b)!, v = this.vel.get(b)!, k = (/^(head|hand|fore|neck)/.test(b) ? 190 : 300) * this.stiff, d = Math.sqrt(k) * 1.15; for (let s = 0; s < 2; s++) { v.x += ((g[0] - p.x) * k - v.x * d) * h; v.y += ((g[1] - p.y) * k - v.y * d) * h; v.z += ((g[2] - p.z) * k - v.z * d) * h; p.addScaledVector(v, h); } B[b].rotation.set(p.x, p.y, p.z); }
    for (let s = 0; s < 2; s++) { this.moveV.addScaledVector(new THREE.Vector3().subVectors(this.moveTo, this.move).multiplyScalar(260 * this.stiff).addScaledVector(this.moveV, -19 * Math.sqrt(this.stiff)), h); this.move.addScaledVector(this.moveV, h); this.squashV += ((1 - this.squash) * 300 - this.squashV * 15) * h; this.squash += this.squashV * h; }
    const r = this.rig.rest.hips, q = clamp(this.squash, 0.6, 1.4); B.hips.position.set(r[0] + this.move.x, r[1] + this.move.y, r[2] + this.move.z); B.root.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q));
    const n = this.now, f = this.look, F = this.build.face; for (const key of ['mouth', 'smile', 'brow', 'worry', 'lid', 'x', 'y'] as const) n[key] = damp(n[key], f[key] ?? 0, 18, dt); this.blink -= dt; if (this.blink < -0.13) this.blink = 1.5 + ((this.t * 7.3) % 2.6); const shut = clamp(Math.max(n.lid, this.blink < 0 ? 1 : 0), -0.4, 1);
    for (const s of ['L', 'R'] as const) { const w = s === 'L' ? 1 : -1, rest = this.rig.rest[`brow${s}`]; B[`lid${s}`].rotation.x = -0.95 + shut * 1.75; B[`eye${s}`].rotation.set(-n.y * 0.5, n.x * 0.5, 0); B[`brow${s}`].position.set(rest[0], rest[1] + n.brow * 0.45 * F.eyeR, rest[2]); B[`brow${s}`].rotation.z = w * ((n.brow < 0 ? -n.brow * 0.5 : -0.1) - n.worry * 0.5); }
    const open = Math.max(n.mouth, this.talk), sad = n.smile < -0.05; B.mouth.rotation.z = sad && open < 0.3 ? Math.PI : 0; B.mouth.scale.set(0.8 + 0.3 * Math.abs(n.smile), 0.2 + open * 0.95 + Math.abs(n.smile) * 0.14, 1); this.talk = damp(this.talk, 0, 16, dt);
  }
  head(out: THREE.Vector3): THREE.Vector3 { return this.rig.bones.head.getWorldPosition(out); }
  dispose(): void { this.mesh.geometry.dispose(); this.rig.skeleton.dispose(); }
}
/** Cone hat with a pom-pom. Everybody gets one. */
const partyHat = (a: string, b: string, r = 0.13, h = 0.3): THREE.BufferGeometry[] => [part(lathe([[0, 0], [r, 0], [r * 0.52, h * 0.5], [0.012, h], [0, h]], 18, 0), a, FIN.matte), ...[0.22, 0.52].map((k) => part(ring(r * (1 - k) + 0.006, 0.014, 18, 5), b, FIN.matte, { at: [0, h * k, 0], rot: [Math.PI / 2, 0, 0] })), part(ball(0.045, 9), b, FIN.cloth, { at: [0, h + 0.015, 0] })];

// ---- the health inspector, off duty ----
const SUIT = '#8d96ab', SUIT2 = '#6c758d', PALE = '#ecd3bd', THIN: Build = { thigh: 0.4, shin: 0.42, ankle: 0.07, hipW: 0.085, spine: 0.27, chest: 0.4, neck: 0.13, shoulderW: 0.19, shoulderDrop: 0.07, upper: 0.34, fore: 0.34, hand: 0.15, face: { eyeY: 0.27, eyeX: 0.055, eyeZ: 0.115, eyeR: 0.046, browY: 0.35, mouthY: 0.09, mouthZ: 0.128, hatY: 0.44, hatScale: 1 } };
const inspectorParts = (k: Kit, b: Build): void => {
  trunk(k, b, { chest: SUIT, hips: SUIT2, chestW: 0.17, chestD: 0.15, waistW: 0.135, hipW: 0.15, hipD: 0.14, hipsH: 0.14 }); k.put('hips', lathe([[0.13, -0.3], [0.2, -0.3], [0.165, -0.02], [0.14, 0.1]], 16), SUIT, FIN.cloth, { scale: [1, 1, 0.9] });
  k.put('chest', slab([[-0.06, 0.38], [0.06, 0.38], [0, 0.04]], 0.04, 0.008), P.white, FIN.cloth, { at: [0, 0, 0.145], rot: [-0.1, 0, 0] }); k.put('chest', slab([[-0.014, 0.33], [0.014, 0.33], [0.026, 0.06], [0, 0], [-0.026, 0.06]], 0.02, 0.006), P.glaze, FIN.gloss, { at: [0, 0, 0.172], rot: [-0.1, 0, 0] });
  for (const s of [1, -1]) k.put('chest', ball(0.07, 10), SUIT, FIN.cloth, { at: [s * 0.18, 0.34, 0], scale: [1.1, 0.6, 1] });
  limbs(k, b, { skin: PALE, sleeve: SUIT, sleeveLen: 2, cuff: P.white, armR: 0.052, foreR: 0.052, handR: 0.066, trouser: SUIT2, legLen: 2, thighR: 0.078, shinR: 0.06, shoe: P.ink, shoeFin: FIN.gloss, sole: P.slate, shoeL: 0.3, shoeW: 0.1, shoeH: 0.07 });
  k.put('head', lathe([[0, -0.09], [0.05, -0.085], [0.085, -0.03], [0.108, 0.1], [0.125, 0.24], [0.122, 0.36], [0.07, 0.44], [0, 0.455]], 20), PALE, FIN.skin); k.put('head', lathe([[0, 0], [0.026, 0.01], [0.03, 0.05], [0.012, 0.2], [0, 0.21]], 10), '#e0a08c', FIN.skin, { at: [0, 0.12, 0.13], rot: [0.5, 0, 0], scale: [1, 1, 1.5] });
  for (const s of [1, -1]) { k.put('head', ball(0.032, 8), PALE, FIN.skin, { at: [s * 0.125, 0.2, 0], scale: [0.45, 1.2, 0.8] }); k.put('head', ball(0.03, 8), SUIT2, FIN.matte, { at: [s * 0.118, 0.3, -0.01], scale: [0.5, 1.6, 1.6] }); k.put('head', ring(0.056, 0.007, 16, 5), P.mustard, FIN.brass, { at: [s * 0.058, 0.25, 0.165] }); }
  for (const g of partyHat(P.lemon, P.tomato, 0.12, 0.32)) k.raw('hat', g.translate(0, -0.05, 0).rotateZ(-0.14));
  face(k, b, { skin: PALE, lid: '#d8b8a4', brow: SUIT2, browSize: [0.082, 0.018, 0.022], mouthW: 0.085, mouthH: 0.05, teeth: 'none', pupilR: 0.36 });
  // a clipboard, and a rubber stamp he is fond of
  k.put('propL', rbox(0.3, 0.4, 0.025, 0.02, 1), P.crust, FIN.vinyl, { at: [-0.05, 0, 0.16], rot: [-1.9, 0, 0.2] }); k.put('propL', rbox(0.25, 0.33, 0.012, 0.005, 1), P.white, FIN.matte, { at: [-0.05, 0.018, 0.166], rot: [-1.9, 0, 0.2] });
  k.put('propR', cyl(0.022, 0.022, 0.16, 8), P.tomato, FIN.gloss, { at: [0, -0.06, 0.02] }); k.put('propR', rbox(0.16, 0.07, 0.12, 0.02, 1), P.crust, FIN.vinyl, { at: [0, -0.15, 0.02] }); k.put('propR', rbox(0.15, 0.022, 0.11, 0.006, 1), P.mint, [0.5, 0, 0.6], { at: [0, -0.19, 0.02] });
};
const STAND: Pose = { armL: [22, 12, 10], foreL: [72], armR: [30, 10, 10], foreR: [70], chest: [-3, 0, 0], head: [6, 0, 0], legL: [0, 2, 6], legR: [0, 2, 6] };

// ---- the owner of everything ----
const SKIN = '#f7c49d', ROUND: Build = { thigh: 0.14, shin: 0.14, ankle: 0.07, hipW: 0.13, spine: 0.12, chest: 0.34, neck: 0.03, shoulderW: 0.33, shoulderDrop: 0.08, upper: 0.26, fore: 0.26, hand: 0.2, face: { eyeY: 0.3, eyeX: 0.095, eyeZ: 0.225, eyeR: 0.07, browY: 0.415, mouthY: 0.11, mouthZ: 0.262, hatY: 0.6, hatScale: 1 } };
const glazeParts = (k: Kit, b: Build): void => {
  k.put('chest', lathe([[0, -0.24], [0.36, -0.22], [0.4, 0.03], [0.34, 0.26], [0.18, 0.35], [0, 0.36]], 22), P.plum, FIN.cloth, { scale: [1, 1, 0.78] }); k.put('hips', lathe([[0, -0.15], [0.26, -0.13], [0.34, 0.02], [0.3, 0.16], [0, 0.2]], 20), P.ink, FIN.cloth, { scale: [1, 1, 0.8] }); k.put('chest', slab([[-0.1, 0.33], [0.1, 0.33], [0, -0.05]], 0.05, 0.01), P.cream, FIN.cloth, { at: [0, 0, 0.255], rot: [-0.14, 0, 0] }); k.put('chest', slab([[-0.03, 0.3], [0.03, 0.3], [0.05, 0.02], [0, -0.05], [-0.05, 0.02]], 0.03, 0.008), P.glaze, FIN.gloss, { at: [0, 0, 0.29], rot: [-0.14, 0, 0] });
  for (const s of ['L', 'R'] as const) { k.put(`arm${s}`, lathe([[0, -0.27], [0.09, -0.26], [0.13, -0.02], [0.1, 0.1], [0, 0.11]], 14), P.plum, FIN.cloth); k.put(`fore${s}`, lathe([[0, -0.27], [0.085, -0.26], [0.1, -0.05], [0, 0.02]], 12), P.plum, FIN.cloth); k.put(`fore${s}`, drum(0.095, 0.05, 0.012, 14), P.cream, FIN.cloth, { at: [0, -0.25, 0] }); k.put(`hand${s}`, ball(0.1, 12), SKIN, FIN.skin, { at: [0, -0.07, 0], scale: [0.8, 1, 1] }); k.put(`hand${s}`, rbox(0.1, 0.12, 0.15, 0.045, 2), SKIN, FIN.skin, { at: [0, -0.14, 0.01], rot: [0.3, 0, 0] });
    k.put(`leg${s}`, lathe([[0, -0.15], [0.1, -0.14], [0.13, 0], [0, 0.05]], 12), P.ink, FIN.cloth); k.put(`shin${s}`, lathe([[0, -0.15], [0.085, -0.14], [0.1, 0], [0, 0.03]], 12), P.ink, FIN.cloth); k.put(`foot${s}`, rbox(0.15, 0.1, 0.27, 0.05, 2), P.glaze, FIN.gloss, { at: [0, -0.015, 0.06] }); }
  k.put('head', ball(0.27, 22), SKIN, FIN.skin, { at: [0, 0.26, 0], scale: [0.96, 1.08, 0.92] }); k.put('head', ball(0.245, 20), SKIN, FIN.skin, { at: [0, 0.1, 0.01], scale: [1.06, 0.74, 0.98] }); k.put('head', ball(0.062, 12), '#ee9f78', FIN.skin, { at: [0, 0.235, 0.262], scale: [1, 1.1, 1] }); for (const s of [1, -1]) k.put('head', ball(0.055, 10), SKIN, FIN.skin, { at: [s * 0.262, 0.24, 0], scale: [0.5, 1, 0.8] });
  k.put('head', ball(0.285, 22), P.glaze, FIN.gloss, { at: [0, 0.4, -0.045], scale: [0.98, 0.72, 0.96] }); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.42; k.put('head', ball(0.062, 10), P.glaze, FIN.gloss, { at: [Math.sin(a) * 0.25, 0.43 - Math.abs(i - 3) * 0.012 - (i % 2) * 0.03, Math.cos(a) * 0.215 - 0.02], scale: [0.9, 1.25, 0.7] }); } const C = [P.cream, P.mustard, P.teal, P.sky]; for (let i = 0; i < 20; i++) { const a = i * 2.4, e = 0.35 + (i / 20) * 1.1; k.put('head', pill(0.01, 0.04, 5), C[i % 4], FIN.vinyl, { at: [Math.cos(a) * Math.cos(e) * 0.285, 0.4 + Math.sin(e) * 0.208, -0.045 + Math.sin(a) * Math.cos(e) * 0.277], rot: [a, e, i] }); }
  face(k, b, { skin: SKIN, brow: P.cocoa, browSize: [0.13, 0.036, 0.04], mouthW: 0.2, mouthH: 0.11, teeth: 'top', lip: '#e88a78' });
};
const SEAT: Pose = { armL: [20, 24, 0], foreL: [70], armR: [20, 24, 0], foreR: [70], legL: [0, 8, 8], legR: [0, 8, 8] };
const GLAZE_POSES = {
  rest: SEAT, storm: { ...SEAT, armL: [10, 30, 0], foreL: [30], armR: [88, 10, 0], foreR: [10], chest: [14, 0, 0], head: [-8, 0, 0] }, stamp: { ...SEAT, armL: [10, 70, 0], foreL: [90], armR: [10, 70, 0], foreR: [90], legL: [40, 8, 8], shinL: [50], chest: [-8, 0, 6] }, hold: { ...SEAT, armR: [62, 4, 20], foreR: [56], head: [12, 0, 0] }, bite: { ...SEAT, armR: [70, -14, 26], foreR: [112], head: [4, 0, 0] },
  danceA: { ...SEAT, armL: [20, 130, 0], foreL: [40], armR: [50, 30, 0], foreR: [100], hips: [0, 14, 10], chest: [0, -12, -12], head: [-8, 0, 12], legL: [26, 12, 8], shinL: [40] }, danceB: { ...SEAT, armL: [50, 30, 0], foreL: [100], armR: [50, 30, 0], foreR: [100], hips: [0, -14, -10], chest: [0, 12, 12], head: [-8, 0, -12], legR: [26, 12, 8], shinR: [40] },
} satisfies Record<string, Pose>;
const INSPECT = { rest: STAND, wind: { ...STAND, armR: [30, 130, 0], foreR: [60], chest: [-10, -12, 0], head: [-8, 8, 0] }, stamp: { ...STAND, armR: [64, -18, 20], foreR: [66], chest: [18, 10, 0], head: [22, 8, 0] }, danceA: { ...STAND, hips: [0, 0, 8], spine: [0, 0, -8], head: [0, 0, 14], armR: [36, 60, 0], foreR: [96], legL: [14, 4, 6], shinL: [26] }, danceB: { ...STAND, hips: [0, 0, -8], spine: [0, 0, 8], head: [0, 0, -14], armR: [36, 24, 0], foreR: [60], legR: [14, 4, 6], shinR: [26] } } satisfies Record<string, Pose>;
export class Inspector extends Figure { constructor() { super(THIN, inspectorParts, STAND); this.look = { lid: 0.42, brow: -0.3, smile: 0.5 }; } act(p: keyof typeof INSPECT, stiff = 1): void { this.pose(INSPECT[p], stiff); } }
export class Owner extends Figure { readonly bun = new THREE.Group(); constructor() { super(ROUND, glazeParts, SEAT); this.look = { smile: -1, brow: -1, mouth: 0.5 }; this.rig.bones.propR.add(this.bun); this.bun.position.set(0.02, -0.06, 0.12); } act(p: keyof typeof GLAZE_POSES, stiff = 1): void { this.pose(GLAZE_POSES[p], stiff); } }

// ---- security, on its night off ----
const PAINT: [number, number, number] = [0.34, 0.12, 0];
const COATS = [{ body: P.cream, trim: P.glaze, dark: P.plum, eye: '#7ff3e0' }, { body: '#22a79c', trim: P.mustard, dark: P.pine, eye: P.lemon }, { body: '#7a62c4', trim: P.tomato, dark: P.ink, eye: '#ffb08c' }];
/** A courteous robot in a party hat. Rolls, bobs and waves. */
export class Robot {
  readonly root = new THREE.Group(); private readonly lean = new THREE.Group(); private readonly top = new THREE.Group(); private readonly arms: THREE.Mesh[] = []; talk = 0; wave = 0; readonly height = 1.2;
  constructor(readonly n: number) {
    const C = COATS[n % 3], toy = toyMaterial(), mk = (g: THREE.BufferGeometry[], to: THREE.Object3D): THREE.Mesh => { const m = new THREE.Mesh(join(g), toy); to.add(m); return m; }, w = 0.28, h = 0.55;
    mk([part(ball(0.2, 12), C.dark, FIN.rubber, { at: [0, 0.2, 0] }), part(lathe([[0.12, 0.24], [0.27, 0.23], [0.26, 0.31], [0.14, 0.42], [0, 0.42]], 18, 1), C.trim, PAINT)], this.root); this.root.add(this.lean); this.lean.position.y = 0.38;
    const body = [part(lathe([[0, -0.02], [w * 0.62, 0], [w * 1.02, h * 0.22], [w, h * 0.55], [w * 0.8, h * 0.86], [w * 0.4, h * 1.02], [0, h * 1.04]], 20, 1), C.body, PAINT), part(ring(w * 0.94, 0.05, 20, 6), P.dough, FIN.matte, { at: [0, h * 0.16, 0], rot: [Math.PI / 2, 0, 0] }), part(ring(w * 0.95, 0.05, 20, 6), C.trim, FIN.gloss, { at: [0, h * 0.2, 0], rot: [Math.PI / 2, 0, 0] }), part(ball(0.03, 8), P.mustard, FIN.brass, { at: [0, h * 0.5, w * 1.0] })];
    for (const k of [-1, 1]) body.push(part(lathe([[0.01, 0], [0.06, 0.085], [0.05, 0.1], [0, 0.1]], 8, 0), C.trim, FIN.cloth, { at: [0, h * 0.84, w * 0.84], rot: [-0.2, 0, k * 1.57], scale: [1, 1, 0.5] })); mk(body, this.lean); this.lean.add(this.top); this.top.position.y = h * 1.06;
    const z = 0.21, glow: [number, number, number] = [0.5, 0, 2.2], hd = [part(rbox(0.5, 0.4, 0.42, 0.13, 2), C.body, PAINT, { at: [0, 0.21, 0] }), part(rbox(0.4, 0.28, 0.05, 0.08, 1), '#2c1a44', FIN.gloss, { at: [0, 0.21, z] }), part(cyl(0.09, 0.11, 0.08, 12), C.dark, FIN.rubber)];
    for (const k of [-1, 1]) hd.push(part(ring(0.045, 0.014, 10, 5, Math.PI), C.eye, glow, { at: [k * 0.085, 0.215, z + 0.03] }), part(cyl(0.07, 0.08, 0.05, 12), C.trim, FIN.vinyl, { at: [k * 0.26, 0.21, 0], rot: [0, 0, Math.PI / 2] }), part(ball(0.03, 6), P.glaze, [0.5, 0, 0.4], { at: [k * 0.14, 0.15, z + 0.02], scale: [1.2, 0.8, 0.3] })); hd.push(part(ring(0.05, 0.012, 10, 5, Math.PI), C.eye, glow, { at: [0, 0.155, z + 0.03], rot: [0, 0, Math.PI] }));
    for (const g of partyHat([P.tomato, P.glaze, P.lemon][n % 3], [P.lemon, P.cream, P.teal][n % 3], 0.13, 0.32)) hd.push(g.translate(0.05, 0.39, 0).rotateZ(-0.1)); mk(hd, this.top);
    for (const k of [1, -1]) { const g = [part(ball(0.085, 10), C.trim, PAINT), part(cyl(0.045, 0.045, 0.24, 8), C.dark, FIN.rubber, { at: [0, -0.14, 0] }), part(lathe([[0, 0.05], [0.06, 0.03], [0.08, -0.14], [0, -0.15]], 10, 1), C.body, PAINT, { at: [0, -0.27, 0] }), part(ball(0.095, 10), P.white, FIN.vinyl, { at: [0, -0.48, 0.01], scale: [0.8, 1, 1] })]; const m = mk(g, this.lean); m.position.set(k * 0.32, h * 0.8, 0); this.arms.push(m); }
  }
  /** `beat` drives the bob; each robot dances one step of its own. */
  update(dt: number, beat: number, party: number): void {
    const a = beat * Math.PI, s = Math.sin(a), hop = Math.abs(s); this.talk = damp(this.talk, 0, 10, dt); this.wave = Math.max(0, this.wave - dt); this.lean.position.y = 0.38 + hop * 0.05 * party; this.lean.rotation.z = s * 0.1 * party; this.lean.rotation.y = this.n === 1 ? Math.sin(a * 0.5) * 0.6 * party : 0; this.top.rotation.z = -s * 0.2 * party; this.top.rotation.x = -this.talk * 0.25; this.top.scale.y = 1 + this.talk * 0.12;
    const up = Math.min(1, this.wave * 3); this.arms.forEach((m, i) => { const k = i ? -1 : 1, q = Math.sin(a + (i ? Math.PI : 0)); m.rotation.z = k * (0.28 + party * (this.n === 0 ? 1.2 + q * 0.9 : this.n === 1 ? 1.5 : 0.7 + Math.max(0, q) * 1.9)); m.rotation.x = this.n === 1 ? q * 0.9 * party : -0.2; if (i === 0 && up > 0) m.rotation.z = THREE.MathUtils.lerp(m.rotation.z, 2.6 + Math.sin(beat * 9) * 0.35, up); });
  }
  head(out: THREE.Vector3): THREE.Vector3 { return this.top.getWorldPosition(out); }
}
