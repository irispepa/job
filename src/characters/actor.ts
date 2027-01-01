import * as THREE from 'three';
import type { CrewId } from '../core/types';
import type { Worn } from '../core/save';
import { Spring, clamp, damp, smooth } from '../core/math';
import { toyMaterial } from '../kit/materials';
import { assemble, BONES, createRig, type BoneName, type Rig } from './rig';
import { CLIPS, MANNERS, toEuler, type Clip, type ClipName, type Face } from './clips';
import { CREW } from './crew';
import { hatById } from './hats';
import { Kit } from './parts';

const N = BONES.length, BODY = BONES.filter((b) => !/^(brow|eye|lid|mouth|hat|prop|root)/.test(b));
type Track = { keys: number[]; vals: Array<[number, number, number]>; snap: boolean[]; hold: boolean[] };
interface Compiled { clip: Clip; rot: Map<number, Track>; move: Track; squash: Track; face: Record<keyof Face, Track>; }
const FACE_KEYS: Array<keyof Face> = ['mouth', 'smile', 'brow', 'worry', 'lid', 'lookX', 'lookY'];

function compile(clip: Clip): Compiled {
  const rot = new Map<number, Track>(), empty = (): Track => ({ keys: [], vals: [], snap: [], hold: [] });
  const push = (t: Track, at: number, v: [number, number, number], e?: string) => { t.keys.push(at / clip.dur); t.vals.push(v); t.snap.push(e === 'snap'); t.hold.push(e === 'hold'); };
  const move = empty(), squash = empty(), face = Object.fromEntries(FACE_KEYS.map((f) => [f, empty()])) as Record<keyof Face, Track>;
  for (const key of clip.keys) {
    for (const [name, v] of Object.entries(key.pose)) if (Array.isArray(v) && name !== 'move') { const i = BONES.indexOf(name as BoneName); let t = rot.get(i); if (!t) rot.set(i, (t = empty())); push(t, key.t, toEuler(name as BoneName, v), key.ease); }
    if (key.pose.move) push(move, key.t, key.pose.move, key.ease); push(squash, key.t, [key.pose.squash ?? 1, 0, 0], key.ease);
    for (const f of FACE_KEYS) if (key.face?.[f] !== undefined) push(face[f], key.t, [key.face[f]!, 0, 0], key.ease);
  }
  return { clip, rot, move, squash, face };
}
const compiled = new Map<ClipName, Compiled>();
const get = (n: ClipName): Compiled => { let c = compiled.get(n); if (!c) compiled.set(n, (c = compile(CLIPS[n]))); return c; };
const S: [number, number, number] = [0, 0, 0];
function sample(t: Track, x: number, loop: boolean, rest = 0): [number, number, number] {
  const n = t.keys.length; if (!n) { S[0] = rest; S[1] = S[2] = 0; return S; } if (n === 1) return t.vals[0];
  let i = 0; while (i < n && t.keys[i] <= x) i++;
  let a = i - 1, b = i, ka: number, kb: number;
  if (a < 0) { if (!loop) return t.vals[0]; a = n - 1; ka = t.keys[a] - 1; } else ka = t.keys[a];
  if (b >= n) { if (!loop) return t.vals[n - 1]; b = 0; kb = t.keys[0] + 1; } else kb = t.keys[b];
  if (t.hold[b]) return t.vals[a];
  const k = clamp((x - ka) / Math.max(1e-5, kb - ka)), e = t.snap[b] ? k * k * k : smooth(k), A = t.vals[a], B = t.vals[b];
  S[0] = A[0] + (B[0] - A[0]) * e; S[1] = A[1] + (B[1] - A[1]) * e; S[2] = A[2] + (B[2] - A[2]) * e; return S;
}

/** Stiffness per bone: hips drive, head and hands trail. This is where the toy wobble comes from. */
const STIFF: Partial<Record<BoneName, number>> = { hips: 520, spine: 420, chest: 380, neck: 260, head: 210, armL: 330, armR: 330, foreL: 260, foreR: 260, handL: 170, handR: 170, legL: 620, legR: 620, shinL: 620, shinR: 620, footL: 500, footR: 500 };

export type Mood = 'happy' | 'angry' | 'sad' | 'shock' | 'smug' | 'bored' | 'neutral';
const MOODS: Record<Mood, Face> = {
  neutral: {}, happy: { smile: 1, brow: 0.3, mouth: 0.28 }, angry: { smile: -0.7, brow: -1, lid: 0.2, mouth: 0.3 }, sad: { smile: -1, worry: 1, lid: 0.35 }, shock: { mouth: 0.9, brow: 1, lid: -0.3, smile: 0 }, smug: { smile: 0.8, lid: 0.5, brow: 0.3 }, bored: { lid: 0.6, smile: -0.3 },
};

/** A living crew member. Create, add `root` to a scene, call `update` each step. */
export class Actor {
  readonly root = new THREE.Group(); readonly rig: Rig; readonly def;
  readonly head: THREE.SkinnedMesh; private body: THREE.SkinnedMesh; private hat: THREE.Mesh | null = null;
  worn: Worn = { outfit: '', hat: null };
  private main: { c: Compiled; t: number; speed: number; then: ClipName | null; onEnd?: () => void };
  private over: { c: Compiled; t: number; w: number; arms: boolean } | null = null;
  private readonly pos = new Float32Array(N * 3); private readonly vel = new Float32Array(N * 3); private readonly goal = new Float32Array(N * 3);
  private readonly move = new THREE.Vector3(); private readonly moveV = new THREE.Vector3(); private squash = new Spring(1, 1, 300, 15);
  private face: Required<Face> = { mouth: 0, smile: 0.3, brow: 0, worry: 0, lid: 0, lookX: 0, lookY: 0 }; private blink = 2; private blinkT = 0;
  mood: Mood = 'neutral'; /** Mouth level from the voice, 0 to 1. */ talk = 0;
  private look: THREE.Vector3 | null = null; private first = true; private seed: number;
  private readonly tmp = new THREE.Vector3();

  constructor(readonly id: CrewId, worn: Worn = { outfit: 'default', hat: null }) {
    this.def = CREW[id]; this.rig = createRig(this.def.build); this.seed = id.length * 1.7 + id.charCodeAt(0);
    const mk = (pieces: Kit): THREE.SkinnedMesh => this.mesh(assemble(this.rig, pieces.pieces));
    const hk = new Kit(); this.def.head(hk, this.def.build); this.head = mk(hk); this.head.name = 'head';
    this.body = new THREE.SkinnedMesh(); this.root.add(this.rig.bones.root, this.head);
    this.mood = MANNERS[id].mood; this.main = { c: get(MANNERS[id].idle), t: (this.seed * 0.37) % 2, speed: 1, then: null };
    this.wear(worn); this.update(1 / 60);
  }
  private mesh(g: THREE.BufferGeometry): THREE.SkinnedMesh { const m = new THREE.SkinnedMesh(g, toyMaterial()); m.bind(this.rig.skeleton, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }

  /** Replace the whole body and hat. Nothing is ever layered over anything. */
  wear(w: Worn): void {
    const fit = this.def.outfits.find((o) => o.id === w.outfit) ?? this.def.outfits[0];
    if (fit.id !== this.worn.outfit) { const k = new Kit(); fit.build(k, this.def.build); this.root.remove(this.body); this.body.geometry?.dispose(); this.body = this.mesh(assemble(this.rig, k.pieces)); this.body.name = 'body'; this.root.add(this.body); }
    if (w.hat !== this.worn.hat || !this.hat) {
      if (this.hat) { this.hat.removeFromParent(); this.hat.geometry.dispose(); this.hat = null; }
      const h = hatById(w.hat), f = this.def.build.face;
      if (h) { this.hat = new THREE.Mesh(h.make(), toyMaterial()); this.hat.castShadow = true; this.hat.scale.setScalar(f.hatScale);
        if (h.on === 'face') { this.rig.bones.head.add(this.hat); this.hat.position.set(0, f.eyeY, f.eyeZ + f.eyeR * 0.95); this.hat.scale.setScalar((f.eyeX / 0.1) * 1.08); } else { this.rig.bones.hat.add(this.hat); this.hat.rotation.x = f.hatTilt ?? -0.05; } }
    }
    this.worn = { outfit: fit.id, hat: w.hat };
  }
  /** Put something in a hand. Returns the bone to add meshes to. */
  hold(side: 'L' | 'R'): THREE.Bone { return this.rig.bones[side === 'L' ? 'propL' : 'propR']; }

  play(clip: ClipName, o: { speed?: number; then?: ClipName; onEnd?: () => void; restart?: boolean } = {}): void {
    const c = get(clip); if (this.main.c === c && !o.restart && c.clip.loop) { this.main.speed = o.speed ?? 1; return; }
    this.main = { c, t: 0, speed: o.speed ?? 1, then: c.clip.loop ? null : o.then ?? MANNERS[this.id].idle, onEnd: o.onEnd };
  }
  get clip(): Clip { return this.main.c.clip; }
  /** Layer a clip over the upper body while the legs carry on. Pass null to stop. */
  overlay(clip: ClipName | null): void { this.over = clip ? { c: get(clip), t: 0, w: this.over?.w ?? 0, arms: true } : null; }
  lookAt(world: THREE.Vector3 | null): void { this.look = world; }
  /** Comic jolt. Negative squashes, positive stretches. */
  boing(v = -5): void { this.squash.kick(v); }

  update(dt: number): void {
    const m = this.main, clip = m.c.clip; m.t += dt * m.speed;
    if (!clip.loop && m.t >= clip.dur) { const end = m.onEnd; this.main = { c: get(m.then ?? 'idle'), t: 0, speed: 1, then: null }; end?.(); }
    const cur = this.main, C = cur.c, x = C.clip.loop ? (cur.t / C.clip.dur) % 1 : clamp(cur.t / C.clip.dur), lp = C.clip.loop;
    this.goal.fill(0); for (const [i, t] of C.rot) { const v = sample(t, x, lp); this.goal[i * 3] = v[0]; this.goal[i * 3 + 1] = v[1]; this.goal[i * 3 + 2] = v[2]; }
    const o = this.over; if (o) { o.t += dt; o.w = Math.min(1, o.w + dt * 6); const ox = (o.t / o.c.clip.dur) % 1; for (const [i, t] of o.c.rot) { if (/^(leg|shin|foot|hips)/.test(BONES[i])) continue; const v = sample(t, ox, true); for (let a = 0; a < 3; a++) this.goal[i * 3 + a] += (v[a] - this.goal[i * 3 + a]) * o.w; } }
    const head = BONES.indexOf('head');
    if (this.look) { this.rig.bones.chest.getWorldQuaternion(Q).invert(); this.rig.bones.head.getWorldPosition(this.tmp).sub(this.look).negate().applyQuaternion(Q); const yaw = clamp(Math.atan2(this.tmp.x, this.tmp.z), -1.1, 1.1), pitch = clamp(-Math.atan2(this.tmp.y, Math.hypot(this.tmp.x, this.tmp.z)), -0.6, 0.6); this.goal[head * 3 + 1] = yaw * 0.8 + this.goal[head * 3 + 1] * 0.25; this.goal[head * 3] = pitch * 0.8 + this.goal[head * 3] * 0.4; }
    // spring every joint toward its pose: overlap and settle come free
    const tension = C.clip.tension ?? 1, sub = 2, h = dt / sub;
    for (const name of BODY) {
      const i = BONES.indexOf(name) * 3, k = (STIFF[name] ?? 300) * tension, d = Math.sqrt(k) * 1.15, b = this.rig.bones[name];
      for (let a = 0; a < 3; a++) { const j = i + a; if (this.first) { this.pos[j] = this.goal[j]; this.vel[j] = 0; } else for (let s = 0; s < sub; s++) { this.vel[j] += ((this.goal[j] - this.pos[j]) * k - this.vel[j] * d) * h; this.pos[j] += this.vel[j] * h; } }
      b.rotation.set(this.pos[i], this.pos[i + 1], this.pos[i + 2]);
    }
    const mv = sample(C.move, x, lp), k = 420 * tension, d = Math.sqrt(k) * 1.3;
    if (this.first) this.move.set(mv[0], mv[1], mv[2]); else for (let s = 0; s < sub; s++) { this.tmp.set(mv[0], mv[1], mv[2]).sub(this.move).multiplyScalar(k).addScaledVector(this.moveV, -d); this.moveV.addScaledVector(this.tmp, h); this.move.addScaledVector(this.moveV, h); }
    const r = this.rig.rest.hips, sitting = C.clip === CLIPS.sit || C.clip === CLIPS.drive; this.rig.bones.hips.position.set(r[0] + this.move.x, r[1] + this.move.y, r[2] + this.move.z);
    if (!sitting) this.plantFeet();
    this.squash.target = sample(C.squash, x, lp, 1)[0]; const sq = clamp(this.squash.step(dt), 0.55, 1.5), w = 1 / Math.sqrt(sq); this.rig.bones.root.scale.set(w, sq, w);
    this.updateFace(dt, C, x, lp); this.first = false;
  }
  /** Keep the lowest foot on the floor whatever the legs are doing, unless the clip has jumped. */
  private plantFeet(): void {
    const b = this.def.build; let low = Infinity;
    for (const s of ['L', 'R'] as const) { const leg = this.rig.bones[`leg${s}`].rotation, shin = this.rig.bones[`shin${s}`].rotation, hip = this.rig.bones.hips.rotation, a = leg.x + hip.x; low = Math.min(low, -(Math.cos(a) * Math.cos(leg.z) * b.thigh + Math.cos(a + shin.x) * b.shin + b.ankle)); }
    const jump = Math.max(0, this.move.y); this.rig.bones.hips.position.y = -low + jump + Math.min(0, this.move.y) * 0.15;
  }
  private updateFace(dt: number, C: Compiled, x: number, lp: boolean): void {
    const mood = MOODS[this.mood], f = this.face, B = this.rig.bones;
    for (const key of FACE_KEYS) { const t = C.face[key], rest = mood[key] ?? (key === 'smile' ? 0.3 : 0), goal = t.keys.length ? sample(t, x, lp)[0] : rest; f[key] = damp(f[key], goal, key === 'mouth' ? 26 : 16, dt); }
    this.blink -= dt; if (this.blink < 0) { this.blinkT = 0.14; this.seed = (this.seed * 1.37) % 97; this.blink = 1.4 + (this.seed % 3.1); } this.blinkT = Math.max(0, this.blinkT - dt);
    const shut = clamp(Math.max(f.lid, this.blinkT > 0 ? Math.sin((this.blinkT / 0.14) * Math.PI) * 1.1 : 0), -0.4, 1);
    for (const s of ['L', 'R'] as const) {
      const n = s === 'L' ? 1 : -1, br = B[`brow${s}`], rest = this.rig.rest[`brow${s}`], er = this.def.build.face.eyeR;
      B[`lid${s}`].rotation.x = -0.95 + shut * 1.75; B[`eye${s}`].rotation.set(-f.lookY * 0.5, f.lookX * 0.5, 0);
      br.position.set(rest[0], rest[1] + (f.brow * 0.45 - Math.max(0, shut) * 0.25) * er + this.talk * 0.15 * er, rest[2]);
      br.rotation.z = n * ((f.brow < 0 ? -f.brow * 0.5 : -0.1) - f.worry * 0.5);
    }
    const open = Math.max(f.mouth, this.talk * 1.05), M = B.mouth, sad = f.smile < -0.05; M.rotation.z = sad && open < 0.3 ? Math.PI : 0;
    M.scale.set(0.72 + 0.34 * Math.abs(f.smile) + (1 - Math.abs(f.smile)) * 0.1 - open * 0.08, 0.2 + open * 0.95 + Math.abs(f.smile) * 0.14, 1);
    this.talk = damp(this.talk, 0, 22, dt);
  }
  dispose(): void { this.root.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); /* body, head, hat and anything in their hands */ this.rig.skeleton.dispose(); this.root.removeFromParent(); }
}
const Q = new THREE.Quaternion();
