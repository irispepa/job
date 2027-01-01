import * as THREE from 'three';
import type { CrewId, GameContext } from '../core/types';
import { Actor, type Mood } from '../characters/actor';
import { ORDER } from '../core/combination';
import { damp, dampAngle, clamp } from '../core/math';
import { FIN, ball, drum, join, part, pill, rbox, tube } from '../kit/geo';
import { assemble, type Piece } from '../characters/rig';
import { P } from '../kit/palette';
import { toyMaterial, contactMaterial } from '../kit/materials';
import { clip, type Move } from './poses';
import type { Mouth } from './bubbles';

interface Walk { x: number; z: number; y: number; yaw: number; t: number; dur: number; x0: number; z0: number; y0: number; face: number; then: Move | null }
/** All five of them, where they stand, and what the wind does to their hats. */
export class Cast {
  readonly actors = new Map<CrewId, Actor>(); readonly mouths = new Map<CrewId, Mouth>(); private readonly walks = new Map<CrewId, Walk>(); private readonly hats = new Map<CrewId, { y: number; v: number; spin: number; rest: THREE.Vector3 }>(); readonly phone: THREE.Mesh; private readonly scope: THREE.Mesh; private readonly blobs: THREE.Mesh; private readonly yaw = new Map<CrewId, number>();
  /** 0 calm, 1 a gale out of the safe. */ wind = 0; private t = 0;
  constructor(private readonly ctx: GameContext, readonly group: THREE.Group) {
    for (const id of ORDER) {
      const a = new Actor(id, ctx.save.data.worn[id]), f = a.def.build.face; this.actors.set(id, a); this.yaw.set(id, 0); group.add(a.root); a.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.receiveShadow = true; o.castShadow = false; } }); this.stand(a); this.hats.set(id, { y: 0, v: 0, spin: 0, rest: a.rig.bones.hat.position.clone() });
      const hat = a.worn.hat ? 0.22 : 0; this.mouths.set(id, { voice: id, up: f.hatY - f.eyeY + 0.06 + hat, wide: 0.3, head: (out) => { a.rig.bones.head.getWorldPosition(out).y += f.eyeY; return out; } });
    }
    const toy = toyMaterial(); this.phone = new THREE.Mesh(join([part(rbox(0.1, 0.18, 0.02, 0.015), P.glaze, FIN.gloss), part(rbox(0.085, 0.15, 0.022, 0.008), P.mint, FIN.glow, { at: [0, 0, 0.002] })]), toy); this.phone.rotation.set(-0.6, Math.PI, 0); this.phone.position.set(-0.08, 0, 0.08); this.get('lookout').hold('L').add(this.phone);
    this.scope = new THREE.Mesh(join([part(drum(0.05, 0.03, 0.01, 18), P.steel, FIN.steel, { at: [0, -0.02, 0.12], rot: [Math.PI / 2, 0, 0] }), part(tube([[0, -0.01, 0.1], [0, 0.03, 0.02], [0.02, 0.14, -0.05], [0.02, 0.26, 0.0]], 0.012, 16, 6), P.ink, FIN.rubber)]), toy); this.scope.visible = false; this.get('safecracker').hold('L').add(this.scope);
    this.blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), contactMaterial(), 5); this.blobs.frustumCulled = false; this.blobs.renderOrder = 1; group.add(this.blobs);
  }
  /** A plain wooden double that throws the shadow. Nobody can tell, and it is a fiftieth of the price. */
  private stand(a: Actor): void {
    const b = a.def.build, f = b.face, g = a.def.girth, at: Piece[] = [], put = (bone: Piece['bone'], geo: THREE.BufferGeometry, x: number, y: number, sx: number, sy: number, sz: number): void => { at.push({ bone, geo: part(geo, '#000000', FIN.matte, { at: [x, y, 0], scale: [sx, sy, sz] }) }); };
    put('head', ball(1, 10), 0, f.hatY * 0.48, 0.19, f.hatY * 0.5, 0.18); put('chest', ball(1, 10), 0, b.chest * 0.36, g * 0.76, b.chest * 0.66, g * 0.6); put('hips', ball(1, 10), 0, 0, g * 0.72, b.chest * 0.5, g * 0.58); for (const s of ['L', 'R'] as const) { put(`arm${s}`, pill(0.06, b.upper, 6), 0, -b.upper / 2, 1, 1, 1); put(`fore${s}`, pill(0.07, b.fore, 6), 0, -b.fore / 2, 1, 1, 1); put(`leg${s}`, pill(0.07, b.thigh, 6), 0, -b.thigh / 2, 1, 1, 1); put(`shin${s}`, pill(0.07, b.shin, 6), 0, -b.shin / 2, 1, 1, 1); }
    const m = new THREE.SkinnedMesh(assemble(a.rig, at), GHOST); m.bind(a.rig.skeleton, new THREE.Matrix4()); m.castShadow = true; m.frustumCulled = false; m.name = 'stand-in'; a.root.add(m);
  }
  get(id: CrewId): Actor { return this.actors.get(id)!; }
  mouth(id: CrewId): Mouth { return this.mouths.get(id)!; }
  put(id: CrewId, x: number, z: number, yaw: number, y = 0): void { this.walks.delete(id); this.get(id).root.position.set(x, y, z); this.yaw.set(id, yaw); this.get(id).root.rotation.y = yaw; }
  /** Walk somewhere, looking where they are going, then turn to `yaw`. */
  go(id: CrewId, x: number, z: number, yaw: number, dur: number, move: Move = 'walk', then: Move | null = 'idle', y = 0): void { const p = this.get(id).root.position; this.walks.set(id, { x, z, y, yaw, t: 0, dur, x0: p.x, z0: p.z, y0: p.y, face: Math.atan2(x - p.x, z - p.z), then }); this.play(id, move); }
  play(id: CrewId, move: Move, o: { speed?: number; then?: Move; restart?: boolean } = {}): void { this.get(id).play(clip(move), { speed: o.speed, then: o.then && clip(o.then), restart: o.restart }); }
  turn(id: CrewId, yaw: number): void { this.yaw.set(id, yaw); }
  mood(m: Mood | null): void { for (const [id, a] of this.actors) a.mood = m ?? (id === 'lookout' ? 'bored' : 'happy'); }
  look(at: THREE.Vector3 | null, except: CrewId[] = []): void { for (const [id, a] of this.actors) a.lookAt(at && !except.includes(id) ? at.clone() : null); }
  /** Everybody jumps, in the same frame. */
  jolt(v: number): void { for (const a of this.actors.values()) a.boing(v); }
  stethoscope(on: boolean): void { this.scope.visible = on; }
  get moving(): boolean { return this.walks.size > 0; }
  shadows(on: boolean): void { for (const a of this.actors.values()) a.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = on && o.name === 'stand-in'; }); }
  update(dt: number): void {
    this.t += dt; const m = new THREE.Matrix4(); let i = 0;
    for (const [id, a] of this.actors) {
      const w = this.walks.get(id), p = a.root.position; if (w) { w.t += dt; const k = clamp(w.t / w.dur), e = k < 0.5 ? 2 * k * k : 1 - (1 - k) ** 2 * 2, hop = w.y !== w.y0 ? Math.sin(k * Math.PI) * 0.15 : 0; p.set(w.x0 + (w.x - w.x0) * e, w.y0 + (w.y - w.y0) * e + hop, w.z0 + (w.z - w.z0) * e); a.root.rotation.y = dampAngle(a.root.rotation.y, k < 0.75 ? w.face : w.yaw, 12, dt); if (k >= 1) { this.walks.delete(id); this.yaw.set(id, w.yaw); if (w.then) this.play(id, w.then); } } else a.root.rotation.y = dampAngle(a.root.rotation.y, this.yaw.get(id)!, 9, dt);
      const lv = this.ctx.audio.voice.level(id); if (lv > a.talk) a.talk = damp(a.talk, lv, 30, dt); a.update(dt);
      // hats lift, hang there wondering, and come home
      const h = this.hats.get(id)!, bone = a.rig.bones.hat, heavy = id.length * 0.13, pull = this.wind > 0.25 ? (0.34 + heavy * 0.12 + Math.sin(this.t * 9 + heavy * 9) * 0.05 - h.y) * 55 * this.wind : -12; h.v += pull * dt; h.v *= Math.exp(-(this.wind > 0.25 ? 4 : 0.4) * dt); h.y += h.v * dt; if (h.y < 0) { if (h.v < -0.9) { a.boing(h.v * 1.6); h.v *= -0.25; } else h.v = 0; h.y = 0; } h.spin = damp(h.spin, this.wind > 0.25 && h.y > 0.1 ? Math.sin(this.t * 7 + heavy * 20) * 0.5 : 0, 7, dt); bone.position.set(h.rest.x, h.rest.y + h.y, h.rest.z - h.y * 0.25); bone.rotation.set(-h.y * 0.7, h.spin, h.spin * 0.5);
      const g = a.def.girth; m.makeScale(g * 2.7, 1, g * 2.5); m.setPosition(p.x, 0.032 + i * 0.0005, p.z); (this.blobs as THREE.InstancedMesh).setMatrixAt(i++, m);
    } (this.blobs as THREE.InstancedMesh).instanceMatrix.needsUpdate = true;
  }
  /** Props and stand-ins leave with their owner, so the scene sweep never sees them. */
  dispose(): void { for (const a of this.actors.values()) { a.root.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); a.dispose(); } this.actors.clear(); }
}

const GHOST = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); GHOST.userData.shared = true;
