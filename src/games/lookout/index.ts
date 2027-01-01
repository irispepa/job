import * as THREE from 'three';
import type { GameContext, GameModule } from '../../core/types';
import type { Touch } from '../../core/input';
import type { LoopHandle } from '../../audio/audio';
import { Actor } from '../../characters/actor';
import { Timeline } from '../../core/timeline';
import { clamp, damp, ease, smooth } from '../../core/math';
import { Rng } from '../../core/rng';
import { LightRig } from '../../kit/lighting';
import { Fx } from '../../kit/fx';
import { P } from '../../kit/palette';
import { FIN, ball, part } from '../../kit/geo';
import { toyMaterial } from '../../kit/materials';
import { Bot } from './bot';
import { RIVALS, type RivalId, type Species } from './cast';
import { GAGS, Feeds, type GagId } from './feeds';
import { Handset, PX } from './handset';
import { CALLS, DRIVER_LONG, LINES, RESULT } from './lines';
import { SH, SW, type Host } from './pad';
import { Phone } from './phone';
import { Game, hire, maxHp, spec } from './sim';
import { EARLY, defineSounds } from './sounds';
import { DESK, KIOSK } from './town';
import { Van } from './van';

type Phase = 'intro' | 'play' | 'lost' | 'won' | 'end';
const KEY = 'lookout.', FOV = 38, EYE = new THREE.Vector3(0, 1.5, 0.66), GAZE = -0.045, SEAT = new THREE.Vector3(0, -0.36, 0.62);
interface Shot { p: THREE.Vector3; at: THREE.Vector3; fov: number }
const shot = (px: number, py: number, pz: number, ax: number, ay: number, az: number, fov: number): Shot => ({ p: new THREE.Vector3(px, py, pz), at: new THREE.Vector3(ax, ay, az), fov });
const FRONT = shot(-0.62, 1.0, -0.66, 0.1, 1.27, 0.5, 46), SIDE = shot(-1.16, 1.72, 0.9, 0.16, 1.28, -0.3, 50), PROOF = shot(-1.28, 1.58, 0.72, 0.02, 1.39, -0.04, 56), BACK = shot(0.62, 1.86, 1.5, -0.18, 1.3, -0.7, 50), OVER = shot(0.2, 1.72, 0.98, 0, 1.36, 0, 42);

/** The van, the phone, and somebody who is not looking at anything else. */
class Lookout implements GameModule, Host {
  private ctx!: GameContext; private game!: Game; private phone!: Phone; private van!: Van; private set!: Handset; private feeds!: Feeds; private actor!: Actor; private rig!: LightRig; private fx = new Fx(['confetti', 'star', 'spark']); private time = new Timeline(); private phase: Phase = 'intro';
  private cam: Shot = shot(0, 0, 0, 0, 0, -1, FOV); private povK = 0; private dist = 0.46; private tension = 0; private tense = 0; private offs: Array<() => void> = []; private finger: Touch | null = null; private hands = 0; private wrote = false; private sinceSave = 0; private quiet = 8; private clock = 0; private hum: LoopHandle | null = null; private paused = false; private skip: (() => void) | null = null; private last: { x: number; y: number } | null = null;
  private auto = { on: false, wait: 0, pace: 1, bot: new Bot(new Rng(4), 0.85) }; private readonly hold = new THREE.Object3D(); private readonly pov = new THREE.Object3D();

  // ---- setting up ----
  async mount(ctx: GameContext): Promise<void> {
    this.ctx = ctx; const { scene, save, audio, stage } = ctx; defineSounds(audio); ctx.feel.scale = 0.22;
    this.game = new Game(ctx.rng.fork(), () => ctx.tuning.catchRate, ctx.links.active); const back = this.game.unpack(this.read()); this.wrote = back; const worn = save.data.worn.lookout;
    this.rig = new LightRig(scene, stage, { key: '#ffdcb0', keyPower: 2.1, keyFrom: [1.3, 2.6, 2.0], sky: '#8f9cf0', ground: '#6a3f6e', fill: 0.72, haze: '#2a2150', hazeNear: 1.6, hazeFar: 5.2, shadowSize: 1.15, environment: 0.5 }); this.rig.follow(0, 1.2, 0); this.rig.key.shadow.normalBias = 0.006; this.rig.key.shadow.bias = -0.0008; this.rig.key.shadow.radius = 4;
    Object.assign(stage.look, { bloom: 0.5, bloomThreshold: 1.25, vignette: 0.34, saturation: 1.07, contrast: 1.03 }); ctx.progress(0.15);
    this.feeds = new Feeds(ctx.rng.fork()); this.van = new Van(this.feeds.canvas, ctx.links.active); await this.van.build((k) => ctx.progress(0.15 + k * 0.4)); scene.add(this.van.group);
    this.phone = new Phone(this.game, this, worn.outfit === 'lifeguard' ? 'beach' : 'you'); ctx.progress(0.7); this.set = new Handset(this.phone.pad.canvas, worn.outfit); scene.add(this.set.root, this.fx.group); this.phone.draw(); this.set.tex.needsUpdate = true;
    this.actor = new Actor('lookout', worn); this.actor.root.position.copy(SEAT); this.actor.root.rotation.y = Math.PI; this.actor.play('sit'); this.actor.overlay('phone'); scene.add(this.actor.root); const hair = this.hair = new THREE.Mesh(part(ball(0.187, 18), '#2f6f73', FIN.matte, { at: [0, 0.16, -0.068], scale: [0.985, 1.06, 0.82] }), toyMaterial()); hair.castShadow = true; this.actor.rig.bones.head.add(hair); /* seen from behind, which nobody else ever is */ for (let i = 0; i < 20; i++) this.actor.update(1 / 60);
    this.fit(); this.offs.push(stage.onResize(() => this.fit()), ctx.input.on('down', (t) => this.down(t)), ctx.input.on('move', (t) => this.move(t)), ctx.input.on('up', (t) => this.up(t)));
    this.hum = audio.loop('hum'); this.hum.set({ gain: 0.018, cutoff: 260, rate: 0.5 }); this.fx.warm(); this.set.warm(); audio.prepare(EARLY); this.enter(back || save.data.plays.lookout > 0); this.place();
  }
  private enter(quick: boolean): void {
    const go = (k: number) => { const list = quick ? [BACK, OVER] : [FRONT, SIDE, BACK, OVER], n = list.length, x = k * n, i = Math.min(n - 1, Math.floor(x)), a = list[i], b = list[i + 1] ?? this.povShot(), f = x - i; this.mixShot(a, b, f); this.povK = i === n - 1 ? smooth(clamp((f - 0.15) / 0.75)) : 0; };
    const end = () => { this.time.cancel('intro'); this.skip = null; this.phase = 'play'; this.povK = 1; this.cam = this.povShot(); }; go(0); this.skip = end; if (!quick) { this.feeds.start('march'); this.time.after(0.7, () => { if (this.phase === 'intro') this.actorSays(this.ctx.ui.draw('lo.mutter', LINES.mutter)); }, 'intro'); } this.time.tween(quick ? 1.25 : 4.1, go, quick ? ease.inOut : smooth, end, 'intro');
  }
  private mixShot(a: Shot, b: Shot, k: number): void { const s = smooth(k); this.cam.p.lerpVectors(a.p, b.p, s); this.cam.at.lerpVectors(a.at, b.at, s); this.cam.fov = a.fov + (b.fov - a.fov) * s; }
  private povShot(): Shot { return shot(EYE.x, EYE.y, EYE.z, EYE.x, EYE.y + GAZE, EYE.z - 1, FOV); }
  /** One phone pixel is a whole number of quarter points, whatever height iOS admits to. */
  private fit(): void { const H = this.ctx.input.height, scale = Math.min(2.25, Math.floor(((H - 46) / SH) * 4) / 4); this.dist = (H * PX) / (2 * Math.tan((FOV * Math.PI) / 360) * Math.max(1.5, scale)); this.ctx.camera.near = 0.03; this.ctx.camera.far = 12; this.ctx.camera.updateProjectionMatrix(); this.phone.dirty = true; }

  // ---- thumbs ----
  /** Where on the phone's glass a touch lands, in its own pixels. */
  private onGlass(x: number, y: number): { x: number; y: number } { const c = this.ctx.camera, i = this.ctx.input; c.updateMatrixWorld(); V.set((x / i.width) * 2 - 1, 1 - (y / i.height) * 2, 0.5).unproject(c).sub(c.position); N.set(0, 0, 1).applyQuaternion(this.set.root.quaternion); const k = A.copy(this.set.root.position).sub(c.position).dot(N) / V.dot(N); A.copy(c.position).addScaledVector(V, k); this.set.root.worldToLocal(A); return { x: A.x / PX + SW / 2, y: SH / 2 - A.y / PX }; }
  /** The other way round, for bots and tests. */
  private toCss(x: number, y: number): { x: number; y: number } { const c = this.ctx.camera, i = this.ctx.input; c.updateMatrixWorld(); this.set.root.updateMatrixWorld(); A.set((x - SW / 2) * PX, (SH / 2 - y) * PX, 0).applyMatrix4(this.set.root.matrixWorld).project(c); return { x: ((A.x + 1) / 2) * i.width, y: ((1 - A.y) / 2) * i.height }; }
  private down(t: Touch): void { if (this.skip && (this.phase !== 'intro' || t.age >= 0)) { const s = this.skip; if (this.phase === 'intro' || this.clock > 3) s(); return; } if (this.phase !== 'play' || this.finger || this.phone.held) return; this.finger = t; const p = this.onGlass(t.x, t.y); this.last = p; this.set.poke(p.x, p.y); this.phone.press(p.x, p.y); }
  private move(t: Touch): void { if (t !== this.finger) return; const p = this.onGlass(t.x, t.y); this.last = p; this.phone.drag(p.x, p.y); }
  private up(t: Touch): void { if (t !== this.finger) return; this.finger = null; this.set.lift(); const p = this.onGlass(t.x, t.y); this.last = p; this.phone.release(p.x, p.y, t.cancelled); }

  // ---- what the phone asks for ----
  play(name: string, o: { gain?: number; rate?: number; delay?: number } = {}): void { this.ctx.audio.play(name, { ...o, gain: (o.gain ?? 0.6) * 0.62, room: 0.1 }); }
  jolt(size: number, side = 0): void { this.set.jolt(size, side); if (size > 0.45) this.ctx.feel.shake(size * 0.16); }
  freeze(n: number): void { this.ctx.feel.freeze(n); }
  moment(k: Parameters<Host['moment']>[0]): void {
    const { feel, audio, stage } = this.ctx; switch (k) {
      case 'offer': this.set.dip(); this.tense = 0.25; break; case 'shut': feel.freeze(2); this.set.jolt(0.45, 1); break; case 'stamp': feel.freeze(4); this.set.jolt(0.85, -1); feel.shake(0.22); feel.kick(-0.9); break;
      case 'wobble': this.tense += 0.25; this.set.jolt(0.3, this.tense > 0.6 ? 1 : -1); break; case 'breath': this.tense = 1; audio.music.intensity = 0.05; break;
      case 'refused': this.tense = 0; this.tension *= 0.4; audio.music.intensity = 1; this.set.jolt(0.6, 1); feel.freeze(3); break;
      case 'caught': { this.tense = this.tension = 0; stage.look.exposure = 1; feel.impact(1, 1); feel.freeze(6); feel.flash(0.4, P.lemon, 11); this.set.leap(); this.van.knock(1); audio.play('boom', { gain: 0.3, rate: 1.5 }); audio.play('cheer', { gain: 0.16, delay: 0.12 }); this.time.after(1.5, () => { audio.music.intensity = 1; });
        const at = this.set.root.position.clone().add(new THREE.Vector3(0, 0.02, 0.03)); this.fx.burst({ kind: 'confetti', at, count: 60, colors: [P.lemon, P.glaze, P.mint, P.cream], size: [0.006, 0.013], speed: [0.35, 1.1], dir: new THREE.Vector3(0, 0.8, 0.25), spread: 1, gravity: -0.5, drag: 1.3, life: [1.2, 2.6], jitter: 0.1 }); this.fx.burst({ kind: 'star', at, count: 16, size: [0.008, 0.02], speed: [0.5, 1.3], dir: new THREE.Vector3(0, 0.3, 0.1), spread: 1, drag: 2.4, life: [0.4, 0.8], jitter: 0.12 }); break; }
    }
  }
  signal(): void {
    const { ui, links } = this.ctx, l = links.link; if (!l || links.active) return; this.save(); this.phone.held = true; this.ctx.ui.prompt(null); void ui.sayOne(l.from, 'offer', l.offer, { urgent: true }); this.time.after(0.7, () => ui.help(l, () => { this.phone.held = false; void ui.sayOne('driver', 'lo.long', DRIVER_LONG, { urgent: true }); }));
  }
  say(key: 'caught' | 'lostFight' | 'kiosk' | 'wifi'): void { if (key === 'wifi' && this.ctx.links.link) { void this.ctx.ui.sayOne('driver', 'active', this.ctx.links.link.active, { urgent: true }); this.ctx.ui.toast('The nice bit has loaded'); } this.actorSays(this.ctx.ui.draw(`lo.${key}`, LINES[key])); }
  hush(): void { this.time.cancel('chat'); this.ctx.ui.hush(); }
  hint(text: string | null): void { this.ctx.ui.prompt(text); } seen(key: string): boolean { return this.ctx.save.hasSeen(key); } mark(key: string): void { this.ctx.save.markSeen(key); }
  private actorSays(s: string): void { this.quiet = 14; void this.ctx.ui.say('lookout', s); }

  // ---- saving ----
  private read(): Record<string, number | undefined> { const n = this.ctx.save.data.notes; return Object.fromEntries(Object.entries(n).filter(([k]) => k.startsWith(KEY)).map(([k, v]) => [k.slice(KEY.length), v])); }
  save(): void { const s = this.ctx.save; if (this.wrote && !s.data.notes[`${KEY}checkpoint`]) return; /* "Start over" has been pressed: stay out of its way */ this.wrote = true; this.sinceSave = 0; const o = this.game.pack(); s.change((d) => { for (const k of Object.keys(d.notes)) if (k.startsWith(KEY)) delete d.notes[k]; for (const [k, v] of Object.entries(o)) d.notes[KEY + k] = v; }); }

  // ---- endings ----
  lost(): void {
    const { audio, feel, ui, stage } = this.ctx; this.phase = 'lost'; this.clock = 0; this.save(); ui.prompt(null); ui.hush(); audio.music.intensity = 0.15; this.time.after(1.45, () => { this.feeds.explode(); audio.play('boom', { gain: 0.9 }); audio.play('smash', { gain: 0.3, delay: 0.15 }); feel.shake(0.7); feel.kick(-1.6, 0, 0.1, 1.5); feel.flash(0.45, '#ffb070', 3.2); this.set.jolt(0.9, 1); this.van.knock(1.4); stage.look.exposure = 1.25; });
    this.time.after(3.5, () => this.pullOut(1.3)); this.time.after(3.9, () => { this.actor.mood = 'sad'; this.actor.boing(-3); this.actorSays(ui.draw('lo.lost', LINES.lost)); }); const end = () => this.end(false); this.skip = end; this.time.after(6.9, end);
  }
  won(): void {
    const { audio, ui, feel } = this.ctx; this.phase = 'won'; this.clock = 0; ui.prompt(null); ui.hush(); audio.play('chipWin', { gain: 0.6 }); this.set.leap(); feel.flash(0.3, P.blush, 5); this.ctx.save.change((d) => { for (const k of Object.keys(d.notes)) if (k.startsWith(KEY)) delete d.notes[k]; }); this.time.after(1.9, () => { audio.play('stamp', { gain: 0.7 }); this.set.jolt(0.7, 1); feel.freeze(4); });
    this.time.after(2.4, () => this.feeds.start('fire')); this.time.after(3.6, () => this.pullOut(1.5)); this.time.after(4.4, () => { this.actor.mood = 'smug'; this.actor.boing(5); this.actorSays(ui.draw('lo.won', LINES.won)); this.confettiRoom(); }); const end = () => this.end(true); this.skip = end; this.time.after(7.6, end);
  }
  private confettiRoom(): void { for (const x of [-0.7, 0.7]) this.fx.burst({ kind: 'confetti', at: new THREE.Vector3(x, 0.9, 0.1), count: 70, size: [0.014, 0.03], speed: [1.2, 2.8], dir: new THREE.Vector3(-x * 0.5, 1, 0), spread: 0.5, gravity: -1.6, drag: 1.4, life: [1.6, 3], floor: 0.02 }); this.ctx.audio.play('pop', { gain: 0.5 }); }
  private pullOut(dur: number): void { const from = this.povShot(), list = [from, OVER, SIDE, PROOF]; this.time.after(dur * 0.75, () => { this.turned = true; }); this.time.tween(dur, (k) => { const x = k * 3, i = Math.min(2, Math.floor(x)); this.mixShot(list[i], list[i + 1], x - i); this.povK = 1 - smooth(clamp(k / 0.3)); }, smooth, undefined, 'cam'); }
  private end(won: boolean): void {
    if (this.phase === 'end') return; this.phase = 'end'; this.skip = null; const g = this.game, { ui, rng } = this.ctx, mins = Math.max(1, Math.round(g.seconds / 60)), pool = won ? RESULT.won : RESULT.lost, names = g.crew.map((w) => spec(w).name), cap = (s: string) => s.charAt(0) + s.slice(1).toLowerCase(), quip = ui.draw(`lo.quip.${won}`, pool.quips).replace('{a}', cap(names[0])).replace('{b}', cap(names[1] ?? 'the sock')); void rng;
    this.ctx.finish({ won, cash: won ? 210 + g.staff.length * 10 : 30 + Math.min(40, g.staff.length * 5 + g.beaten.size * 10), headline: ui.draw(`lo.head.${won}`, pool.heads), quip, stats: [{ label: 'wretches hired', value: `${g.staff.length}/8` }, { label: won ? 'minutes on shift' : 'rivals beaten', value: won ? String(mins) : `${g.beaten.size}/3` }, { label: 'times everyone fainted', value: String(g.faints) }, { label: 'times looked out', value: '0' }], stars: won ? (g.faints === 0 ? 3 : g.faints < 3 ? 2 : 1) : 0 });
  }

  // ---- every step ----
  update(dt: number): void {
    this.clock += dt; this.time.update(dt); if (this.auto.on) this.drive(dt); this.phone.update(dt); this.sinceSave += dt; if (this.phase === 'play' && this.wrote && this.sinceSave > 5 && this.phone.mode === 'walk' && this.game.standing) this.save(); else if (this.phase === 'play' && !this.wrote && this.game.fights > 0) this.save();
    if (this.finger && this.last) this.set.poke(this.last.x, this.last.y); this.trouble(dt); this.tension = damp(this.tension, this.tense, 5, dt); this.set.tension = this.tension; this.hands = damp(this.hands, this.povK > 0.4 ? 1 : 0, 13, dt); this.set.raise(this.povK >= 1 && this.phase === 'play' ? Math.max(this.hands, 0.6) : this.hands); this.set.show(this.povK > 0.15); this.set.update(dt); this.fx.update(dt);
    const look = this.ctx.stage.look, t = this.tension; look.vignette = 0.34 + t * 0.42; look.exposure = damp(look.exposure, 1 - t * 0.16, 6, dt); if (this.povK < 1) { const a = this.actor; a.lookAt(this.turned ? this.ctx.camera.position : this.set.root.position); a.root.rotation.y = damp(a.root.rotation.y, this.turned ? Math.PI + 0.62 : Math.PI, 7, dt); a.update(dt); } this.place(); if (this.phone.draw()) this.set.tex.needsUpdate = true;
  }
  /** Seat everything for this frame: camera, then the phone, in the hands or right in front of you. */
  private place(): void {
    const c = this.ctx.camera, sway = this.phase === 'play' ? 1 : 0, t = this.clock; if (this.phase === 'play') this.cam = this.povShot(); c.position.copy(this.cam.p); c.position.x += Math.sin(t * 0.5) * 0.012 * sway; c.position.y += Math.sin(t * 0.83) * 0.006 * sway; c.fov = this.cam.fov * (1 - this.tension * 0.055); c.lookAt(this.cam.at); c.updateProjectionMatrix(); c.updateMatrixWorld();
    // the pose in the actor's hands
    const B = this.actor.rig.bones; B.handL.getWorldPosition(A); B.handR.getWorldPosition(V); this.hold.position.addVectors(A, V).multiplyScalar(0.5); B.head.getWorldPosition(N); N.y += 0.14; N.sub(this.hold.position).normalize(); this.hold.position.addScaledVector(N, 0.05); this.hold.position.y += 0.035; this.hold.quaternion.setFromRotationMatrix(M.lookAt(N, ZERO, UP)); const k = this.povK, r = this.set.root;
    const eye = this.phase === 'play' ? c : null; if (eye) { this.pov.position.copy(c.position); this.pov.quaternion.copy(c.quaternion); } else { const s = this.povShot(); this.pov.position.copy(s.p); this.pov.quaternion.setFromRotationMatrix(M.lookAt(s.p, s.at, UP)); } this.pov.position.add(A.set(0, -0.0055, -this.dist).applyQuaternion(this.pov.quaternion));
    r.position.lerpVectors(this.hold.position, this.pov.position, k); r.quaternion.slerpQuaternions(this.hold.quaternion, this.pov.quaternion, k); r.scale.setScalar(0.62 + 0.38 * k); this.set.face = 1 - k; r.updateMatrixWorld(); this.actor.root.visible = k < 0.62; this.van.update(1 / 60, this.painted, this.feeds.gag ? GAGS[this.feeds.gag.id].cam : this.phase === 'lost' && this.clock > 1.45 ? 5 : null); this.painted = false;
  }
  private hair: THREE.Mesh | null = null; private painted = true; /** The Lookout finally looks at something: you. */ private turned = false;
  /** Alarming things, on a timer. */
  private trouble(dt: number): void {
    const { ui, audio } = this.ctx, calm = this.tense > 0.2 || this.phone.held || this.phase !== 'play', r = this.feeds.update(dt, calm); this.painted ||= r.painted; this.quiet -= dt; if (r.began) { const q = GAGS[r.began]; audio.play('farBeep', { gain: 0.12, pan: -0.7 }); if (q.sound) audio.play(q.sound, { gain: 0.16, delay: q.at, pan: -0.7 }); if (this.phone.mode === 'walk' && !ui.speaking && this.quiet < 0) this.time.after(1.5, () => { if (this.phone.mode === 'walk' && this.phase === 'play') this.remark(r.began!); }, 'chat'); return; }
    if (this.phase === 'play' && this.phone.mode === 'walk' && this.quiet < -22 && !ui.speaking && !calm) this.actorSays(ui.draw('lo.mutter', LINES.mutter));
  }
  private remark(id: GagId): void { const { ui, rng } = this.ctx, call = id === 'muscle' ? CALLS[4] : id === 'driver' ? CALLS[3] : rng.chance(0.45) ? CALLS[rng.int(0, 2)] : null; this.quiet = 16; if (call) { void ui.say(call[0], call[1], { hold: 0.5 }); void ui.say('lookout', call[2]); } else this.actorSays(id === 'goose' ? LINES.goose[0] : ui.draw('lo.during', LINES.duringGag)); }

  // ---- a bot with thumbs ----
  private tapGlass(x: number, y: number): void { const p = this.toCss(x, y); this.ctx.input.tap(p.x, p.y); }
  private drive(dt: number): void {
    const a = this.auto, ph = this.phone; if ((a.wait -= dt) > 0 || this.phase !== 'play' || ph.wiping || ph.held) return; a.wait = 0.32 / a.pace; const g = this.game;
    if (ph.mode === 'title' || ph.mode === 'note') { this.tapGlass(128, 120); a.wait = 0.5 / a.pace; } else if (ph.mode === 'talk') { const y = ph.pad.hits.find((h) => h.id === 'yes'); if (y) this.tapGlass(y.x + y.w / 2, y.y + y.h / 2); else this.tapGlass(60, 60); } else if (ph.mode === 'staff') this.tapGlass(240, 16);
    else if (ph.mode === 'fight') { const f = ph.fight!; if (!f.waiting) { if (a.pace > 1) this.tapGlass(128, 60); return; } const c = a.bot.fight(g), id = c.do === 'move' ? `m${c.i}` : c.do === 'swap' ? `p${c.i}` : c.do; const h = ph.pad.hits.find((q) => q.id === id); if (h) this.tapGlass(h.x + h.w / 2, h.y + h.h / 2); }
    else if (ph.mode === 'walk' && !ph.walk.loading) { const to = a.bot.walk(g), q = g.goal; if (q && q.x === to.x && q.y === to.y) return; const [x, y] = ph.walk.toScreen(to.x, to.y); if (x > 6 && x < SW - 6 && y > 34 && y < SH - 6) this.tapGlass(x, y); else { g.walkTo(to.x, to.y); } }
  }

  pause(): void { this.paused = true; this.hum?.set({ gain: 0 }); this.finger = null; this.set.lift(); this.phone.release(-1, -1, true); } resume(): void { this.paused = false; this.hum?.set({ gain: 0.018 }); }
  unmount(): void { this.offs.forEach((f) => f()); this.hum?.stop(); this.time.clear(); this.hair?.geometry.dispose(); this.actor?.dispose(); this.phone?.dispose(); this.rig?.dispose(); this.ctx.audio.music.intensity = 1; }

  /** Put the player somewhere, already in play. */
  private ready(): void { if (this.skip && this.phase === 'intro') this.skip(); if (this.phone.mode !== 'walk') { this.phone.mode = 'walk'; this.phone.fight = null; this.game.battle = null; } this.phone.dirty = true; }
  private stand(x: number, y: number): void { const g = this.game; g.stop(); g.x = g.px = x; g.y = g.py = y; g.t = 1; g.safe = 3; this.phone.walk.jump(); }
  debug = {
    state: () => { const g = this.game, b = g.battle; return { phase: this.phase, mode: this.phone.mode, x: g.x, y: g.y, staff: g.staff.map((w) => ({ id: w.id, level: w.level, hp: w.hp, max: maxHp(w) })), team: [...g.team], beaten: [...g.beaten], biscuits: g.biscuits, trained: g.trained, signal: g.signal, loaded: g.loaded, held: this.phone.held, menu: this.phone.fight?.choosing ?? null, beat: this.phone.fight?.beat ?? null, foe: b ? { id: b.foe.id, hp: b.foe.hp } : null, rival: b?.rival?.id ?? null, seconds: g.seconds, gag: this.feeds.gag?.id ?? null, paused: this.paused, hits: this.phone.pad.hits.map((h) => ({ id: h.id, w: h.w, h: h.h })) }; },
    /** Tap the phone at its own pixel, through the real touch path. */ tap: (x: number, y: number) => this.tapGlass(x, y), css: (x: number, y: number) => this.toCss(x, y), press: (id: string) => { const h = this.phone.pad.hits.find((q) => q.id === id); if (h) this.tapGlass(h.x + h.w / 2, h.y + h.h / 2); return !!h; },
    win: () => { this.ready(); this.game.beaten = new Set(['bus', 'nan', 'inspector'] as RivalId[]); this.phone.showWin(); this.won(); }, lose: () => { this.ready(); if (this.game.staff.length < 3) this.give(); this.phone.resign(); },
    auto: (on: boolean, pace = 1, focus = 0.85) => { this.auto.on = on; this.auto.pace = pace; this.auto.bot = new Bot(new Rng(4), focus); }, skip: () => this.ready(), at: (x: number, y: number) => { this.ready(); this.stand(x, y); },
    give: () => this.give(), meet: (id: Species, level = 4, hp = 1) => { this.ready(); this.phone.meet(id, level, hp); }, rival: (id: RivalId) => { this.ready(); const r = RIVALS.find((q) => q.id === id)!; for (const q of RIVALS) if (RIVALS.indexOf(q) < RIVALS.indexOf(r)) this.game.beaten.add(q.id); this.give(); this.stand(r.x + (id === 'inspector' ? 0 : 0), r.y + 1); this.game.walkTo(r.x, r.y); },
    /** Straight to the big moment: one offer that cannot fail. */ catch: (id: Species = 'mope') => { this.ready(); this.game.staff = this.game.staff.filter((w) => w.id !== id); this.game.team = [0]; this.phone.meet(id, 4, 0.2, true); }, signal: () => { this.ready(); this.stand(27, 12); this.game.walkTo(31, 12); }, kiosk: () => { this.ready(); this.stand(KIOSK.x, KIOSK.y + 1); }, desk: () => { this.ready(); this.stand(DESK.x, DESK.y + 1); }, gag: (id: GagId) => this.feeds.start(id), boom: () => this.feeds.explode(),
  };
  private give(): void { const g = this.game; for (const [id, l] of [['mope', 7], ['crustin', 7], ['trodd', 7]] as Array<[Species, number]>) { const w = g.staff.find((q) => q.id === id); if (w) { w.level = Math.max(w.level, l); w.hp = maxHp(w); } else g.staff.push(hire(id, l)); } g.team = g.staff.map((_, i) => i).slice(0, 3); this.phone.dirty = true; }
}
const A = new THREE.Vector3(), V = new THREE.Vector3(), N = new THREE.Vector3(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3();

export default (): GameModule => new Lookout();
