import * as THREE from 'three';
import { Spring, clamp, damp, ease, lerp, smooth } from '../../core/math';
import { CREW } from '../../characters/crew';
import { FIN, ball, cyl, drum, join, lathe, part, pill, rbox, ring, tube, type Finish } from '../../kit/geo';
import { P } from '../../kit/palette';
import { toyMaterial } from '../../kit/materials';
import { WEAPON, type Sim } from './sim';

/** Everything in front of the camera is built life-size, then shrunk towards the eye, so it never pokes through a wall. */
const SHRINK = 0.36;
type Pose = [x: number, y: number, z: number, rx: number, ry: number, rz: number];
const mixPose = (a: Pose, b: Pose, k: number): Pose => a.map((v, i) => lerp(v, b[i], k)) as Pose;
/** Poses in order, each reached at its time with its own easing. */
type Keys = Array<[t: number, pose: Pose, e: (k: number) => number]>;
const along = (keys: Keys, t: number): Pose => { let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++; if (i === keys.length - 1) return keys[i][1]; const [a, p] = keys[i], [b, q, e] = keys[i + 1]; return mixPose(p, q, e(clamp((t - a) / (b - a)))); };

const LADLE: Pose = [0.37, -0.25, -0.62, 0.1, 0.2, 0.05], PAN: Pose = [0.42, -0.27, -0.58, 0.52, -0.06, -0.5], POT: Pose = [-0.47, -0.45, -0.82, 0.16, 0.2, 0.06];
const A = WEAPON.ladle, B = WEAPON.pan;
/** Cock, fling, dip for seconds, bring it back loaded. */
const FLING: Keys = [[0, LADLE, ease.out], [A.at * 0.72, [0.34, -0.25, -0.42, 1.55, 0.02, 0.12], ease.out], [A.at + 0.03, [0.2, -0.34, -0.8, -0.5, 0.12, 0], ease.in], [A.at + 0.1, [0.19, -0.37, -0.82, -0.62, 0.12, -0.02], ease.out], [A.at + 0.21, [-0.06, -0.3, -0.56, -0.62, 0.55, 0.1], smooth], [A.at + 0.27, [-0.08, -0.36, -0.58, -0.35, 0.5, 0.3], ease.out], [A.time, LADLE, ease.back]];
/** Up over the head, pause for a breath, then the whole kitchen comes down. */
const SLAM: Keys = [[0, PAN, ease.out], [B.at * 0.62, [0.56, 0.0, -0.66, 1.66, 0.2, -0.2], ease.out], [B.at * 0.8, [0.57, 0.04, -0.62, 1.86, 0.2, -0.16], ease.linear], [B.at, [0.47, 0.1, -0.66, -0.06, 0.5, 0.2], ease.in], [B.at + 0.05, [0.47, -0.27, -0.7, -0.4, 0.5, 0.22], ease.out], [B.at + 0.22, [0.48, -0.26, -0.68, -0.34, 0.48, 0.2], ease.linear], [B.time, PAN, ease.inOut]];
/** The big one. Times are slower because it is a much bigger robot. */
const FINISH: Keys = [[0, PAN, ease.out], [0.5, [0.54, 0.02, -0.64, 1.7, 0.15, -0.2], ease.inOut], [0.86, [0.55, 0.08, -0.6, 1.95, 0.15, -0.16], ease.linear], [0.95, [0.48, 0.24, -0.72, 0.04, 0.5, 0.2], ease.in], [1.02, [0.48, -0.28, -0.74, -0.46, 0.5, 0.22], ease.out], [1.7, [0.5, -0.26, -0.7, -0.38, 0.48, 0.2], ease.linear], [2.3, PAN, ease.inOut]];
export const FINISH_HIT = 0.95;

/** Chunky mitt gripping a bar that runs along z. */
function mitt(color: string, fin: Finish, z: number, side: 1 | -1): THREE.BufferGeometry[] {
  return [part(ball(0.095, 16), color, fin, { at: [side * 0.03, -0.045, z + 0.02], scale: [1, 0.92, 1.06] }), part(rbox(0.13, 0.135, 0.17, 0.055, 4), color, fin, { at: [-side * 0.045, 0.012, z - 0.01], rot: [0, 0, side * 0.35] }), part(pill(0.04, 0.085, 10), color, fin, { at: [side * 0.055, 0.05, z - 0.06], rot: [1.35, side * -0.5, 0] }), part(ball(0.05, 10), color, fin, { at: [-side * 0.02, 0.055, z - 0.02], scale: [1.4, 0.6, 1.5] })];
}
/** Forearm from the wrist at the origin back along +z: gauntlet, cuff, sleeve. */
function forearm(sleeve: string, cuff: string, glove: string, fin: Finish): THREE.BufferGeometry {
  const turn = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2); return join([
    part(turn(lathe([[0.06, -0.05], [0.083, 0.0], [0.088, 0.04], [0.112, 0.1], [0.124, 0.112], [0.114, 0.122], [0.07, 0.12]], 22, 1)), glove, fin), part(turn(ring(0.114, 0.013, 22, 8).rotateX(Math.PI / 2).translate(0, 0.11, 0)), glove, fin),
    part(turn(drum(0.12, 0.085, 0.024, 22).translate(0, 0.165, 0)), cuff, FIN.cloth), part(ball(0.02, 8), P.mustard, FIN.brass, { at: [0.0, 0.118, 0.165] }),
    part(turn(lathe([[0.1, 0.19], [0.15, 0.22], [0.172, 0.33], [0.18, 0.6], [0.2, 0.95], [0, 0.95]], 22, 2)), sleeve, FIN.cloth), ...[0.3, 0.42].map((y, i) => part(turn(ring(0.162 + i * 0.01, 0.014, 20, 6).rotateX(Math.PI / 2).translate(0, y, 0)), sleeve, FIN.cloth)),
  ]);
}

/** The Muscle's arms and her two utensils. Colours follow whatever she is wearing. */
export class Hands {
  readonly group = new THREE.Group(); private readonly ladle = new THREE.Group(); private readonly pan = new THREE.Group(); private readonly pot = new THREE.Group(); private readonly heap: THREE.Mesh; private readonly armR: THREE.Mesh; private readonly armL: THREE.Mesh;
  private up = 0; private sway = { x: new Spring(0, 0, 90, 12), y: new Spring(0, 0, 90, 12), r: new Spring(0, 0, 90, 10), kick: new Spring(0, 0, 200, 15), drop: new Spring(0, 0, 120, 14), wob: new Spring(1, 1, 260, 9) }; private shown: 'ladle' | 'pan' = 'ladle'; private was = 0; private lastYaw = 0; private lastPitch = 0; private bob = 0; private loaded = 1; hidden = false; private t = 0;
  private readonly w1 = new THREE.Vector3(); private readonly w2 = new THREE.Vector3(); private readonly e = new THREE.Euler();
  constructor(outfit: string) {
    const o = CREW.muscle.outfits.find((q) => q.id === outfit) ?? CREW.muscle.outfits[0], fin: Finish = o.id === 'default' ? [0.2, 0, 0] : FIN.vinyl, mat = toyMaterial(), mesh = (g: THREE.BufferGeometry, parent: THREE.Object3D) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; parent.add(m); return m; };
    const steel: Finish = [0.2, 1, 0];
    mesh(join([part(tube([[0, 0, 0.16], [0, 0.0, 0], [0, 0.015, -0.3], [0, 0.07, -0.5], [0, 0.1, -0.56]], 0.021, 24, 10), '#dfe6f4', steel), part(ring(0.035, 0.012, 16, 8), '#dfe6f4', steel, { at: [0, 0, 0.19], rot: [0, Math.PI / 2, 0] }), part(tube([[0, 0, 0.13], [0, 0, -0.13]], 0.032, 4, 12), P.tomato, FIN.rubber),
      part(lathe([[0, -0.13], [0.09, -0.115], [0.155, -0.05], [0.172, 0.03], [0.184, 0.035], [0.18, 0.045], [0.165, 0.03], [0.145, -0.045], [0.08, -0.1], [0, -0.112]], 30, 1), '#e8eef8', steel, { at: [0, 0.1, -0.7] }), ...mitt(o.glove, fin, 0, 1)]), this.ladle);
    const mash = (r: number): THREE.BufferGeometry[] => [part(ball(r, 18), '#ffedb8', FIN.matte, { scale: [1, 0.72, 1] }), ...[[0.45, 0.45, 0.2, 0.55], [-0.5, 0.4, 0.15, 0.5], [0.05, 0.62, -0.25, 0.58], [-0.15, 0.4, 0.5, 0.48], [0.35, 0.35, -0.45, 0.45]].map(([x, y, z, k]) => part(ball(r * k, 12), '#fff3cf', FIN.matte, { at: [x * r, y * r, z * r] })), part(rbox(r * 0.42, r * 0.2, r * 0.42, 0.015, 2), P.lemon, FIN.gloss, { at: [0, r * 1.08, 0], rot: [0.2, 0.5, 0.15] })];
    this.heap = mesh(join(mash(0.15)), this.ladle); this.heap.position.set(0, 0.13, -0.7);
    mesh(join([part(lathe([[0, -0.2], [0.2, -0.2], [0.235, -0.15], [0.24, 0.1], [0.262, 0.115], [0.262, 0.135], [0.235, 0.135], [0.225, 0.05], [0, 0.05]], 34, 1), '#d7dfee', steel), part(ring(0.243, 0.012, 34, 6), P.tomato, FIN.gloss, { at: [0, -0.02, 0], rot: [Math.PI / 2, 0, 0] }), ...[-1, 1].map((k) => part(ring(0.055, 0.016, 16, 8, Math.PI), P.tomato, FIN.rubber, { at: [k * 0.245, 0.06, 0], rot: [0, 0, -k * 1.57] })), ...mash(0.2).map((g) => g.translate(0, 0.06, 0)), part(ball(0.095, 16), o.glove, fin, { at: [-0.25, -0.05, 0.07], scale: [0.8, 1, 1.1] }), part(rbox(0.07, 0.15, 0.17, 0.035, 3), o.glove, fin, { at: [-0.222, -0.05, -0.04], rot: [0, -0.35, 0] }), part(pill(0.038, 0.08, 9), o.glove, fin, { at: [-0.235, 0.075, 0.03], rot: [0.5, 0, 0.3] })]), this.pot);
    mesh(join([part(lathe([[0, -0.02], [0.33, -0.02], [0.35, -0.01], [0.385, 0.075], [0.4, 0.08], [0.392, 0.092], [0.37, 0.085], [0.335, 0.012], [0, 0.012]], 40, 1), '#4a4260', [0.36, 0.75, 0], { at: [0, 0, -0.9] }), part(ring(0.395, 0.01, 40, 6), '#8d86a8', [0.25, 0.9, 0], { at: [0, 0.087, -0.9], rot: [Math.PI / 2, 0, 0] }), part(drum(0.3, 0.012, 0.005, 36), '#5b5276', [0.3, 0.8, 0], { at: [0, -0.024, -0.9] }), part(ring(0.15, 0.02, 30, 6), '#8d86a8', [0.3, 0.8, 0], { at: [0, -0.03, -0.9], rot: [Math.PI / 2, 0, 0] }), part(rbox(0.1, 0.045, 0.3, 0.02, 2), '#4a4260', [0.36, 0.75, 0], { at: [0, 0.045, -0.42], rot: [-0.06, 0, 0] }), part(cyl(0.04, 0.034, 0.52, 14).rotateX(Math.PI / 2), P.tomato, FIN.rubber, { at: [0, 0.03, -0.06], scale: [1.1, 0.9, 1] }), part(ball(0.046, 12), P.mustard, FIN.brass, { at: [0, 0.03, 0.21] }), ...mitt(o.glove, fin, -0.13, 1).map((g) => g.translate(0, 0.03, 0)), ...mitt(o.glove, fin, 0.1, -1).map((g) => g.translate(0, 0.03, 0))]), this.pan);
    const fg = forearm(o.sleeve, o.cuff, o.glove, fin); this.armR = mesh(fg, this.group); this.armL = mesh(fg, this.group); this.group.add(this.ladle, this.pan, this.pot); this.group.scale.setScalar(SHRINK); this.group.name = 'hands';
  }
  /** Both utensils out at once, so nothing compiles later. */
  warm(): void { this.ladle.visible = this.pan.visible = this.pot.visible = true; }
  hurt(size: number): void { this.sway.y.kick(-1.2 * size); this.sway.r.kick(2.4 * size); }
  hitStop(): void { this.sway.kick.kick(1.6); }
  /** Where the food leaves from, in world space. */
  muzzle(out: THREE.Vector3): THREE.Vector3 { return out.set(0, 0.16, -0.72).applyMatrix4(this.ladle.matrixWorld); }
  private place(o: THREE.Object3D, p: Pose, dx: number, dy: number, dr: number): void { o.position.set(p[0] + dx, p[1] + dy, p[2]); o.rotation.set(p[3], p[4], p[5] + dr, 'YXZ'); }
  private aimArm(arm: THREE.Mesh, hold: THREE.Object3D, x: number, y: number, z: number, elbow: [number, number, number]): void { this.w1.set(x, y, z).applyEuler(this.e.copy(hold.rotation)).add(hold.position); arm.position.copy(this.w1); this.w2.set(...elbow); arm.up.set(0, 1, 0); const d = this.w2.distanceTo(this.w1); arm.scale.set(1, 1, Math.max(0.8, d / 0.9)); M.lookAt(this.w2, this.w1, UP); arm.quaternion.setFromRotationMatrix(M); }

  update(sim: Sim, dt: number): void {
    this.t += dt; const p = sim.p, s = this.sway, dy = Math.atan2(Math.sin(p.yaw - this.lastYaw), Math.cos(p.yaw - this.lastYaw)), dp = p.pitch - this.lastPitch, sp = clamp(Math.hypot(p.vx, p.vz) / 4.3); this.lastYaw = p.yaw; this.lastPitch = p.pitch; s.x.target = clamp(dy * 2.6, -0.14, 0.14); s.y.target = clamp(-dp * 2.2, -0.1, 0.1); s.r.target = clamp(dy * 1.6, -0.16, 0.16); for (const q of Object.values(s)) q.step(dt);
    this.bob = damp(this.bob, sp, 8, dt); const st = p.step * 2.35, bx = Math.sin(st) * 0.017 * this.bob + s.x.x, by = -Math.abs(Math.cos(st)) * 0.026 * this.bob + Math.sin(this.t * 1.7) * 0.006 + s.y.x + s.kick.x * 0.02;
    // one utensil goes down, the other comes up
    if (this.shown !== p.weapon) { this.up = Math.max(0, this.up - dt * 9); if (this.up <= 0) { this.shown = p.weapon; this.loaded = 1; } } else this.up = Math.min(1, this.up + dt * (this.hidden ? -9 : 5.5)); if (this.hidden) this.up = Math.max(0, this.up - dt * 6);
    const low = -(1 - ease.back(clamp(this.up))) * 0.75, act = sim.act?.weapon === this.shown ? sim.act : null, t = act?.t ?? 0, lad = this.shown === 'ladle'; this.ladle.visible = this.pot.visible = lad && this.up > 0.01; this.pan.visible = !lad && this.up > 0.01; this.armL.visible = this.armR.visible = this.up > 0.01;
    if (lad) {
      const pose = act ? along(FLING, t) : LADLE; this.place(this.ladle, pose, bx, by + low, -s.r.x * 0.6); const dip = act ? Math.exp(-(((t - A.at - 0.22) / 0.05) ** 2)) : 0; this.place(this.pot, POT, bx * 0.8, by + low - dip * 0.05, s.r.x * 0.5 - dip * 0.1);
      if (act && t >= A.at && this.was < A.at) this.loaded = 0; if (act && t > A.at + 0.24) this.loaded = Math.min(1, this.loaded + dt * 14); if (!act) this.loaded = Math.min(1, this.loaded + dt * 14); if (act && this.was <= A.at + 0.24 && t > A.at + 0.24) s.wob.kick(6);
      const j = s.wob.x; this.heap.scale.set(this.loaded / Math.sqrt(j), this.loaded * j, this.loaded / Math.sqrt(j)); this.heap.visible = this.loaded > 0.03; if (act && t < A.at) { const k = smooth(t / A.at); this.heap.scale.y *= 1 - 0.28 * k; this.heap.scale.x *= 1 + 0.16 * k; }
      this.aimArm(this.armR, this.ladle, 0.02, -0.05, 0.08, [0.86 + bx, -0.66 + low, -0.3]); this.aimArm(this.armL, this.pot, -0.26, -0.08, 0.14, [-0.98 + bx, -0.74 + low, -0.42]);
    } else {
      const pose = sim.over === 'win' ? along(FINISH, sim.endT) : act ? along(SLAM, t) : PAN; this.place(this.pan, pose, bx, by + low, -s.r.x * 0.6); this.aimArm(this.armR, this.pan, 0.02, -0.02, -0.04, [0.9 + bx, -0.62 + low, -0.24]); this.aimArm(this.armL, this.pan, -0.02, -0.02, 0.2, [-0.1 + bx, -0.95 + low, -0.2]);
    }
    this.was = t;
  }
}
const M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
