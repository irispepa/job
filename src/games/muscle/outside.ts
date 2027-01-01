import * as THREE from 'three';
import type { GameContext } from '../../core/types';
import { clamp, ease, lerp, smooth } from '../../core/math';
import { Actor } from '../../characters/actor';
import { OUT } from './lines';
import type { Hud } from './hud';
import type { Robots } from './robots';
import { SPEC, type Robot } from './sim';
import { STEP } from './rooms/passages';
import type { World } from './world';

const fake = (id: number, x: number, z: number): Robot => ({ id, type: 'greeter', x, z, yaw: 0, vx: 0, vz: 0, r: SPEC.greeter.r, h: SPEC.greeter.h, hp: 1, max: 1, tray: 0, state: 'chase', t: 0, cd: 0, side: 1, sideT: 0, seen: 0, dir: 0, move: 'hug', hitYet: false, stun: 0, jam: 0, leap: false, px: 0, pz: 0, gauge: 0, exit: 0, phase: 1, plan: [], shots: 0, tx: 0, tz: 0, y: 0 });
/** Losing: carried out of the front door by the elbows, then asked how it went. */
export class Outside {
  private t = 0; private readonly a: Robot; private readonly b: Robot; private answered = -1; private endAt = Infinity; private card: { close: () => void } | null = null; private dropped = false; private asked = false; private shutAt = Infinity; private readonly hp = new THREE.Vector3(); done = false; rating = 0;
  constructor(private readonly ctx: GameContext, world: World, private readonly robots: Robots, private readonly hud: Hud, private readonly actor: Actor) {
    world.force('step'); robots.clear(); const X = STEP.x; this.a = fake(9001, X - 0.78, -2.4); this.b = fake(9002, X + 0.78, -2.4); actor.root.visible = true; actor.root.position.set(X, 0.42, -2.3); actor.root.rotation.y = 0; actor.mood = 'angry'; actor.play('sulk', { restart: true }); ctx.audio.play('whoosh', { gain: 0.5 }); this.say('carry', OUT.carry, this.a); this.update(1 / 60);
  }
  private say(key: string, lines: readonly string[], who: Robot): void { const l = this.ctx.ui.draw(key, lines); this.line(l, who); }
  private line(l: string, who: Robot): void { const v = this.robots.view(who.id); if (v) v.talk = 1.6; this.ctx.audio.voice.speak('robot', l); this.hud.say(l, () => { const q = this.robots.view(who.id); return q ? q.headPos(this.hp).setY(this.hp.y + 0.62) : null; }, 2.6); }
  update(dt: number): void {
    this.t += dt; const t = this.t, X = STEP.x, { ctx, actor, a, b } = this, k = ease.inOut(clamp(t / 1.35)), z = lerp(-2.3, 2.7, k);
    for (const [r, s] of [[a, -1], [b, 1]] as const) { r.t += dt; const back = smooth(clamp((t - 1.75) / 0.9)), pz = r.z, px = r.x; r.z = lerp(z - 0.06, s < 0 ? 2.35 : 1.5, back); r.x = X + s * lerp(0.8, s < 0 ? 1.5 : 1.75, back); r.vx = (r.x - px) / dt; r.vz = (r.z - pz) / dt; r.state = t < 1.5 ? 'attack' : 'idle'; if (t >= 1.5 && !this.dropped) r.t = 0; r.yaw = t < 1.7 ? 0 : s < 0 ? 0.75 * back : -0.6 * back; }
    if (t < 1.5) { actor.root.position.set(X, 0.4 + Math.sin(t * 11) * 0.05, z); actor.root.rotation.z = Math.sin(t * 9) * 0.07; } else if (!this.dropped) { this.dropped = true; actor.root.position.set(X, 0, 2.9); actor.root.rotation.z = 0; actor.play('hit'); actor.boing(-7); ctx.audio.play('thud'); ctx.feel.shake(0.3); ctx.feel.kick(-1.5); }
    if (t > 2.3 && !this.asked) { this.asked = true; this.say('ask', OUT.ask, a); const s = this.hud.stars('Rate your eviction'); this.card = s; this.endAt = t + 7; void s.pick.then((n) => { if (this.answered < 0 && !this.done) this.reply(n); }); actor.lookAt(new THREE.Vector3(X - 1.5, 1.5, 2.4)); }
    if (t > this.shutAt) { this.card?.close(); this.card = null; }
    if (this.asked && this.answered < 0 && t > this.endAt) this.reply(0);
    if (this.answered >= 0 && t > this.endAt) this.done = true;
    actor.talk = ctx.audio.voice.level('muscle'); actor.update(dt); const cam = ctx.camera, c = smooth(clamp((t - 0.2) / 2.2)); cam.position.set(X + lerp(-1.1, 1.15, c), lerp(1.05, 1.35, c), lerp(8.4, 6.9, c)); cam.lookAt(X - lerp(0, 0.05, c), lerp(1.55, 1.12, c), 1.6); cam.fov = lerp(46, 40, c); cam.updateProjectionMatrix();
  }
  private reply(n: number): void { this.answered = this.rating = n; this.endAt = this.t + 2.1; this.ctx.audio.play(n ? 'star' : 'womp', { gain: 0.6 }); this.line(OUT.byStars[n], this.a); this.actor.play(n && n < 3 ? 'facepalm' : 'shrug'); this.shutAt = this.t + 0.42; }
  get list(): Robot[] { return [this.a, this.b]; }
  dispose(): void { this.done = true; this.card?.close(); }
}
