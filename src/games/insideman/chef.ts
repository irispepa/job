import * as THREE from 'three';
import { Actor } from '../../characters/actor';
import { toEuler, type ClipName } from '../../characters/clips';
import type { BoneName } from '../../characters/rig';
import type { Worn } from '../../core/save';
import { FIN, join, part, rbox } from '../../kit/geo';
import { toyMaterial } from '../../kit/materials';
import { P } from '../../kit/palette';
import { clamp, damp, dampAngle, lerp } from '../../core/math';
import { SPOTS, type Verb } from './layout';
import type { Sim } from './sim';
import { Dishes } from './dishes';

const WORK: Partial<Record<Verb, [ClipName, number]>> = { drop: ['point', 3.2], chop: ['rant', 2.7], layer: ['rant', 2.1], glaze: ['steer', 1.8], flambe: ['point', 1.5], wash: ['danceTwist', 2.4], douse: ['steer', 2.6], fuse: ['point', 3.4], taste: ['wave', 2.4] };
/** The Inside Man at work: always hurrying, never doubting. */
export class Chef {
  readonly actor: Actor; private z = 0; private yaw = 0; private gloat = 0; private busy = ''; free = false; private step = 0; onStep: () => void = () => {};
  private readonly cleaver: THREE.Mesh;
  constructor(worn: Worn) {
    this.actor = new Actor('insideman', worn); this.actor.root.scale.setScalar(0.94);
    this.cleaver = new THREE.Mesh(join([part(rbox(0.045, 0.16, 0.05, 0.018, 1), P.cocoa, FIN.vinyl, { at: [0, 0, 0.02] }), part(rbox(0.016, 0.2, 0.34, 0.006, 1), '#eef3fa', FIN.steel, { at: [0, -0.04, 0.26] }), part(rbox(0.02, 0.035, 0.34, 0.006, 1), P.steel, FIN.steel, { at: [0, 0.055, 0.26] })]), toyMaterial()); this.cleaver.castShadow = true; this.cleaver.rotation.set(0.5, 0, 0); this.cleaver.visible = false; this.actor.hold('R').add(this.cleaver);
  }
  /** A small bow to himself. */
  smug(big: boolean): void { this.gloat = big ? 1.5 : 0; if (big) { this.actor.mood = 'smug'; this.actor.play('flourish', { restart: true, speed: 1.15 }); } }
  private bend(bone: BoneName, v: number[], k: number): void { const e = toEuler(bone, v), b = this.actor.rig.bones[bone]; b.rotation.set(lerp(b.rotation.x, e[0], k), lerp(b.rotation.y, e[1], k), lerp(b.rotation.z, e[2], k)); }
  update(dt: number, sim: Sim): void {
    const a = this.actor, m = sim.man, j = m.job, moving = Math.abs(m.v) > 0.6, working = !!j && m.t >= 0, root = a.root; if (this.free) { a.update(dt); return; }
    const face = j ? SPOTS[j.spot].face : m.face; this.z = damp(this.z, j ? (face < 0 ? (j.verb === 'serve' ? -0.3 : -0.4) : 0.34) : 0.12, 14, dt); root.position.set(m.x, 0, this.z); this.gloat = Math.max(0, this.gloat - dt); if (moving) this.gloat = 0;
    let want = 0; if (moving) want = Math.sign(m.v) * 1.35 + (face < 0 && Math.abs(m.v) < 3 ? Math.sign(m.v) * 0.5 : 0); else if (working && this.gloat <= 0) { const p = SPOTS[j!.spot]; want = Math.atan2(j!.aim - m.x, p.z - this.z) * (face < 0 ? 0.86 : 0.8); }
    this.yaw = dampAngle(this.yaw, want, moving ? 20 : 17, dt); root.rotation.y = this.yaw; const serve = Dishes.serving(sim);
    if (moving) { a.play('run', { speed: clamp(Math.abs(m.v) / 4.2, 0.8, 1.7) }); this.busy = 'run'; this.step += dt * Math.abs(m.v); if (this.step > 0.85) { this.step = 0; this.onStep(); } } else if (working && serve < 0 && this.busy !== j!.verb) { const w = WORK[j!.verb]; if (w) { a.play(w[0], { speed: w[1], restart: true, then: 'idle' }); a.boing(-3); } this.busy = j!.verb; } else if (!j && this.busy && this.gloat <= 0) { a.play('lean'); this.busy = ''; } else if (serve >= 0 && this.busy !== 'serve') { a.play('idle'); this.busy = 'serve'; }
    a.update(dt);
    const pound = working && (j!.verb === 'chop' || j!.verb === 'layer'); this.cleaver.visible = working && j!.verb === 'chop';
    if (pound) { // up between beats, down on them
      const q = m.t / j!.dur, next = j!.beats.find((b) => b >= q) ?? 1, prev = [...j!.beats].reverse().find((b) => b < q) ?? 0, h = Math.sin(clamp((q - prev) / Math.max(0.01, next - prev)) * Math.PI) ** 0.8, both = j!.verb === 'layer'; this.bend('armR', [58 + h * 72, 6, 10], 1); this.bend('foreR', [34 + h * 44], 1); this.bend('armL', both ? [58 + h * 72, 6, 10] : [50, 4, 16], 1); this.bend('foreL', [both ? 34 + h * 44 : 36], 1); this.bend('chest', [20 - h * 20, 0, 0], 1); this.bend('head', [16 - h * 10, 0, 0], 1); a.rig.bones.root.scale.set(1.03 - h * 0.05, 0.94 + h * 0.08, 1.03 - h * 0.05);
    }
    if (serve >= 0 && serve < 0.85) { // both arms up, then both arms down, whatever the clip says
      const up = Dishes.raise(serve), down = serve > 0.6 ? 1 : 0, k = clamp(serve * 9) * clamp((0.85 - serve) * 8), f = 84 + up * 80 + down * 8; for (const s of ['L', 'R'] as const) { this.bend(`arm${s}`, [f, 4 + up * 8, 8], k); this.bend(`fore${s}`, [20 + up * 24 - down * 10], k); } this.bend('chest', [down ? 20 : 8 - up * 26, 0, 0], k); this.bend('head', [down ? 14 : -up * 16, 0, 0], k); if (down) a.rig.bones.root.scale.set(1.06, 0.89, 1.06); else a.rig.bones.root.scale.set(1 - up * 0.03, 1 + up * 0.06, 1 - up * 0.03);
    }
    if (this.gloat <= 0) a.mood = sim.trouble?.state === 'on' && sim.trouble.kind !== 'glaze' ? 'shock' : sim.orders.some((o) => o.left < o.max * 0.25) ? 'angry' : 'smug';
  }
  at(out: THREE.Vector3): THREE.Vector3 { return out.copy(this.actor.root.position); }
}
