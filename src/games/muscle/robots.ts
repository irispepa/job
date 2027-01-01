import * as THREE from 'three';
import { Spring, clamp, damp, smooth, wrapAngle } from '../../core/math';
import { toyMaterial, toyMaterialOwn } from '../../kit/materials';
import { JOINTS, SIZES, headAt, model, type Joint } from './robotkit';
import type { RobotType } from './layout';
import { SPEC, type Robot } from './sim';

const POOL: Record<RobotType, number> = { greeter: 6, usher: 4, bouncer: 3, boss: 1 }, TYPES: RobotType[] = ['greeter', 'usher', 'bouncer', 'boss'], LEFT = 16, UP = new THREE.Vector3(0, 1, 0);
type Chan = 'lean' | 'roll' | 'squash' | 'aLx' | 'aLz' | 'aRx' | 'aRz' | 'fL' | 'fR' | 'hx' | 'hy' | 'hz' | 'twist';
const REST: Record<Chan, number> = { lean: 0, roll: 0, squash: 1, aLx: -0.15, aLz: 0.18, aRx: -0.15, aRz: 0.18, fL: -0.35, fR: -0.35, hx: 0, hy: 0, hz: 0, twist: 0 };
const STIFF: Partial<Record<Chan, [number, number]>> = { squash: [320, 13], lean: [150, 13], roll: [130, 9], hx: [120, 9], hy: [110, 11], hz: [110, 8] };
const AMBER = new THREE.Color('#ffae30'), WHITE = new THREE.Color('#fff2d8'), RED = new THREE.Color('#ff4a30');

/** One robot on screen. Joints are springs, so everything overshoots and wobbles like a toy. */
class RobotView {
  readonly group = new THREE.Group(); readonly mesh: THREE.SkinnedMesh; readonly mat = toyMaterialOwn(); private readonly bones = {} as Record<Joint, THREE.Bone>; private readonly s = {} as Record<Chan, Spring>; readonly rest; id = -1; flash = 0; private spin = 0; private t = Math.random() * 0; private shock = 0; armour = [1, 1, 1]; private wasVx = 0; private wasVz = 0; dead = -1; tint = new THREE.Color(1, 1, 1); talk = 0;
  constructor(readonly type: RobotType) {
    const M = model(type); this.rest = M.rest; for (const j of JOINTS) { const b = new THREE.Bone(); b.position.set(...M.rest[j]); this.bones[j] = b; } const B = this.bones, link: Array<[Joint, Joint[]]> = [['root', ['base', 'body']], ['base', ['wheel']], ['body', ['head', 'armL', 'armR']], ['head', ['eyes', 'shock', 'antenna', 'hat']], ['armL', ['foreL', 'plateL']], ['armR', ['foreR', 'plateR']], ['foreL', ['tray']]]; for (const [p, kids] of link) B[p].add(...kids.map((k) => B[k]));
    B.root.updateMatrixWorld(true); this.mesh = new THREE.SkinnedMesh(M.geo, this.mat); this.group.add(B.root, this.mesh); this.mesh.bind(new THREE.Skeleton(JOINTS.map((j) => B[j])), new THREE.Matrix4()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, SPEC[type].h / 2, 0), SPEC[type].h * 1.1); this.mesh.name = `robot-${type}`;
    for (const c of Object.keys(REST) as Chan[]) { const [k, d] = STIFF[c] ?? [170, 12]; this.s[c] = new Spring(REST[c], REST[c], k, d); }
  }
  reset(id: number): void { this.id = id; this.dead = -1; this.flash = 0; this.shock = 0; this.armour = [1, 1, 1]; this.spin = 0; this.talk = 0; for (const c of Object.keys(REST) as Chan[]) this.s[c].snap(REST[c]); this.mat.emissive.setRGB(0, 0, 0); this.group.visible = true; for (const j of JOINTS) { this.bones[j].scale.setScalar(1); this.bones[j].position.set(...this.rest[j]); } }
  private aim(o: Partial<Record<Chan, number>>): void { for (const c of Object.keys(REST) as Chan[]) this.s[c].target = o[c] ?? REST[c]; }
  /** Jolt away from a blow, in the robot's own frame. */
  hit(dx: number, dz: number, yaw: number, size: number): void { const f = dx * Math.sin(yaw) + dz * Math.cos(yaw), r = dx * Math.cos(yaw) - dz * Math.sin(yaw); this.s.lean.kick(f * 5 * size); this.s.roll.kick(-r * 5 * size); this.s.hx.kick(f * 9 * size); this.s.hz.kick(-r * 8 * size); this.s.squash.kick(-3.2 * size); this.s.aLx.kick(-7 * size); this.s.aRx.kick(-7 * size); this.flash = 1; this.shock = 0.45; }
  headPos(out: THREE.Vector3): THREE.Vector3 { return this.bones.head.getWorldPosition(out); }
  jolt(v: number): void { this.s.squash.kick(v); }

  update(r: Robot, dt: number, px: number, pz: number): void {
    this.t += dt; const t = this.t + this.id * 0.7, big = r.type === 'boss', k = clamp(r.t / 0.15), sp = Math.hypot(r.vx, r.vz), ax = (r.vx - this.wasVx) / dt, az = (r.vz - this.wasVz) / dt, c = Math.cos(r.yaw), sn = Math.sin(r.yaw); this.wasVx = damp(this.wasVx, r.vx, 20, dt); this.wasVz = damp(this.wasVz, r.vz, 20, dt);
    const fwd = r.vx * sn + r.vz * c, side = r.vx * c - r.vz * sn, accF = clamp((ax * sn + az * c) * 0.008, -0.2, 0.2), look = clamp(wrapAngle(Math.atan2(px - r.x, pz - r.z) - r.yaw), -0.9, 0.9), bob = Math.sin(t * 5.2) * 0.012; let warn = 0, o: Partial<Record<Chan, number>> = {};
    const tray = r.type === 'bouncer' && r.tray > 0, guard: Partial<Record<Chan, number>> = tray ? { aLx: -1.25, aLz: 0.05, fL: -0.5, aRx: -0.5, fR: -0.9 } : {};
    if (r.state === 'idle') { const w = Math.sin(t * 7) * 0.35; o = { hy: look, hz: 0.14 * Math.sin(t * 1.3), aRx: -0.2, aRz: 2.5 + w * 0.3, fR: -0.5 + w, lean: 0.05, ...(tray ? guard : {}) }; if (r.type !== 'greeter') { o.aRz = 0.3; o.aRx = -0.4; o.fR = -1.1; } }
    else if (r.state === 'arrive' || r.state === 'chase' || r.state === 'walk') { const sway = Math.sin(t * 6) * clamp(sp / 2) * 0.16; o = { lean: clamp(fwd * 0.07, -0.2, 0.25) + accF, roll: clamp(-side * 0.07, -0.18, 0.18), hy: look, hx: -0.06, hz: Math.sin(t * 2.1) * 0.06, aLx: -0.5 + sway, aRx: -0.55 - sway, aLz: 0.34, aRz: 0.34, fL: -0.75, fR: -0.8, ...guard }; if (r.type === 'usher') { o.aRx = -0.9; o.fR = -0.7; } if (big) { o.aLx = -0.95; o.fL = -0.9; o.aLz = 0.1; } }
    else if (r.state === 'windup') { const q = smooth(clamp(r.t / 0.25)); warn = 0.35 + 0.65 * Math.abs(Math.sin(r.t * 15));
      if (r.move === 'hug') o = { lean: -0.34 * q, squash: 0.84, aLx: -0.5, aRx: -0.5, aLz: 1.65, aRz: 1.65, fL: -0.25, fR: -0.25, hx: -0.28, hz: Math.sin(r.t * 22) * 0.05 };
      else if (r.move === 'stamp') o = { lean: -0.24 * q, aRx: -2.95, aRz: 0.15, fR: -0.35, aLx: -1.1, aLz: 0.3, fL: -0.2, hx: 0.08, squash: 1.06, hy: look };
      else if (r.move === 'shove') o = { lean: -0.34 * q, squash: 0.86, aLx: -0.9, aLz: 0.05, fL: -1.5, aRx: 0.5, fR: -1.4, hx: -0.1, roll: Math.sin(r.t * 30) * 0.03 };
      else if (r.move === 'charge') o = { lean: -0.42 * q, squash: 0.84, aLx: 0.3, aRx: 0.5, aLz: 0.9, aRz: 0.9, fL: -1.4, fR: -1.4, hx: 0.3, roll: Math.sin(r.t * 36) * 0.04 }; else if (r.move === 'fan') o = { lean: -0.2 * q, aLx: -2.7, aRx: -2.7, aLz: 0.5, aRz: 0.5, squash: 1.08, hx: -0.2 }; else o = { squash: 0.58, lean: 0.1, aLx: 0.6, aRx: 0.6, aLz: 0.8, aRz: 0.8, hx: -0.3 }; }
    else if (r.state === 'attack') { warn = 0.5; if (r.move === 'hug') o = { lean: 0.55, squash: 1.14, aLx: -1.5, aRx: -1.5, aLz: 0.02, aRz: 0.02, fL: -0.55, fR: -0.55, hx: -0.4 }; else if (r.move === 'shove') o = { lean: 0.5, squash: 1.08, aLx: -1.5, aLz: 0, fL: -0.05, aRx: 0.9, hx: -0.3 }; else if (r.move === 'charge') o = { lean: 0.62, squash: 1.08, aLx: 1.1, aRx: 1.1, aLz: 0.5, aRz: 0.5, fL: -0.3, fR: -0.3, hx: -0.5 }; else if (r.move === 'fan') o = { lean: 0.3, aLx: -1.35, aRx: -1.35, aLz: 0.3, aRz: 0.3, fL: -0.1, fR: -0.1 }; else { const up = r.y > 0.3; o = { squash: up ? 1.2 : 0.9, aLx: -2.9, aRx: -2.9, aLz: 0.5, aRz: 0.5, hx: 0.4, lean: 0.12 }; warn = 0.9; } }
    else if (r.state === 'recover') { const after = r.move === 'stamp' && r.t < 0.22; o = after ? { lean: 0.34, aRx: -1.05, fR: -0.05, aRz: 0.05, hx: -0.15 } : { lean: 0.42 + Math.sin(r.t * 9) * 0.05, hx: 0.4, aLx: -0.35, aRx: -0.5, aLz: 0.08, aRz: -0.2, fL: -1.1, fR: -1.3, squash: 0.95 }; } // a small bow, by way of apology
    else if (r.state === 'dizzy') { this.shock = 0.2; o = { roll: Math.sin(r.t * 6) * 0.22, lean: 0.1 + Math.cos(r.t * 6) * 0.14, hz: Math.sin(r.t * 6 + 1) * 0.5, hx: Math.cos(r.t * 6 + 1) * 0.3, aLx: -0.1, aRx: -0.1, aLz: 0.2, aRz: 0.2, fL: -0.1, fR: -0.1, squash: 0.93 }; }
    else if (r.state === 'intro') { const bow = smooth(clamp((r.t - 1.5) / 0.35)) * (1 - smooth(clamp((r.t - 2.5) / 0.3))); o = { lean: bow * 0.62, hx: bow * 0.3, aRx: -0.5 - bow * 0.8, fR: -1.2, aLz: 0.3 + bow * 1.3, aLx: -0.3, hy: bow ? 0 : look }; }
    else if (r.state === 'beaten') { const q = smooth(clamp(r.t / 0.4)); this.shock = 0.1; o = { lean: 0.3 * q, squash: 0.74 + Math.sin(r.t * 5) * 0.03, hx: 0.25 + Math.sin(r.t * 2.4) * 0.1, hz: Math.sin(r.t * 3.1) * 0.22, roll: Math.sin(r.t * 2.2) * 0.1, aLx: -1.1, aRx: -1.1, aLz: -0.3, aRz: -0.3, fL: -1.1, fR: -1.1 }; }
    if (this.talk > 0) { this.talk -= dt; o.hz = (o.hz ?? 0) + Math.sin(t * 19) * 0.07; o.hx = (o.hx ?? 0) + Math.sin(t * 13) * 0.05; }
    void k; this.aim(o); for (const ch of Object.values(this.s)) ch.step(dt);
    const B = this.bones, S = this.s, q = clamp(S.squash.x, 0.4, 1.5), wide = 1 / Math.sqrt(q); this.spin += (fwd / Math.max(0.1, SIZES[r.type].base)) * dt + (r.state === 'windup' && r.move === 'charge' ? 26 * dt : 0);
    this.group.position.set(r.x, r.y, r.z); this.group.rotation.y = r.yaw; B.root.scale.set(wide, q, wide); B.root.position.y = bob; B.wheel.rotation.x = this.spin; B.base.rotation.set(S.lean.x * 0.25, 0, S.roll.x * 0.25);
    B.body.rotation.set(S.lean.x, S.twist.x, S.roll.x); B.head.rotation.set(S.hx.x - S.lean.x * 0.5, S.hy.x, S.hz.x); B.armL.rotation.set(S.aLx.x, 0, S.aLz.x); B.armR.rotation.set(S.aRx.x, 0, -S.aRz.x); B.foreL.rotation.x = Math.min(0.1, S.fL.x); B.foreR.rotation.x = Math.min(0.1, S.fR.x); B.antenna.rotation.set(-S.hx.x * 0.8 - S.lean.v * 0.03, 0, -S.hz.x - S.roll.v * 0.03); B.hat.rotation.z = S.hz.v * -0.02;
    this.shock = Math.max(0, this.shock - dt); const sh = this.shock > 0 ? 1 : 0; B.eyes.scale.setScalar(sh ? 0.001 : 1); B.shock.scale.setScalar(sh ? 1 : 0.001); const blink = (t * 0.31) % 1 > 0.965 ? 0.12 : 1; B.eyes.scale.y *= blink;
    if (r.type === 'bouncer') { const on = r.tray > 0; B.tray.scale.setScalar(on ? 1 : 0.001); } if (big) { B.tray.scale.setScalar(Math.max(0.001, this.armour[0])); B.plateL.scale.setScalar(Math.max(0.001, this.armour[1])); B.plateR.scale.setScalar(Math.max(0.001, this.armour[2])); if (r.state === 'beaten') B.hat.position.y = this.rest.hat[1]; }
    this.flash = Math.max(0, this.flash - dt * 9); const E = this.mat.emissive; E.copy(big ? RED : AMBER).multiplyScalar(warn * 0.34); if (this.flash > 0) E.lerp(WHITE, this.flash * 0.85); this.mat.color.copy(this.tint);
  }
  /** Squash in progress. `k` 0 is the instant of contact, 1 is flat. `tip` lays it backwards first. */
  crush(k: number, tip: number, axis: number): void { const B = this.bones, q = 1 - 0.3 * clamp(k * 20) - clamp(k) * 0.62; this.shock = 1; B.eyes.scale.setScalar(0.001); B.shock.scale.setScalar(1.35); B.root.scale.set(1.16 + k * 0.5, Math.max(0.08, q), 1.16 + k * 0.5); B.body.rotation.set(tip * Math.cos(axis), 0, -tip * Math.sin(axis)); B.head.rotation.set(-0.3, 0, 0.18); B.armL.rotation.set(-1.0, 0, 2.3); B.armR.rotation.set(-1.0, 0, -2.3); B.foreL.rotation.x = B.foreR.rotation.x = -0.4; this.mat.emissive.copy(WHITE).multiplyScalar(0.26 * (1 - k)); }
}

interface Flat { type: RobotType; x: number; z: number; yaw: number; s: Spring; n: number; /** Head in flight. */ hx: number; hy: number; hz: number; vx: number; vy: number; vz: number; q: THREE.Quaternion; w: THREE.Vector3; rest: boolean; restQ: THREE.Quaternion; spring: number }
/** All the robots: who is standing, who is being flattened, and the lids they leave behind. */
export class Robots {
  readonly group = new THREE.Group(); private pool: RobotView[] = []; private live = new Map<number, RobotView>(); private flats: Flat[] = []; private readonly lids = new Map<RobotType, { pan: THREE.InstancedMesh; head: THREE.InstancedMesh }>(); private crushing: Array<{ v: RobotView; r: Robot; t: number; dur: number; tip: number; dx: number; dz: number; done: (x: number, z: number) => void }> = [];
  private readonly M = new THREE.Matrix4(); private readonly V = new THREE.Vector3(); private readonly S = new THREE.Vector3(); private readonly Q = new THREE.Quaternion(); private readonly E = new THREE.Euler(); private tintT = 0;
  constructor(private readonly light: (x: number, y: number, z: number, out: THREE.Color) => THREE.Color) {
    for (const t of TYPES) { for (let i = 0; i < POOL[t]; i++) { const v = new RobotView(t); v.group.visible = false; this.pool.push(v); this.group.add(v.group); } const m = model(t), n = t === 'boss' ? 1 : LEFT, mk = (g: THREE.BufferGeometry, cast: boolean) => { const q = new THREE.InstancedMesh(g, toyMaterial(), n); q.count = 0; q.frustumCulled = false; q.castShadow = cast; q.receiveShadow = true; this.group.add(q); return q; }; this.lids.set(t, { pan: mk(m.pancake, false), head: mk(m.head, false) }); }
  }
  view(id: number): RobotView | undefined { return this.live.get(id); }
  /** Forget everyone, when a room is left behind. */
  clear(): void { for (const v of this.pool) { v.group.visible = false; v.id = -1; } this.live.clear(); this.flats = []; this.crushing = []; for (const l of this.lids.values()) l.pan.count = l.head.count = 0; }
  private take(r: Robot): RobotView | undefined { const v = this.pool.find((q) => q.type === r.type && q.id < 0); if (!v) return undefined; v.reset(r.id); this.live.set(r.id, v); return v; }
  /** Begin the squash. `done` fires on the frame it goes flat. */
  flatten(r: Robot, dx: number, dz: number, soft: boolean, done: (x: number, z: number) => void): void { const v = this.live.get(r.id); if (!v) { this.lid(r, dx, dz); done(r.x, r.z); return; } this.live.delete(r.id); this.crushing.push({ v, r, t: 0, dur: soft ? 0.2 : 0.055, tip: soft ? 1.15 : 0.12, dx, dz, done }); v.crush(0, 0, 0); }
  private lid(r: Robot, dx: number, dz: number): void {
    const s = new Spring(1.42, 1, 190, 9), n = this.flats.length, big = r.type === 'boss', k = Math.sin(n * 12.9) * 0.5 + 0.5; s.v = -4; this.flats.push({ type: r.type, x: r.x, z: r.z, yaw: r.yaw + (k - 0.5) * 0.6, s, n, hx: r.x, hy: headAt(r.type) * 0.55, hz: r.z, vx: dx * (1.5 + k) + (k - 0.5) * 1.6, vy: big ? 9 : 5.4 + k * 1.2, vz: dz * (1.5 + k) + (0.5 - k) * 1.4, q: new THREE.Quaternion().setFromAxisAngle(UP, r.yaw), w: new THREE.Vector3(dz * 9 + 3, (k - 0.5) * 8, -dx * 9), rest: false, restQ: new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.05 + k * 0.3, r.yaw + k * 2 - 1, (k - 0.5) * 0.8, 'YXZ')), spring: 0 });
    if (this.flats.filter((f) => f.type === r.type).length > (big ? 1 : LEFT)) this.flats.splice(this.flats.findIndex((f) => f.type === r.type), 1);
  }
  update(list: readonly Robot[], dt: number, px: number, pz: number): void {
    this.tintT -= dt; const fresh = this.tintT <= 0; if (fresh) this.tintT = 0.15;
    for (const r of list) { if (r.state === 'flat') continue; const v = this.live.get(r.id) ?? this.take(r); if (!v) continue; if (fresh || v.tint.r === 1) this.light(r.x, 1, r.z, v.tint); v.update(r, dt, px, pz); }
    for (const c of [...this.crushing]) { c.t += dt; const k = clamp(c.t / c.dur), a = Math.atan2(c.dx, c.dz) - c.r.yaw; const tipK = c.tip > 0.5 ? smooth(clamp(k / 0.7)) : k; c.v.crush(c.tip > 0.5 ? clamp((k - 0.7) / 0.3) : k, c.tip * tipK, a); if (c.tip > 0.5) { c.v.group.position.x += c.dx * 2.2 * dt; c.v.group.position.z += c.dz * 2.2 * dt; } if (k >= 1) { c.r.x = c.v.group.position.x; c.r.z = c.v.group.position.z; c.v.group.visible = false; c.v.id = -1; this.crushing.splice(this.crushing.indexOf(c), 1); this.lid(c.r, c.dx, c.dz); c.done(c.r.x, c.r.z); } }
    for (const l of this.lids.values()) l.pan.count = l.head.count = 0;
    for (const f of this.flats) {
      const L = this.lids.get(f.type)!, s = f.s.step(dt), G = SIZES[f.type], floor = G.headW * 0.36; L.pan.setMatrixAt(L.pan.count++, this.M.compose(this.V.set(f.x, 0.012 + (f.n % 9) * 0.006, f.z), this.Q.setFromAxisAngle(UP, f.yaw), this.S.set(s, 1 / Math.max(0.4, s * s * s), s)));
      if (!f.rest) { f.vy -= 15 * dt; f.hx += f.vx * dt; f.hy += f.vy * dt; f.hz += f.vz * dt; this.E.set(f.w.x * dt, f.w.y * dt, f.w.z * dt); f.q.premultiply(this.Q.setFromEuler(this.E)); if (f.hy < floor) { f.hy = floor; if (f.vy < -1.2) { f.vy *= -0.42; f.vx *= 0.55; f.vz *= 0.55; f.w.multiplyScalar(0.5); } else { f.vy = 0; f.vx *= 0.86; f.vz *= 0.86; f.q.slerp(f.restQ, 0.16); if (f.q.angleTo(f.restQ) < 0.02) f.rest = true; } } }
      L.head.setMatrixAt(L.head.count++, this.M.compose(this.V.set(f.hx, f.hy, f.hz), f.q, this.S.setScalar(1)));
    }
    for (const l of this.lids.values()) { l.pan.instanceMatrix.needsUpdate = l.head.instanceMatrix.needsUpdate = true; }
  }
  /** One of everything on show, for compiling. */
  warm(on: boolean): void { for (const t of TYPES) { const v = this.pool.find((q) => q.type === t)!; v.group.visible = on; const l = this.lids.get(t)!; if (on) { for (const m of [l.pan, l.head]) { m.count = 1; m.setMatrixAt(0, this.M.identity()); } } else l.pan.count = l.head.count = 0; } }
}
export type { RobotView };
