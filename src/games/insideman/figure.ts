import * as THREE from 'three';
import { assemble, BONES, createRig, type BoneName, type Build, type Rig } from '../../characters/rig';
import { toEuler, type Pose } from '../../characters/clips';
import { FIN, Kit, P, ball, drum, face, lathe, limbs, pill, rbox, ring, slab, trunk, tube } from '../../characters/parts';
import { clamp, damp } from '../../core/math';
import { toyMaterial } from '../../kit/materials';
import { part, join } from '../../kit/geo';
import { blobTexture, drawn } from '../../kit/textures';

const MOVERS = BONES.filter((b) => !/^(root|brow|eye|lid|mouth|hat|prop)/.test(b));
export interface Look { mouth?: number; smile?: number; brow?: number; worry?: number; lid?: number; x?: number; y?: number }

/** A hand-built person on the crew's own skeleton, moved by springs between poses. */
export class Figure {
  readonly root = new THREE.Group(); readonly rig: Rig; readonly mesh: THREE.SkinnedMesh; face: Look = {}; talk = 0; stiff = 1;
  private goal = new Map<BoneName, [number, number, number]>(); private pos = new Map<BoneName, THREE.Vector3>(); private vel = new Map<BoneName, THREE.Vector3>(); private move = new THREE.Vector3(); private moveV = new THREE.Vector3(); private moveTo = new THREE.Vector3(); private squash = 1; private squashV = 0; private now = { mouth: 0, smile: 0, brow: 0, worry: 0, lid: 0, x: 0, y: 0 }; private blink = 2; private t = 0;
  constructor(private readonly build: Build, make: (k: Kit, b: Build) => void, private readonly idle: Pose) {
    this.rig = createRig(build); const k = new Kit(); make(k, build); this.mesh = new THREE.SkinnedMesh(assemble(this.rig, k.pieces), toyMaterial()); this.mesh.bind(this.rig.skeleton, new THREE.Matrix4()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.root.add(this.rig.bones.root, this.mesh); for (const b of MOVERS) { this.pos.set(b, new THREE.Vector3()); this.vel.set(b, new THREE.Vector3()); } this.pose(idle, 1, true);
  }
  /** Spring toward a pose. Anything it leaves out falls back to the idle pose. */
  pose(p: Pose, stiff = 1, now = false): void { this.stiff = stiff; for (const b of MOVERS) this.goal.set(b, toEuler(b, (p[b] as number[]) ?? (this.idle[b] as number[]) ?? [0, 0, 0])); const m = p.move ?? this.idle.move ?? [0, 0, 0]; this.moveTo.set(...m); if (now) { for (const b of MOVERS) this.pos.get(b)!.set(...this.goal.get(b)!); this.move.copy(this.moveTo); } }
  boing(v: number): void { this.squashV += v; }
  update(dt: number): void {
    this.t += dt; const h = dt / 2, B = this.rig.bones, br = Math.sin(this.t * 1.7) * 0.02;
    for (const b of MOVERS) { const g = this.goal.get(b)!, p = this.pos.get(b)!, v = this.vel.get(b)!, k = (/^(head|hand|fore|neck)/.test(b) ? 190 : 300) * this.stiff, d = Math.sqrt(k) * 1.2; for (let s = 0; s < 2; s++) { v.x += ((g[0] - p.x) * k - v.x * d) * h; v.y += ((g[1] - p.y) * k - v.y * d) * h; v.z += ((g[2] - p.z) * k - v.z * d) * h; p.addScaledVector(v, h); } B[b].rotation.set(p.x + (b === 'chest' ? br : b === 'head' ? -br * 0.8 : 0), p.y, p.z); }
    const k = 260 * this.stiff, d = Math.sqrt(k) * 1.2; for (let s = 0; s < 2; s++) { this.moveV.x += ((this.moveTo.x - this.move.x) * k - this.moveV.x * d) * h; this.moveV.y += ((this.moveTo.y - this.move.y) * k - this.moveV.y * d) * h; this.moveV.z += ((this.moveTo.z - this.move.z) * k - this.moveV.z * d) * h; this.move.addScaledVector(this.moveV, h); this.squashV += ((1 - this.squash) * 300 - this.squashV * 15) * h; this.squash += this.squashV * h; }
    const r = this.rig.rest.hips, q = clamp(this.squash, 0.6, 1.4); B.hips.position.set(r[0] + this.move.x, r[1] + this.move.y, r[2] + this.move.z); B.root.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q));
    const n = this.now, f = this.face, F = this.build.face; for (const key of ['mouth', 'smile', 'brow', 'worry', 'lid', 'x', 'y'] as const) n[key] = damp(n[key], f[key] ?? 0, 18, dt); this.blink -= dt; if (this.blink < -0.13) this.blink = 1.5 + ((this.t * 7.3) % 2.6); const shut = clamp(Math.max(n.lid, this.blink < 0 ? 1 : 0), -0.4, 1);
    for (const s of ['L', 'R'] as const) { const w = s === 'L' ? 1 : -1, rest = this.rig.rest[`brow${s}`]; B[`lid${s}`].rotation.x = -0.95 + shut * 1.75; B[`eye${s}`].rotation.set(-n.y * 0.5, n.x * 0.5, 0); B[`brow${s}`].position.set(rest[0], rest[1] + n.brow * 0.45 * F.eyeR, rest[2]); B[`brow${s}`].rotation.z = w * ((n.brow < 0 ? -n.brow * 0.5 : -0.1) - n.worry * 0.5); }
    const open = Math.max(n.mouth, this.talk), sad = n.smile < -0.05; B.mouth.rotation.z = sad && open < 0.3 ? Math.PI : 0; B.mouth.scale.set(0.8 + 0.3 * Math.abs(n.smile), 0.2 + open * 0.95 + Math.abs(n.smile) * 0.14, 1); this.talk = damp(this.talk, 0, 16, dt);
  }
  dispose(): void { this.mesh.geometry.dispose(); this.rig.skeleton.dispose(); }
}

// ---- the health inspector ----
const SUIT = '#8d96ab', SUIT2 = '#6c758d', PALE = '#ecd3bd', BUILD: Build = { thigh: 0.4, shin: 0.42, ankle: 0.07, hipW: 0.085, spine: 0.27, chest: 0.4, neck: 0.13, shoulderW: 0.19, shoulderDrop: 0.07, upper: 0.34, fore: 0.34, hand: 0.15, face: { eyeY: 0.27, eyeX: 0.055, eyeZ: 0.115, eyeR: 0.046, browY: 0.35, mouthY: 0.09, mouthZ: 0.128, hatY: 0.44, hatScale: 1 } };
const inspectorParts = (k: Kit, b: Build): void => {
  // a long grey coat hanger of a man
  trunk(k, b, { chest: SUIT, hips: SUIT2, chestW: 0.17, chestD: 0.15, waistW: 0.135, hipW: 0.15, hipD: 0.14, hipsH: 0.14 });
  k.put('hips', lathe([[0.13, -0.3], [0.2, -0.3], [0.165, -0.02], [0.14, 0.1]], 20), SUIT, FIN.cloth, { scale: [1, 1, 0.9] });
  k.put('chest', slab([[-0.06, 0.38], [0.06, 0.38], [0, 0.04]], 0.04, 0.008), P.white, FIN.cloth, { at: [0, 0, 0.145], rot: [-0.1, 0, 0] }); k.put('chest', slab([[-0.014, 0.33], [0.014, 0.33], [0.026, 0.06], [0, 0.0], [-0.026, 0.06]], 0.02, 0.006), P.ink, FIN.gloss, { at: [0, 0, 0.172], rot: [-0.1, 0, 0] });
  for (const s of [1, -1]) { k.put('chest', slab([[0, 0], [0.085, 0.2], [0.1, 0.36], [0.055, 0.385]], 0.024, 0.008), SUIT2, FIN.cloth, { at: [0, 0.0, 0.158], rot: [-0.1, 0, 0], scale: [s, 1, 1] }); k.put('chest', ball(0.07, 12), SUIT, FIN.cloth, { at: [s * 0.18, 0.34, 0], scale: [1.1, 0.6, 1] }); }
  for (let i = 0; i < 2; i++) k.put('chest', drum(0.017, 0.014, 0.004, 10), P.ink, FIN.gloss, { at: [0.01, -0.03 - i * 0.11, 0.163 - i * 0.012], rot: [Math.PI / 2, 0, 0] });
  limbs(k, b, { skin: PALE, sleeve: SUIT, sleeveLen: 2, cuff: P.white, armR: 0.052, foreR: 0.052, handR: 0.066, trouser: SUIT2, legLen: 2, thighR: 0.078, shinR: 0.06, shoe: P.ink, shoeFin: FIN.gloss, sole: P.slate, shoeL: 0.3, shoeW: 0.1, shoeH: 0.07 });
  // head like a disappointed candle, under a bowler
  k.put('head', lathe([[0, -0.09], [0.05, -0.085], [0.085, -0.03], [0.108, 0.1], [0.125, 0.24], [0.122, 0.36], [0.07, 0.44], [0, 0.455]], 22), PALE, FIN.skin); k.put('head', lathe([[0, 0], [0.026, 0.01], [0.03, 0.05], [0.012, 0.2], [0, 0.21]], 12), '#e0a08c', FIN.skin, { at: [0, 0.12, 0.13], rot: [0.5, 0, 0], scale: [1, 1, 1.5] });
  for (const s of [1, -1]) { k.put('head', ball(0.032, 10), PALE, FIN.skin, { at: [s * 0.125, 0.2, 0], scale: [0.45, 1.2, 0.8] }); k.put('head', ball(0.03, 8), SUIT2, FIN.matte, { at: [s * 0.118, 0.3, -0.01], scale: [0.5, 1.6, 1.6] }); k.put('head', ring(0.056, 0.007, 20, 6), P.mustard, FIN.brass, { at: [s * 0.058, 0.25, 0.165] }); }
  k.put('head', pill(0.006, 0.02, 6), P.mustard, FIN.brass, { at: [0, 0.262, 0.17], rot: [0, 0, Math.PI / 2] });
  k.put('hat', lathe([[0, 0], [0.13, 0], [0.2, 0.012], [0.215, 0.035], [0.2, 0.03], [0.138, 0.03], [0.14, 0.1], [0.115, 0.175], [0.06, 0.21], [0, 0.215]], 26, 0), P.slate, FIN.cloth, { at: [0, -0.07, 0], rot: [0.03, 0, 0] }); k.put('hat', ring(0.139, 0.016, 24, 6).rotateX(Math.PI / 2), P.ink, FIN.gloss, { at: [0, -0.025, 0] });
  face(k, b, { skin: PALE, lid: '#d8b8a4', brow: SUIT2, browSize: [0.082, 0.018, 0.022], mouthW: 0.085, mouthH: 0.05, teeth: 'none', pupilR: 0.36 });
};
export const STAND: Pose = { armL: [22, 12, 10], foreL: [72], handL: [0, 0, 0], armR: [30, 10, 10], foreR: [70], chest: [-3, 0, 0], head: [6, 0, 0], legL: [0, 2, 6], legR: [0, 2, 6] };
const SIT: Pose = { legL: [86, 7, 4], legR: [86, 10, 4], shinL: [84], shinR: [78], armR: [44, 2, 24], foreR: [92], armL: [10, 26, 0], foreL: [34], spine: [4, 0, 0], neck: [5, 0, 0], head: [8, 0, 0], move: [0, -0.33, 0] };
const POSES = {
  stand: STAND, look: { ...STAND, head: [2, 26, 0], chest: [-3, 12, 0] }, write: { ...STAND, armR: [52, -12, 20], foreR: [86], head: [24, 8, 0], neck: [10, 0, 0] },
  wind: { ...STAND, armR: [30, 120, 0], foreR: [70], chest: [-12, -14, 0], head: [-8, 10, 0] }, stamp: { ...STAND, armR: [60, -18, 20], foreR: [70], chest: [18, 10, 0], head: [22, 8, 0], spine: [8, 0, 0] },
  point: { ...STAND, armR: [88, 20, 0], foreR: [4], chest: [4, 22, 0], head: [0, 8, 0] }, peek: { ...STAND, armR: [34, -6, 20], foreR: [126], head: [26, 14, 0], neck: [14, 0, 0], chest: [6, 0, 0] },
  sit: SIT, shrug: { ...SIT, armR: [26, 46, 0], foreR: [104], armL: [26, 46, 0], foreL: [104], handL: [-40], handR: [-40], head: [-6, 0, 20], neck: [0, 0, 0], spine: [0, 0, 0] }, sitStamp: { ...SIT, armL: [84, 18, 0], foreL: [14], head: [16, 10, 0] }, sitWind: { ...SIT, armL: [40, 110, 0], foreL: [70], head: [16, 6, 0] }, jolt: { ...SIT, head: [-14, 24, 0], neck: [0, 0, 0], spine: [0, 0, 0], armR: [50, 6, 20], foreR: [96] },
  pin: { ...STAND, armR: [92, 4, 0], foreR: [20], armL: [92, 4, 0], foreL: [20], chest: [14, 0, 0] }, clap: { ...STAND, armR: [60, -16, 20], foreR: [64], armL: [60, -16, 20], foreL: [64], head: [10, 0, 8] },
} satisfies Record<string, Pose>;
export type InspectorPose = keyof typeof POSES;

const textPlane = (w: number, h: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, glow = 1): THREE.Mesh => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: drawn(Math.round(w * 900), Math.round(h * 900), draw), color: new THREE.Color(glow, glow, glow) }));
/** The handheld his whole heart lives in: Lil' Wretches, glowing mint. */
function phoneMesh(): { group: THREE.Group; screen: THREE.Mesh } {
  const group = new THREE.Group(), body = new THREE.Mesh(part(rbox(0.13, 0.22, 0.028, 0.02, 2), P.ink, FIN.gloss), toyMaterial()); const screen = textPlane(0.11, 0.19, (g, w, h) => { g.fillStyle = '#8fe0c2'; g.fillRect(0, 0, w, h); const u = w / 11, px = ['..#...#..', '..##.##..', '.#######.', '.#.###.#.', '.#######.', '..#####..', '.##.#.##.', '.#.....#.']; px.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') { g.fillStyle = '#14574f'; g.fillRect((x + 1) * u, (y + 3) * u, u + 0.5, u + 0.5); } })); g.fillStyle = '#ff5d9e'; g.fillRect(u, h - u * 4, u * 9, u * 2.4); g.fillStyle = '#fff0d4'; g.fillRect(u * 1.5, h - u * 3.3, u * 5, u); g.fillStyle = '#14574f'; g.fillRect(u, u, u * 6, u); }, 1.9);
  screen.position.z = 0.0155; const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.7), new THREE.MeshBasicMaterial({ map: blobTexture(), color: '#3fae92', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); halo.position.z = 0.03; group.add(body, screen, halo); return { group, screen };
}
export class Inspector extends Figure {
  readonly clip = new THREE.Group(); readonly stamp = new THREE.Group(); readonly phone = phoneMesh(); private pocket!: THREE.Group; private marks: THREE.Mesh; private queue: Array<{ at: number; run: () => void }> = []; private clock = 0; private tap = 0; readonly sitting: boolean; private gaze: InspectorPose = 'stand'; private gazeT = 3;
  /** `owes` is true when the Lookout has beaten him, and he has stopped caring. */
  constructor(owes: boolean) {
    super(BUILD, inspectorParts, owes ? SIT : STAND); this.sitting = owes; const B = this.rig.bones, mk = (g: THREE.BufferGeometry): THREE.Mesh => { const m = new THREE.Mesh(g, toyMaterial()); m.castShadow = true; return m; };
    const board = mk(join([part(rbox(0.34, 0.46, 0.025, 0.02, 1), P.crust, FIN.vinyl), part(rbox(0.29, 0.38, 0.012, 0.005, 1), P.white, FIN.matte, { at: [0, -0.02, 0.018] }), part(rbox(0.15, 0.06, 0.05, 0.015, 1), P.mustard, FIN.brass, { at: [0, 0.205, 0.02] }), ...[0, 1, 2, 3, 4].map((i) => part(rbox(0.2 - (i % 2) * 0.05, 0.014, 0.008, 0.002, 1), SUIT2, FIN.matte, { at: [-0.02, 0.1 - i * 0.055, 0.026] }))])); this.clip.add(board);
    this.marks = mk(join([0, 1, 2].map((i) => part(slab([[-0.05, -0.015], [0.05, -0.015], [0.05, 0.015], [-0.05, 0.015]], 0.008, 0.002), P.tomato, [0.6, 0, 0.5], { at: [0.05, 0.08 - i * 0.09, 0.03], rot: [0, 0, 0.3] })))); this.marks.visible = false; this.clip.add(this.marks);
    // the stamp: bigger than it needs to be, like the job
    this.stamp.add(mk(join([part(lathe([[0, 0.3], [0.05, 0.29], [0.062, 0.24], [0.03, 0.17], [0.03, 0.1], [0.07, 0.07], [0, 0.06]], 16), P.tomato, FIN.gloss), part(rbox(0.22, 0.08, 0.15, 0.02, 1), P.crust, FIN.vinyl, { at: [0, 0.035, 0] }), part(rbox(0.2, 0.025, 0.135, 0.008, 1), P.tomato, [0.5, 0, 0.35], { at: [0, -0.014, 0] })])));
    const badge = textPlane(0.15, 0.085, (g, w, h) => { g.fillStyle = P.white; g.fillRect(0, 0, w, h); g.fillStyle = P.tomato; g.fillRect(0, 0, w, h * 0.34); g.fillStyle = P.ink; g.font = `800 ${h * 0.4}px Futura, "Avenir Next Condensed", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('INSPECTOR', w / 2, h * 0.68, w * 0.92); }); badge.position.set(-0.088, 0.2, 0.178); badge.rotation.set(-0.1, -0.18, 0); B.chest.add(badge);
    this.pocket = this.phone.group; if (owes) { B.propR.add(this.pocket); this.pocket.position.set(0, -0.03, 0.06); this.pocket.rotation.set(-1.15, Math.PI, 0); this.pocket.scale.setScalar(1.25); this.clip.position.set(-0.02, -0.06, 0.1); this.clip.rotation.set(0.2, 0.5, Math.PI); B.propL.add(this.clip); this.stamp.scale.setScalar(0.9); this.stamp.visible = false; B.propL.add(this.stamp); } else { this.pocket.position.set(0.085, 0.185, 0.155); this.pocket.rotation.set(-0.1, 0.18, 0.12); this.pocket.scale.setScalar(0.85); B.chest.add(this.pocket); B.propL.add(this.clip); this.clip.position.set(-0.1, 0.02, 0.2); this.clip.rotation.set(-1.9, 0.0, 0.25); B.propR.add(this.stamp); this.stamp.position.set(0, -0.02, 0.02); this.stamp.rotation.set(Math.PI * 0.94, 0, 0); }
    this.calm();
  }
  calm(): void { this.pose(this.sitting ? POSES.sit : POSES.stand, 0.7); this.face = this.sitting ? { lid: 0.42, y: -0.7, smile: 0.5 } : { lid: 0.42, brow: -0.5, smile: -0.9 }; }
  act(p: InspectorPose, stiff = 1): void { this.pose(POSES[p], stiff); }
  private later(s: number, run: () => void): void { this.queue.push({ at: this.clock + s, run }); }
  /** Wind up and stamp. `hit` runs on the exact frame it lands. */
  violation(hit: () => void): void { this.queue = []; this.act('wind', 2.4); this.boing(2); this.face = { brow: -1, smile: -1, mouth: 0.1 }; this.gazeT = 4; this.later(0.3, () => { this.act('stamp', 5); this.boing(-3.5); this.marks.visible = true; hit(); }); this.later(0.95, () => this.act('point', 1.2)); this.later(1.9, () => this.calm()); }
  /** He looks up, shrugs enormously, stamps the air and goes back to his game. */
  shrug(hit: () => void): void { this.queue = []; this.act('jolt', 2.2); this.face = { brow: 1, lid: -0.2 }; this.later(0.45, () => { this.act('shrug', 1.8); this.boing(3); this.face = { brow: 1, smile: -0.4, lid: 0.2 }; }); this.later(1.35, () => { this.act('sitWind', 2.4); this.stamp.visible = true; this.clip.visible = false; this.stamp.rotation.set(Math.PI * 0.9, 0, 0); this.face = { lid: 0.5, y: -0.7 }; }); this.later(1.7, () => { this.act('sitStamp', 5); this.boing(-3); hit(); }); this.later(2.6, () => { this.stamp.visible = false; this.clip.visible = true; this.calm(); }); }
  override update(dt: number): void {
    this.clock += dt; for (const q of this.queue.filter((e) => e.at <= this.clock)) { this.queue.splice(this.queue.indexOf(q), 1); q.run(); }
    if (!this.queue.length) { this.gazeT -= dt; if (this.gazeT < 0) { if (this.sitting) { this.gazeT = 0.16 + (this.tap++ % 5 ? 0 : 1.1); this.boing(-0.22); } else { const n: InspectorPose[] = ['look', 'write', 'stand', 'peek', 'write', 'look']; this.gaze = n[this.tap++ % n.length]; this.act(this.gaze, 0.6); this.gazeT = this.gaze === 'peek' ? 2.2 : 2.8; this.face = this.gaze === 'peek' ? { lid: 0.2, smile: 0.7, y: -0.6, brow: 0.6 } : { lid: 0.42, brow: -0.5, smile: -0.9, y: this.gaze === 'write' ? -0.6 : 0, x: this.gaze === 'look' ? 0.5 : 0 }; } } }
    super.update(dt);
  }
}

// ---- Barnaby Glaze, doughnut billionaire ----
const SKIN = '#f7c49d', BOSS: Build = { thigh: 0.1, shin: 0.1, ankle: 0.05, hipW: 0.1, spine: 0.12, chest: 0.34, neck: 0.03, shoulderW: 0.33, shoulderDrop: 0.08, upper: 0.26, fore: 0.26, hand: 0.2, face: { eyeY: 0.3, eyeX: 0.095, eyeZ: 0.225, eyeR: 0.07, browY: 0.415, mouthY: 0.11, mouthZ: 0.262, hatY: 0.6, hatScale: 1 } };
const glazeParts = (k: Kit, b: Build): void => {
  k.put('chest', lathe([[0, -0.2], [0.34, -0.2], [0.37, 0.05], [0.33, 0.26], [0.18, 0.35], [0, 0.36]], 24), P.plum, FIN.cloth, { scale: [1, 1, 0.72] }); k.put('chest', slab([[-0.1, 0.33], [0.1, 0.33], [0, -0.05]], 0.05, 0.01), P.cream, FIN.cloth, { at: [0, 0, 0.235], rot: [-0.14, 0, 0] }); k.put('chest', slab([[-0.03, 0.3], [0.03, 0.3], [0.05, 0.02], [0, -0.05], [-0.05, 0.02]], 0.03, 0.008), P.glaze, FIN.gloss, { at: [0, 0, 0.27], rot: [-0.14, 0, 0] });
  for (const s of ['L', 'R'] as const) { k.put(`arm${s}`, lathe([[0, -0.27], [0.09, -0.26], [0.13, -0.02], [0.1, 0.1], [0, 0.11]], 16), P.plum, FIN.cloth); k.put(`fore${s}`, lathe([[0, -0.27], [0.085, -0.26], [0.1, -0.05], [0, 0.02]], 14), P.plum, FIN.cloth); k.put(`fore${s}`, drum(0.095, 0.05, 0.012, 16), P.cream, FIN.cloth, { at: [0, -0.25, 0] }); k.put(`hand${s}`, ball(0.1, 14), SKIN, FIN.skin, { at: [0, -0.07, 0], scale: [0.8, 1, 1] }); k.put(`hand${s}`, rbox(0.1, 0.12, 0.15, 0.045, 2), SKIN, FIN.skin, { at: [0, -0.14, 0.01], rot: [0.3, 0, 0] }); }
  k.put('head', ball(0.27, 26), SKIN, FIN.skin, { at: [0, 0.26, 0], scale: [0.96, 1.08, 0.92] }); k.put('head', ball(0.245, 22), SKIN, FIN.skin, { at: [0, 0.1, 0.01], scale: [1.06, 0.74, 0.98] }); k.put('head', ball(0.062, 14), '#ee9f78', FIN.skin, { at: [0, 0.235, 0.262], scale: [1, 1.1, 1] }); for (const s of [1, -1]) k.put('head', ball(0.055, 10), SKIN, FIN.skin, { at: [s * 0.262, 0.24, 0], scale: [0.5, 1, 0.8] });
  // hair: poured, set, and covered in sprinkles
  k.put('head', ball(0.285, 26), P.glaze, FIN.gloss, { at: [0, 0.4, -0.045], scale: [0.98, 0.72, 0.96] }); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.42; k.put('head', ball(0.062, 12), P.glaze, FIN.gloss, { at: [Math.sin(a) * 0.25, 0.43 - Math.abs(i - 3) * 0.012 - (i % 2) * 0.03, Math.cos(a) * 0.215 - 0.02], scale: [0.9, 1.25, 0.7] }); } const C = [P.cream, P.mustard, P.teal, P.sky]; for (let i = 0; i < 22; i++) { const a = i * 2.4, e = 0.35 + (i / 22) * 1.1; k.put('head', pill(0.01, 0.04, 5), C[i % 4], FIN.vinyl, { at: [Math.cos(a) * Math.cos(e) * 0.285, 0.4 + Math.sin(e) * 0.208, -0.045 + Math.sin(a) * Math.cos(e) * 0.277], rot: [a, e, i] }); }
  face(k, b, { skin: SKIN, brow: P.cocoa, browSize: [0.13, 0.036, 0.04], mouthW: 0.2, mouthH: 0.11, teeth: 'top', lip: '#e88a78' }); k.put('mouth', rbox(0.035, 0.032, 0.034, 0.008, 1), P.mustard, FIN.brass, { at: [0.035, -0.016, 0.026] });
  // a spoon for a man who does not share
  k.put('propR', tube([[0, 0, 0], [0, 0.02, 0.25], [0, 0.05, 0.42]], 0.018, 10, 6), P.mustard, FIN.brass, { at: [0, 0, 0.04] }); k.put('propR', ball(0.095, 14), P.mustard, FIN.brass, { at: [0, 0.05, 0.53], scale: [0.85, 0.3, 1.15] });
};
const REST: Pose = { armL: [20, 24, 0], foreL: [70], armR: [52, 8, 0], foreR: [60], head: [4, 0, 0] };
export const GLAZE_POSES = { rest: REST, want: { ...REST, armR: [78, 8, 0], foreR: [16], head: [-4, 0, 10], chest: [8, 0, 0] }, taste: { ...REST, armR: [60, -18, 20], foreR: [116], head: [-10, 0, 0], chest: [-8, 0, 0] }, joy: { ...REST, armR: [30, 130, 0], foreR: [30], armL: [30, 130, 0], foreL: [30], head: [-16, 0, 0], chest: [-10, 0, 0] }, huff: { ...REST, armL: [40, -4, 10], foreL: [110], armR: [40, -4, 10], foreR: [110], head: [10, 26, 0], chest: [0, 18, 0] } } satisfies Record<string, Pose>;
export class Glaze extends Figure { constructor() { super(BOSS, glazeParts, REST); this.face = { smile: 1, brow: 0.4, mouth: 0.2 }; } act(p: keyof typeof GLAZE_POSES, stiff = 1): void { this.pose(GLAZE_POSES[p], stiff); } }
