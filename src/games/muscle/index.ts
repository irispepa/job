import * as THREE from 'three';
import type { GameContext, GameModule } from '../../core/types';
import { Rng } from '../../core/rng';
import { Stick } from '../../core/input';
import { clamp, damp, ease, lerp, smooth, wrapAngle } from '../../core/math';
import { Timeline } from '../../core/timeline';
import { Fx } from '../../kit/fx';
import { P } from '../../kit/palette';
import { Actor } from '../../characters/actor';
import { Bot, CLUMSY, TIDY } from './bot';
import { Gunner } from './gunner';
import { FINISH_HIT, Hands } from './hands';
import { Hud } from './hud';
import { DOORS, EYE, PROPS, ROOMS, SLEEPER, SOLIDS, TURRET, type RobotType, type RoomId } from './layout';
import { BOSS, MUSCLE, OUT, PROMPTS, ROBOT, WON } from './lines';
import { Mess } from './mess';
import { Outside } from './outside';
import { Dinners, SCRAPS } from './props';
import { LOOKS, forgetModels } from './robotkit';
import { Robots } from './robots';
import { SLAM_R, Sim, WEAPON, type Cmd, type Ev, type Robot } from './sim';
import { SOUNDS } from './sounds';
import { World, type PlaceName } from './world';

const DUST = ['#b99c8c', '#a2837f', '#c7ab95'];
const LOOK = 0.0053, NOTE = 'muscle.checkpoint', UP = new THREE.Vector3(0, 1, 0);

/** The raid: reads thumbs, steps the rules, and turns what happened into light, noise and gravy. */
class Raid implements GameModule {
  private ctx!: GameContext; private sim!: Sim; private world!: World; private robots!: Robots; private hands!: Hands; private mess!: Mess; private gunner!: Gunner; private dinners!: Dinners; private fx!: Fx; private hud!: Hud; private stick!: Stick; private actor!: Actor; private out: Outside | null = null; private bot: Bot | null = null;
  /** Delayed lines and sounds, on game time so pausing holds them. */
  private readonly later = new Timeline(); private swap = false; private bark = 0; private t = 0; private stepAt = 0; private bob = 0; private snoreAt = 0; private offered = false; private offerT = -1; private finished = false; private free = false; private winShot = 0; private won = false; private compliments = 0; private said = { low: false }; private tut = { moved: 0, looked: 0, hits: 0, stage: 0, pan: false, dodge: 0 }; private clearT = 0; private flatAt = new THREE.Vector3(); private fov = 60; private puffT = 0;
  private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly c = new THREE.Vector3(); private readonly muzzle = new THREE.Vector3();

  async mount(ctx: GameContext): Promise<void> {
    this.ctx = ctx; for (const [n, l] of Object.entries(SOUNDS)) ctx.audio.define(n, l); const help = ctx.links.active, room = clamp(Math.round(ctx.save.data.notes[NOTE] ?? 0), 0, 3) as RoomId;
    this.world = new World(ctx, help); await this.world.build((k) => ctx.progress(k * 0.86)); const tint = (x: number, y: number, z: number, out: THREE.Color): THREE.Color => (this.out ? out.setRGB(1, 1, 1) : this.world.tint(this.where(), x, y, z, out));
    this.robots = new Robots(tint); this.mess = new Mess(); this.gunner = new Gunner(help); this.dinners = new Dinners(); this.fx = new Fx(['crumb', 'spark', 'puff', 'star', 'sprinkle']); for (const m of this.fx.group.children) m.castShadow = false; ctx.scene.add(this.robots.group, this.mess.group, this.dinners.group, this.fx.group); this.world.set('security').group.add(this.gunner.group); ctx.progress(0.94); await new Promise((r) => setTimeout(r));
    const worn = ctx.save.data.worn.muscle; this.hands = new Hands(worn.outfit); ctx.camera.add(this.hands.group); ctx.scene.add(ctx.camera); this.actor = new Actor('muscle', worn); this.actor.root.visible = false; ctx.scene.add(this.actor.root);
    this.hud = new Hud(ctx.ui, () => { this.swap = true; }); this.stick = new Stick(ctx.input, 'move', (x) => x < ctx.input.width * 0.46, 50); ctx.input.on('down', (t) => { if (!t.owner) t.owner = 'look'; }); ctx.audio.prepare(['splat', 'squash', 'clang', 'smash', 'crunch', 'step', 'lob', 'bong', 'heave', 'pastry', 'servo', 'thud', 'whoosh', 'boing', 'stamp', 'ping', 'ding', 'pop', 'boom', 'click', 'alarm', 'snore', 'lock', 'womp', 'radioOn', 'radioOff']); for (const who of ['muscle', 'insideman'] as const) ctx.ui.portrait(who);
    this.begin(room); this.warm();
  }
  /** Put one of everything on screen behind the curtain, so nothing compiles or uploads during play. */
  private warm(): void { this.world.showAll(); this.robots.warm(true); this.hands.warm(); this.mess.warm(); this.fx.warm(); this.fx.ring(this.a.set(0, 0.1, 0), 0.5); this.actor.root.visible = true; this.warmed = false; }
  private warmed = true;
  private settle(): void { if (this.warmed) return; this.warmed = true; this.robots.warm(false); this.actor.root.visible = false; }
  private where(): PlaceName { return (['lobby', 'offices', 'security', 'penthouse'] as const)[this.sim.room]; }

  private begin(room: RoomId): void {
    const { ctx } = this; if (this.out) { this.out.dispose(); this.out = null; this.world.force(null); this.actor.root.visible = false; this.hands.group.visible = this.dinners.group.visible = true; ctx.ui.layer.querySelectorAll('.mu').forEach((e) => e.remove()); this.hud = new Hud(ctx.ui, () => { this.swap = true; }); } this.sim = new Sim(ctx.rng.fork(), ctx.links.active, room, true); this.later.clear(); this.robots.clear(); this.mess.clear(); this.finished = this.won = this.offered = false; this.offerT = -1; this.winShot = 0; for (const d of Object.keys(DOORS) as Array<keyof typeof DOORS>) this.world.openDoor(d, this.sim.open[d], true);
    this.world.jump(room === 0 ? 'lobby' : room === 1 ? 'lift1' : room === 2 ? 'hall' : 'lift2'); ctx.save.data.notes[NOTE] = room; this.hud.show(true); this.hud.weapon('ladle'); if (room === 2) this.enterHall(); else ctx.ui.sayOne('muscle', 'start', room ? MUSCLE.resume : MUSCLE.start);
    if (room === 0 && !ctx.save.hasSeen('muscle.tut')) this.tut.stage = 1; ctx.audio.music.intensity = 0.7;
  }
  unmount(): void { this.later.clear(); this.out?.dispose(); this.stick.dispose(); this.actor.dispose(); forgetModels(); }
  pause(): void { this.swap = false; }

  // ---- thumbs ----
  private command(): Cmd {
    if (this.bot) { const c = this.bot.step(this.sim); if (this.swap) c.swap = true; this.swap = false; return c; }
    this.stick.update(); let lx = 0, ly = 0, busy = !!this.stick.touch; const k = LOOK * this.ctx.save.data.settings.look * this.ctx.tuning.lookSensitivity;
    for (const t of this.ctx.input.touches.values()) { if (t.owner !== 'look') continue; busy = true; const g = 1 + clamp((Math.hypot(t.dx, t.dy) - 4) / 22) * 0.7; lx -= t.dx * k * g; ly -= t.dy * k * g * 0.72; }
    const c: Cmd = { mx: this.stick.x, my: this.stick.y, lx, ly, swap: this.swap, busy }; this.swap = false; return c;
  }

  update(dt: number): void {
    this.t += dt; this.settle(); this.later.update(dt);
    if (this.free) { this.world.update(dt, this.sim.room, this.sim.hall, this.sim.ride > 0, this.sim.p.z); return; }
    if (this.out) { this.out.update(dt); this.robots.update(this.out.list, dt, this.out.list[0].x, 9); this.world.update(dt, 0, false, false, 0); this.fx.update(dt); this.hud.update(dt, this.ctx.camera, this.ctx.input.width, this.ctx.input.height, { lock: 0, ready: false }, { x: 0, z: 0, show: false }); if (this.out.done && !this.finished) this.lost(); return; }
    const sim = this.sim; const yaw = sim.p.yaw; sim.step(this.command(), this.ctx.tuning); this.tut.moved += Math.hypot(sim.p.vx, sim.p.vz) * dt; this.tut.looked += Math.abs(wrapAngle(sim.p.yaw - yaw)); for (const e of sim.events) this.on(e); if (this.out) return;
    this.talk(dt); this.tutorial(); this.guide(dt); this.views(dt); if (sim.over === 'win') this.ending();
  }
  private views(dt: number): void {
    const { sim, ctx } = this, p = sim.p, cam = ctx.camera; this.world.update(dt, sim.room, sim.hall, sim.ride > 0, p.z); this.robots.update(sim.robots, dt, p.x, p.z); this.gunner.update(dt, sim.turret); this.dinners.update(dt, sim.room, sim.eaten, clamp((70 - p.hp) / 50)); this.hands.update(sim, dt);
    this.hands.group.updateWorldMatrix(true, true); this.mess.update(dt, sim.mash, sim.shots, this.hands.muzzle(this.muzzle)); this.fx.update(dt); this.telegraphs(); for (const m of sim.mash) if (m.live && m.t > 0.06 && (m.id + Math.round(m.t * 60)) % 3 === 0) this.fx.burst({ kind: 'crumb', at: this.a.set(m.x, m.y, m.z), count: 1, colors: ['#e6d3a0'], speed: [0.2, 0.8], size: [0.03, 0.06], life: [0.3, 0.5] });
    if (this.winShot > 0) return;
    const sp = clamp(Math.hypot(p.vx, p.vz) / 4.3); this.bob = damp(this.bob, sp, 7, dt); cam.position.set(p.x, EYE - Math.abs(Math.sin(p.step * 2.35)) * 0.03 * this.bob, p.z); cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ'); const want = 60 + (sim.act?.weapon === 'pan' && sim.act.t < WEAPON.pan.at ? 3 : 0) - (sim.over === 'win' ? smooth(clamp(sim.endT / 0.85)) * 11 * (sim.endT < FINISH_HIT ? 1 : 0) : 0); this.fov = damp(this.fov, want, 14, dt); if (Math.abs(cam.fov - this.fov) > 0.02) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    if (p.step > this.stepAt + 1.34) { this.stepAt = p.step; ctx.audio.play('step', { gain: 0.28 * this.bob, room: 0.1 }); }
  }
  private telegraphs(): void { const b = this.sim.boss, slam = b && b.move === 'slam' && (b.state === 'windup' || b.state === 'attack'), lane = b && b.move === 'charge' && b.state === 'windup'; this.mess.telegraphCircle(b?.tx ?? 0, b?.tz ?? 0, SLAM_R, slam ? (b.state === 'windup' ? b.t : 0.45 + b.t) / 1.4 : -1); this.mess.telegraphLane(b?.x ?? 0, b?.z ?? 0, b?.dir ?? 0, lane ? clamp(b.t / (b.phase === 3 ? 0.85 : 1.05)) : -1); if (b && b.state === 'attack' && b.move === 'charge' && (this.puffT -= 1) <= 0) { this.puffT = 4; this.fx.burst({ kind: 'puff', colors: DUST, at: this.a.set(b.x, 0.25, b.z), count: 2, speed: [0.4, 1.4], size: [0.3, 0.6] }); } }

  // ---- what happened ----
  private pan(x: number, z: number): { pan: number; gain: number } { const p = this.sim.p, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), a = wrapAngle(Math.atan2(-dx, -dz) - p.yaw); return { pan: clamp(-Math.sin(a) * 0.8, -0.8, 0.8), gain: clamp(1.15 - d / 20, 0.25, 1) }; }
  private sfx(name: string, x: number, z: number, gain = 0.8, rate = 1): void { const q = this.pan(x, z); this.ctx.audio.play(name, { gain: gain * q.gain, pan: q.pan, rate, room: 0.3 }); }
  private robot(id: number): Robot | undefined { return this.sim.robots.find((r) => r.id === id); }
  /** A robot says something, if nobody more important is talking. */
  private say(id: number, key: string, lines: readonly string[], force = false, cls = ''): void {
    if (!force && (this.bark > 0 || this.ctx.ui.speaking)) return; const v = this.robots.view(id); if (!v) return; const l = this.ctx.ui.draw(key, lines); this.bark = 2.3; if (!this.ctx.ui.speaking) this.ctx.audio.voice.speak('robot', l); v.talk = 1.2; const p = new THREE.Vector3(); this.hud.say(l, () => { const q = this.robots.view(id); return q ? q.headPos(p).setY(p.y + (q.type === 'boss' ? 1.35 : 0.62)) : null; }, 1.5 + l.length * 0.028, cls);
  }
  private pin(text: string, x: number, y: number, z: number, cls: string, s = 1.5): void { const p = new THREE.Vector3(x, y, z); this.hud.say(text, () => p, s, cls); }

  private on(e: Ev): void {
    const { ctx, sim, fx, mess, world, hud } = this, { audio, feel } = ctx;
    switch (e.t) {
      case 'fire': audio.play(e.weapon === 'ladle' ? 'lob' : 'heave', { gain: e.weapon === 'ladle' ? 0.5 : 0.7 }); if (e.weapon === 'ladle') feel.kick(0.35, 0, 0.01); break;
      case 'swap': hud.weapon(e.weapon); audio.play(e.weapon === 'pan' ? 'clang' : 'servo', { gain: 0.3, rate: 1.3 }); if (e.weapon === 'pan') this.tut.pan = true; break;
      case 'swing': if (e.hit) { audio.play('bong', { gain: 0.95 }); feel.freeze(3); feel.kick(-1.6, 0, 0.05); feel.shake(0.16); this.hands.hitStop(); } else { feel.kick(-0.5); audio.play('whoosh', { gain: 0.35, rate: 1.2 }); } break;
      case 'splat': { const at = this.a.set(e.x, e.y, e.z), n = this.b.set(e.nx, e.ny, e.nz); if (e.on > 0) { const v = this.robots.view(e.on); if (v) { v.group.updateMatrixWorld(true); const r = this.robot(e.on)!; mess.stick(at.set(r.x + e.nx * r.r * 0.86, e.y, r.z + e.nz * r.r * 0.86), n, 0.62, v.group); } hud.hit(); this.tut.hits++; } else if (e.on === 0) mess.stick(at, n, 1); else if (e.on === -1) { mess.stick(at, n, 0.8, this.gunner.group); hud.hit(); } fx.burst({ kind: 'crumb', at, count: 9, dir: n, spread: 0.9, colors: ['#dcc48c', '#e6d3a0', '#d9a93a'], speed: [1.5, 4.5], size: [0.03, 0.09], floor: 0.02, linger: 3 }); this.sfx(e.tray ? 'clang' : 'splat', e.x, e.z, e.tray ? 0.5 : 0.7); break; }
      case 'hit': { const r = this.robot(e.id), v = this.robots.view(e.id); if (!r || !v) break; const big = e.by === 'pan' ? 1.5 : 0.85; v.hit(e.dx, e.dz, r.yaw, r.type === 'boss' ? big * 0.45 : big); if (e.by === 'pan') this.sparks(r.x, r.h * 0.6, r.z, e.dx, e.dz, 12); if (ctx.rng.chance(0.3)) this.say(e.id, 'hit', ROBOT.hit); if (r.type === 'boss') hud.hit(); break; }
      case 'trayHit': { const r = this.robot(e.id); if (!r) break; this.robots.view(e.id)?.jolt(-2); this.sparks(r.x + Math.sin(r.yaw) * 0.7, 1.1, r.z + Math.cos(r.yaw) * 0.7, 0, 0, 7); break; }
      case 'trayBreak': { const r = this.robot(e.id); if (!r) break; feel.freeze(4); feel.kick(-1, 0, 0.06); feel.shake(0.2); this.sfx('clang', r.x, r.z, 1); this.sfx('smash', r.x, r.z, 0.5); mess.chunk('plate', this.a.set(r.x + Math.sin(r.yaw) * 0.7, 1.2, r.z + Math.cos(r.yaw) * 0.7), this.b.set(0, 0.6, 0), 12, ['#e3ebf7', P.steel, P.mustard], 5, 1.5); this.robots.view(e.id)?.hit(-Math.sin(r.yaw), -Math.cos(r.yaw), r.yaw, 1.4); this.say(e.id, 'tray', ROBOT.tray, true); break; }
      case 'flatten': this.flatten(e); break;
      case 'spawn': if (e.hatch >= 0) { world.openHatch(sim.room, e.hatch); const h = ROOMS[sim.room].hatches[e.hatch]; this.sfx('servo', h.x, h.z, 0.9, 0.7); this.sfx('ding', h.x, h.z, 0.35, 0.8); if (ctx.rng.chance(0.5)) this.later.after(0.7, () => this.say(e.id, 'greet', ROBOT.greet)); } break;
      case 'wake': this.say(e.id, 'greet', ROBOT.greet, true); break;
      case 'windup': { const r = this.robot(e.id); if (!r) break; this.sfx('ping', r.x, r.z, 0.5, e.move === 'hug' ? 0.8 : e.move === 'stamp' ? 1.1 : 0.55); this.tut.dodge++; if (r.type === 'boss') { this.say(e.id, e.move, e.move === 'charge' ? BOSS.charge : e.move === 'fan' ? BOSS.fan : BOSS.slam, false, 'warn'); this.sfx('servo', r.x, r.z, 1, 0.5); } else if (ctx.rng.chance(0.55)) this.say(e.id, e.move, e.move === 'hug' ? ROBOT.hug : e.move === 'stamp' ? ROBOT.stamp : ROBOT.shove, false, 'warn'); break; }
      case 'strike': { const r = this.robot(e.id); if (!r) break; this.sfx('whoosh', r.x, r.z, 0.8, e.move === 'charge' ? 0.6 : 1); if (e.move !== 'stamp') this.robots.view(e.id)?.jolt(4); break; }
      case 'shot': if (e.kind === 'glaze') { this.gunner.recoil(); this.sfx('pastry', TURRET.x, TURRET.z, 0.85); fx.burst({ kind: 'spark', at: this.gunner.mouth, count: 4, dir: this.b.set(Math.sin(sim.turret.yaw), 0, Math.cos(sim.turret.yaw)), spread: 0.4, colors: [P.glaze, P.cream] }); } else { const r = this.robot(e.id); if (r) this.sfx('stamp', r.x, r.z, 0.5, 1.3); } break;
      case 'shotGone': if (e.kind === 'glaze') { fx.burst({ kind: 'sprinkle', at: this.a.set(e.x, e.y, e.z), count: 5, speed: [1, 3.4], size: [0.035, 0.07], floor: 0.02, linger: 4 }); this.sfx('splat', e.x, e.z, 0.35, 1.3); } else { fx.burst({ kind: 'crumb', at: this.a.set(e.x, e.y, e.z), count: 6, colors: [P.tomato, P.crust, P.cream], speed: [1, 3.5], size: [0.03, 0.07], floor: 0.02, linger: 4 }); this.sfx('click', e.x, e.z, 0.6, 0.7); } break;
      case 'return': audio.play('ping', { gain: 0.8, rate: 1.2 }); feel.freeze(3); feel.kick(-1); hud.hit(); fx.burst({ kind: 'star', at: this.front(1.6, 0), count: 5 }); break;
      case 'hurt': this.hurt(e.amount, e.dx, e.dz, e.by); break;
      case 'break': this.broke(e.prop, e.dx, e.dz); break;
      case 'pickup': audio.play('pop', { gain: 0.8 }); audio.play('cash', { gain: 0.35, rate: 0.8 }); feel.flash(0.25, '#ffe9a8', 7); ctx.ui.toast(ctx.ui.draw('dinner', MUSCLE.dinner), 1.4); fx.burst({ kind: 'star', at: this.front(1.1, -0.2), count: 8 }); break;
      case 'door': world.openDoor(e.door, e.open); { const D = DOORS[e.door]; this.sfx(e.door === 'vault' ? 'heave' : 'servo', 0, D.z, 1, e.door === 'vault' ? 0.5 : 0.8); if (e.door === 'vault') { this.sfx('lock', 0, D.z, 1, 0.7); feel.shake(0.18); } } break;
      case 'clear': audio.play('ding', { gain: 0.8 }); audio.play('fanfare', { gain: 0.28 }); if (!(e.room === 2 && sim.help)) ctx.ui.toast(['Lobby served', 'Offices served', 'Turret room served', ''][e.room], 1.7); audio.music.intensity = 0.55; this.clearT = 0; break;
      case 'ride': audio.music.intensity = 0.22; audio.play('servo', { gain: 0.5, rate: 0.5 }); this.later.after(0.9, () => { if (!this.finished && sim.ride > 0) { const l = ctx.ui.draw('lift', ROBOT.lift); audio.voice.speak('robot', l); this.pin(l, 0, 2.3, e.lift === 1 ? -13.7 : -69.7, '', 3); } }); break;
      case 'room': this.robots.clear(); mess.clear(); break;
      case 'hall': this.enterHall(); break;
      case 'arrive': audio.play('ding', { gain: 0.9 }); feel.kick(0.8, 0, 0); break;
      case 'fight': this.fight(e.room); break;
      case 'turret': this.turretSays(e.state); break;
      case 'turretHit': this.gunner.hit(); this.sfx('clang', TURRET.x, TURRET.z, e.weak ? 0.8 : 0.45, e.weak ? 0.8 : 1.2); this.sparks(TURRET.x, 2.2, TURRET.z + 1.1, 0, 1, e.weak ? 14 : 5); break;
      case 'tip': this.gunner.topple(); audio.play('pop', { gain: 0.5, rate: 0.6 }); this.later.after(0.65, () => { if (!this.finished) { audio.play('splat', { gain: 0.9, rate: 0.7 }); audio.play('thud', { gain: 0.5 }); fx.burst({ kind: 'crumb', at: this.a.set(SLEEPER.x - 0.4, 0.9, SLEEPER.z + 0.2), count: 26, colors: [P.tomato, P.lemon, P.crust], speed: [1, 4], floor: 0.02, linger: 9 }); } }); this.mutter('tip', MUSCLE.tip); break;
      case 'phase': this.phase(e.phase); break;
      case 'slam': feel.shake(0.55); feel.kick(-2.2, 0, 0.1); this.sfx('boom', e.x, e.z, 0.9); fx.ring(this.a.set(e.x, 0.08, e.z), SLAM_R * 1.15, P.blush, 0.4); fx.burst({ kind: 'puff', colors: DUST, at: this.a.set(e.x, 0.2, e.z), count: 14, spread: 1.4, speed: [2, 6], size: [0.3, 0.8] }); break;
      case 'crash': feel.shake(0.5); this.sfx('thud', e.x, e.z, 1); if (sim.boss) { this.robots.view(sim.boss.id)?.hit(0, 0, 0, 1.2); this.robots.view(sim.boss.id)?.jolt(-7); this.say(sim.boss.id, 'dizzy', BOSS.dizzy, true); fx.burst({ kind: 'star', at: this.a.set(e.x, 2.9, e.z), count: 9 }); } break;
      case 'beaten': audio.play('womp', { gain: 0.5 }); audio.music.intensity = 0.15; feel.freeze(6); feel.shake(0.4); if (sim.boss) this.say(sim.boss.id, 'beaten', BOSS.beaten, true); this.later.after(2.3, () => { if (!this.finished) void ctx.ui.sayOne('muscle', 'beaten', MUSCLE.beaten); }); break;
      case 'finisher': audio.play('heave', { gain: 1, rate: 0.55 }); ctx.ui.prompt(null); ctx.ui.hush(); break;
      case 'lose': this.caught(); break;
    }
   
  }
  private front(d: number, y: number): THREE.Vector3 { const q = this.sim.p; return this.c.set(q.x - Math.sin(q.yaw) * d, EYE + y, q.z - Math.cos(q.yaw) * d); }
  private sparks(x: number, y: number, z: number, dx: number, dz: number, n: number): void { this.fx.burst({ kind: 'spark', at: this.a.set(x, y, z), count: n, dir: this.b.set(dx, 0.7, dz), spread: 1.1 }); }
  private mutter(key: string, lines: readonly string[]): void { void this.ctx.ui.sayOne('muscle', key, lines); }

  /** The big one. Contact frame: freeze, kick, flash, and the robot already crumpling. Then flat in three frames, and everything else leaves. */
  private flatten(e: Extract<Ev, { t: 'flatten' }>): void {
    const { ctx, sim, fx, mess } = this, r = this.robot(e.id)!, pan = e.by === 'pan', L = LOOKS[e.type], big = e.type === 'boss' ? 2.2 : e.type === 'bouncer' ? 1.35 : 1, near = clamp(1.3 - Math.hypot(r.x - sim.p.x, r.z - sim.p.z) / 14, 0.25, 1), side = Math.sign(wrapAngle(Math.atan2(-(r.x - sim.p.x), -(r.z - sim.p.z)) - sim.p.yaw)) || 1, view = this.robots.view(e.id);
    if (view) mess.unstick(view.group); const line = ctx.ui.draw('compliment', MUSCLE.compliment), bye = ctx.ui.draw('flat', e.type === 'boss' ? BOSS.flat : ROBOT.flat);
    if (pan) { ctx.feel.impact(0.95, side * 0.4); ctx.feel.flash(0.2, '#fff2d0', 14); } else ctx.feel.kick(-0.8 * near, side * 0.4); if (e.by !== 'peace') this.sfx('squash', r.x, r.z, pan ? 1 : 0.6, 1.1 / big); this.sparks(r.x, r.h * 0.7, r.z, e.dx, e.dz, pan ? 26 : 10);
    this.robots.flatten(r, e.dx, e.dz, !pan, (x, z) => {
      const at = this.a.set(x, 0.3, z), out = this.b.set(e.dx * 0.9, 0.4, e.dz * 0.9), cols = [L.body, L.trim, L.body, P.steel]; if (pan) { ctx.feel.shake(0.3); ctx.feel.kick(-0.9, 0, 0.03); } else { ctx.feel.freeze(3); ctx.feel.shake(0.2 * near); }
      fx.ring(at.set(x, 0.07, z), 1.9 * big, P.cream, 0.32); fx.burst({ kind: 'puff', colors: DUST, at: at.set(x, 0.14, z), count: 12, spread: 1.6, dir: out, speed: [2.2, 5.5], size: [0.2, 0.5] }); at.set(x, 0.45, z); mess.chunk('plate', at, out, Math.round(9 * big), cols, 4.6, big); mess.chunk('spring', at, out, 3, [P.steel, P.white], 5.2, big); mess.chunk('gear', at, out, 4, [P.mustard, P.steel, L.trim], 5, big); mess.chunk('bolt', at, out, 7, [P.steel, P.mustard], 5.4, big); fx.burst({ kind: 'crumb', at, count: 18, colors: cols, dir: out, speed: [2, 7], floor: 0.02, linger: 14, size: [0.03, 0.09] }); this.sfx('boing', x, z, 0.5, 1.2 / big); this.sfx('clang', x, z, 0.5, 0.9 / big);
      if (e.by === 'peace') return; this.compliments++; this.pin(line, x, 1.7 * big, z, 'pay', 1.5); if (!ctx.ui.speaking && this.bark < 1.2) { ctx.audio.voice.speak('muscle', line); this.bark = 1.6; } if (e.type === 'boss' || ctx.rng.chance(0.45)) this.later.after(0.95, () => { if (!this.finished && !this.out) { this.pin(bye, x + e.dx * 0.7, 0.9 * big, z + e.dz * 0.7, '', 1.7); if (!ctx.ui.speaking) ctx.audio.voice.speak('robot', bye); } });
    });
    this.flatAt.set(r.x, 0, r.z);
  }
  private broke(i: number, dx: number, dz: number): void {
    const q = PROPS[i], S = SCRAPS[q.kind]; this.world.props[q.room].smash(i); const at = this.a.set(q.x, q.y + S.lift, q.z), d = this.b.set(dx * 0.8, 0.7, dz * 0.8), big = q.kind === 'pillar'; this.fx.burst({ kind: 'crumb', at, count: S.n, colors: S.colors, dir: d, spread: 1, speed: [1.5, big ? 8 : 5], size: big ? [0.1, 0.34] : [0.04, 0.13], floor: 0.03, linger: 16, jitter: big ? 0.8 : 0.16 }); this.mess.chunk('plate', at, d, big ? 24 : 6, S.colors, big ? 6 : 3.4, big ? 2.4 : 1); if (q.kind === 'printer' || q.kind === 'monitor') { this.mess.chunk('gear', at, d, 2, [P.mustard, P.steel], 3); this.mess.chunk('spring', at, d, 2, [P.steel], 3.6); this.sparks(q.x, q.y + S.lift, q.z, dx, dz, 12); } if (q.kind === 'printer') this.fx.burst({ kind: 'crumb', at, count: 16, colors: [P.white, P.cream], speed: [2, 5], gravity: -3, drag: 2, size: [0.08, 0.14], floor: 0.02, linger: 16 }); this.fx.burst({ kind: 'puff', colors: DUST, at, count: big ? 16 : 5, speed: [0.6, 2.5] }); this.sfx(S.sound, q.x, q.z, big ? 1 : 0.75); if (big) { this.sfx('boom', q.x, q.z, 0.8); this.ctx.feel.shake(0.6); this.ctx.feel.freeze(4); for (let k = 0; k < 4; k++) this.mess.stick(this.a.set(q.x + Math.cos(k * 1.7) * 0.7, 0.02, q.z + Math.sin(k * 1.7) * 0.7), UP, 3.4); }
  }
  private hurt(n: number, dx: number, dz: number, by: string): void {
    const { ctx, sim } = this, p = sim.p, a = wrapAngle(Math.atan2(dx, dz) - p.yaw); this.hud.hurt(-a, n); ctx.feel.kick(by === 'turret' ? -0.7 : -2, Math.sin(a) * (by === 'turret' ? 0.8 : 2.4), by === 'turret' ? 0.03 : 0.16); ctx.feel.shake(by === 'turret' ? 0.14 : 0.34); if (by !== 'turret') ctx.feel.freeze(by === 'stamp' ? 2 : 4); this.hands.hurt(n / 20); ctx.audio.play(by === 'turret' ? 'splat' : by === 'stamp' ? 'stamp' : 'thud', { gain: 0.9 }); if (by === 'stamp') ctx.ui.toast('Approved', 0.8); if (p.hp < 30 && !this.said.low) { this.said.low = true; this.mutter('low', MUSCLE.low); } else if (p.hp > 70) this.said.low = false;
  }

  // ---- rooms ----
  private enterHall(): void { const { ctx } = this; ctx.save.change((d) => { d.notes[NOTE] = 2; }); ctx.audio.music.intensity = 0.2; this.offerT = 1.4; this.offered = false; }
  private fight(room: RoomId): void {
    const { ctx } = this; if (room) ctx.save.change((d) => { d.notes[NOTE] = room; }); ctx.audio.music.intensity = 1; this.clearT = 0;
    if (room === 1) { ctx.ui.toast('Offices', 1.3); this.mutter('offices', MUSCLE.offices); } else if (room === 2) { if (this.sim.help) { ctx.audio.music.intensity = 0.1; ctx.ui.toast('Operator: full', 2.2); this.later.after(1.2, () => this.mutter('asleep', MUSCLE.asleep)); this.later.after(6, () => { const l = ctx.ui.draw('quiet', ROBOT.quiet); this.pin(l, 0, 3.9, -66.6, '', 3); if (!ctx.ui.speaking) ctx.audio.voice.speak('robot', l); }); } else { ctx.ui.toast('Turret room', 1.3); this.later.after(0.9, () => this.mutter('turret', MUSCLE.turret)); } }
    else if (room === 3) { ctx.audio.music.intensity = 0.3; const b = () => this.sim.boss; this.later.after(1.5, () => { const q = b(); if (q) this.say(q.id, 'intro', BOSS.intro, true); }); this.later.after(4.3, () => { if (!this.finished) this.mutter('boss', MUSCLE.boss); }); }
  }
  private turretSays(s: Sim['turret']['state']): void {
    const { ctx } = this, say = (i: number) => { const l = ROBOT.turret[i]; this.pin(l, TURRET.x, 4.3, TURRET.z, i < 2 ? 'warn' : '', 1.4); if (!ctx.ui.speaking) ctx.audio.voice.speak('robot', l); this.bark = 1.8; };
    if (s === 'lock') { this.sfx('alarm', TURRET.x, TURRET.z, 0.4, 1.4); say(0); } else if (s === 'cool') { this.sfx('whoosh', TURRET.x, TURRET.z, 0.6, 0.6); this.fx.burst({ kind: 'puff', colors: DUST, at: this.a.set(TURRET.x, 2.8, TURRET.z - 0.4), count: 10, speed: [0.5, 2] }); say(2); }
    else if (s === 'broken') { ctx.feel.impact(0.9); ctx.feel.flash(0.3); this.sfx('boom', TURRET.x, TURRET.z, 1); this.sfx('clang', TURRET.x, TURRET.z, 1, 0.6); const at = this.a.set(TURRET.x, 2.3, TURRET.z + 0.5), d = this.b.set(0, 0.9, 0.4); this.mess.chunk('plate', at, d, 20, [P.cream, P.glaze, P.tomato, P.steel], 6, 1.6); this.mess.chunk('spring', at, d, 6, [P.steel], 6, 1.4); this.mess.chunk('gear', at, d, 8, [P.mustard, P.steel], 6, 1.5); this.fx.burst({ kind: 'sprinkle', at, count: 60, speed: [2, 8], floor: 0.02, linger: 18 }); this.sparks(TURRET.x, 1.8, TURRET.z + 0.6, 0, 1, 40); this.fx.burst({ kind: 'puff', colors: DUST, at, count: 18, speed: [1, 5] }); this.later.after(0.9, () => this.mutter('turretWon', MUSCLE.turretWon)); }
  }
  private phase(n: number): void {
    const b = this.sim.boss; if (!b) return; const v = this.robots.view(b.id); if (n === 1) { this.ctx.audio.music.intensity = 1; return; } const { feel } = this.ctx; feel.impact(0.8); feel.flash(0.25); this.sfx('clang', b.x, b.z, 1, 0.7); this.sfx('smash', b.x, b.z, 0.8); if (v) { v.hit(-Math.sin(b.yaw), -Math.cos(b.yaw), b.yaw, 1.3); if (n === 2) v.armour[0] = 0; else v.armour[1] = v.armour[2] = 0; }
    const at = this.a.set(b.x + Math.sin(b.yaw), 1.9, b.z + Math.cos(b.yaw)), d = this.b.set(Math.sin(b.yaw) * 0.5, 0.9, Math.cos(b.yaw) * 0.5); this.mess.chunk('plate', at, d, 22, ['#e3ebf7', P.cream, P.mustard, P.steel], 6, 2); this.mess.chunk('bolt', at, d, 12, [P.mustard, P.steel], 6.5, 1.4); this.sparks(b.x, 2, b.z, 0, 0, 34); this.say(b.id, `p${n}`, n === 2 ? BOSS.two : BOSS.three, true); this.ctx.ui.toast(n === 2 ? 'Tray gone' : 'Armour gone', 1.3);
  }
  private talk(dt: number): void {
    this.bark = Math.max(0, this.bark - dt); const { sim, ctx } = this;
    if (sim.room === 2 && !sim.hall && sim.help && !sim.over && sim.ride <= 0) { this.snoreAt -= dt; if (this.snoreAt <= 0) { this.snoreAt = 2.7; const q = this.pan(SLEEPER.x, SLEEPER.z); ctx.audio.play('snore', { gain: 1.1 * q.gain, pan: q.pan, room: 0.5, rate: sim.turret.state === 'tipped' ? 0.8 : 1 }); } }
    if (this.offerT > 0 && !this.offered && sim.hall) { // the calm spot: nothing moves until the call is done
      this.offerT -= dt; if (this.offerT <= 0) { this.offered = true; const link = ctx.links.link!; if (ctx.links.active) { void ctx.ui.sayOne(link.from, 'active', link.active).then(() => sim.openVault()); ctx.ui.toast('Lasagna delivered', 2.4); } else { void ctx.ui.sayOne(link.from, 'offer', link.offer, { urgent: true }); ctx.ui.help(link, () => { sim.openVault(); this.pin(ctx.ui.draw('door', ROBOT.door), 0, 2.5, DOORS.vault.z, '', 2.4); }); } } }
    if (this.bot && this.offered && ctx.ui.helpOpen) { ctx.ui.closeHelp(); sim.openVault(); }
  }
  private tutorial(): void {
    const { tut, sim, ctx } = this, ui = ctx.ui; if (ui.helpOpen) { ui.prompt(null); return; }
    if (tut.stage === 1) { ui.prompt(PROMPTS.move); if (tut.moved > 1.5 || sim.p.z < 7.5) tut.stage = 2; return; } if (tut.stage === 2) { ui.prompt(PROMPTS.look); if (tut.looked > 0.5) tut.stage = 3; return; } if (tut.stage === 3) { ui.prompt(PROMPTS.fire); if (tut.hits > 1) { tut.stage = 4; tut.dodge = 0; } return; }
    if (tut.stage === 4) { ui.prompt(tut.dodge ? PROMPTS.dodge : null); if (tut.dodge > 2 || sim.stats.flat > 3) { tut.stage = 5; ctx.save.markSeen('muscle.tut'); } return; }
    const tray = sim.robots.some((r) => r.type === 'bouncer' && r.state !== 'flat' && r.tray > 0 && Math.hypot(r.x - sim.p.x, r.z - sim.p.z) < 9), nag = tray && sim.p.weapon === 'ladle'; this.hud.nag(nag); let say: string | null = null; if (nag && !ctx.save.hasSeen('muscle.pan')) { say = PROMPTS.pan; } else if (sim.p.weapon === 'pan' && tray) ctx.save.markSeen('muscle.pan');
    const far = sim.p.weapon === 'pan' && !tray && sim.robots.some((r) => r.state !== 'flat' && r.state !== 'idle') && !sim.robots.some((r) => r.state !== 'flat' && Math.hypot(r.x - sim.p.x, r.z - sim.p.z) < 3.4); this.farT = far ? this.farT + 1 / 60 : 0; if (this.farT > 1.6 && !ctx.save.hasSeen('muscle.ladle')) { this.toldFar = true; say = PROMPTS.ladle; this.hud.nag(true); } if (this.toldFar && sim.p.weapon === 'ladle') ctx.save.markSeen('muscle.ladle');
    if (sim.p.hp < 45 && !ctx.save.hasSeen('muscle.dinner') && ROOMS[sim.room].dinners.some((_, i) => !sim.eaten.has(sim.room * 10 + i))) say = PROMPTS.dinner; if (sim.eaten.size) ctx.save.markSeen('muscle.dinner'); if (sim.room === 2 && sim.active && !sim.help && sim.turret.state === 'lock' && sim.stats.time > 0 && !ctx.save.hasSeen('muscle.hide')) { say = PROMPTS.hide; this.hideT += 1 / 60; if (this.hideT > 2.5) ctx.save.markSeen('muscle.hide'); } if (sim.boss?.state === 'beaten' && sim.over !== 'win') say = PROMPTS.finish; ui.prompt(say);
  }
  private metSleeper = false; private hideT = 0; private farT = 0; private toldFar = false;
  private guide(dt: number): void {
    const { sim, ctx } = this, napping = sim.room === 2 && sim.help && !sim.hall && !sim.over && sim.turret.state === 'asleep', far = Math.hypot(SLEEPER.x - sim.p.x, SLEEPER.z - sim.p.z); if (napping && far < 5.5) this.metSleeper = true; const g = napping && !this.metSleeper ? { x: SLEEPER.x, z: SLEEPER.z, kind: 'door' as const } : sim.goal(), fighting = sim.active && sim.left > 0 && !(sim.room === 2 && sim.turret.hp > 0 && !sim.help), near = Math.hypot(g.x - sim.p.x, g.z - sim.p.z); this.clearT += dt; this.hud.hp(sim.p.hp); const t = sim.turret; this.hud.count(fighting && sim.room !== 3 ? sim.left : 0, sim.ride > 0 ? 'Going up' : sim.hall ? (sim.open.vault ? 'Through the round door' : 'Have a breather') : sim.room === 2 && sim.active && !sim.help && t.hp > 0 ? 'Stop the turret' : sim.over === 'win' ? 'All served' : sim.room === 3 ? (sim.boss?.state === 'beaten' ? 'Say thank you' : 'See the manager') : sim.room === 1 ? 'Next: security' : napping && !this.metSleeper ? 'Tiptoe past him' : 'To the lift');
    this.hud.bossBar(sim.room === 3 && sim.boss && sim.boss.state !== 'intro' && sim.boss.state !== 'beaten' && !sim.over ? sim.boss.hp / sim.boss.max : sim.room === 2 && sim.active && !sim.help && t.hp > 0 && !sim.hall && t.hp < t.max ? t.hp / t.max : null, sim.room === 3 ? 'HEAD OF GUEST RELATIONS' : 'TURRET');
    const a = wrapAngle(Math.atan2(-(g.x - sim.p.x), -(g.z - sim.p.z)) - sim.p.yaw), lost = Math.abs(a) > 0.75; const show = !sim.over && !ctx.ui.helpOpen && sim.ride <= 0 && !(sim.hall && !sim.open.vault) && (g.kind === 'door' ? near > 2.5 : lost || (g.kind === 'boss' && sim.boss?.state === 'beaten')); this.hud.stick(this.stick); this.hud.update(dt, ctx.camera, ctx.input.width, ctx.input.height, { lock: sim.lock, ready: !!sim.act }, { x: g.x, z: g.z, show });
  }

  // ---- endings ----
  private caught(): void {
    const { ctx } = this; this.settle(); this.later.clear(); ctx.feel.reset(); ctx.ui.prompt(null); ctx.ui.hush(); ctx.ui.closeHelp(); ctx.audio.play('womp', { gain: 0.7 }); ctx.audio.music.intensity = 0.2; this.hud.show(false); this.mess.clear(); this.mess.telegraphCircle(0, 0, 1, -1); this.mess.telegraphLane(0, 0, 0, -1); this.hands.group.visible = false; this.hud = new Hud(ctx.ui, () => {}); this.hudOnly(); this.dinners.group.visible = false; this.mess.update(0, [], [], this.a); this.out = new Outside(ctx, this.world, this.robots, this.hud, this.actor); ctx.feel.flash(0.9, '#24142f', 4);
  }
  /** Speech bubbles without the fighting parts. */
  private hudOnly(): void { for (const s of ['.mu-meter', '.mu-left', '.mu-ret', '.mu-swap', '.mu-stick', '.mu-arrow', '.mu-boss']) this.ctx.ui.layer.querySelectorAll<HTMLElement>(s).forEach((e) => { e.style.display = 'none'; }); }
  private stats(): { label: string; value: string }[] { const s = this.sim.stats; return [{ label: 'Robots flattened', value: String(s.flat) }, { label: 'Compliments paid', value: String(this.compliments) }, { label: 'Things broken', value: String(s.broken) }]; }
  private lost(): void { this.finished = true; const s = this.sim, { ui } = this.ctx, L = OUT.lose; this.ctx.finish({ won: false, cash: Math.round(clamp(30 + s.room * 12 + s.stats.flat, 30, 80)), headline: ui.draw('lh', L.headlines), quip: ui.draw('lq', L.quips), stats: this.stats(), stars: 0 }); }
  private ending(): void {
    const { sim, ctx } = this, t = sim.endT, b = sim.boss; if (!this.won && t >= FINISH_HIT && b) { this.won = true; const dx = -Math.sin(sim.p.yaw), dz = -Math.cos(sim.p.yaw); this.hud.bossBar(null); this.flatten({ t: 'flatten', id: b.id, type: 'boss' as RobotType, x: b.x, z: b.z, dx, dz, by: 'pan' }); b.state = 'flat'; ctx.feel.impact(1.3, 0.5); ctx.feel.freeze(7); ctx.feel.flash(0.38, '#fff2d0', 9); ctx.audio.play('boom', { gain: 1 }); ctx.audio.play('bong', { gain: 1, rate: 0.6 }); this.fx.burst({ kind: 'sprinkle', at: this.a.set(b.x, 1.4, b.z), count: 110, speed: [3, 10], floor: 0.02, linger: 18 }); this.fx.ring(this.a.set(b.x, 0.1, b.z), 6, P.lemon, 0.6); ctx.audio.music.intensity = 1; }
    if (t > 3.1) { // step back and let her take the credit
      const A = this.actor; if (!this.winShot) { this.winShot = t; ctx.feel.reset(); this.hud.show(false); this.hands.group.visible = false; A.root.visible = true; const f = this.flatAt, out = Math.atan2(-f.x, -81 - f.z + 0.01); f.x = clamp(f.x, -8.5, 8.5); f.z = clamp(f.z, -87, -74); A.root.position.set(f.x + Math.sin(out) * 1.7, 0, f.z + Math.cos(out) * 1.7); A.root.rotation.y = out; A.mood = 'happy'; A.play('ladle', { then: 'flex' }); A.boing(-5); ctx.audio.play('fanfare', { gain: 0.7 }); void ctx.ui.sayOne('muscle', 'win', MUSCLE.win); }
      const k = (t - this.winShot) / 4.4, yaw = A.root.rotation.y + lerp(-0.5, 0.35, ease.inOut(clamp(k))), cam = ctx.camera, q = A.root.position, r = lerp(3.5, 3.0, clamp(k)); cam.position.set(clamp(q.x + Math.sin(yaw) * r, -11.3, 11.3), lerp(0.75, 1.15, clamp(k)), clamp(q.z + Math.cos(yaw) * r, -90.2, -70.6)); cam.lookAt(q.x - Math.sin(A.root.rotation.y) * 0.5, 1.15, q.z - Math.cos(A.root.rotation.y) * 0.5); if (cam.fov !== 48) { cam.fov = 48; cam.updateProjectionMatrix(); } A.talk = ctx.audio.voice.level('muscle'); A.update(1 / 60);
      if (k > 1 && !this.finished) { this.finished = true; ctx.save.change((d) => { d.notes[NOTE] = 0; }); const s = sim.stats; ctx.finish({ won: true, cash: Math.round(clamp(170 + s.flat * 2 + s.broken, 170, 300) / 5) * 5, headline: ctx.ui.draw('wh', WON.headlines), quip: ctx.ui.draw('wq', WON.quips), stats: this.stats(), stars: 1 + (s.time < 330 ? 1 : 0) + (s.broken >= 20 ? 1 : 0) }); }
    }
  }

  // ---- for tests and for looking ----
  readonly debug: Record<string, (...args: never[]) => unknown> = {
    state: () => { const s = this.sim; return { room: s.room, hp: Math.round(s.p.hp), left: s.left, over: s.over, hall: s.hall, ride: s.ride, active: s.active, weapon: s.p.weapon, turret: s.turret.state, boss: s.boss ? { hp: s.boss.hp, state: s.boss.state, phase: s.boss.phase } : null, help: s.help, x: s.p.x, z: s.p.z, yaw: s.p.yaw, stats: { ...s.stats }, outside: !!this.out, vault: s.open.vault, vaultSeen: this.world.doorOpen('vault'), offered: this.offered }; },
    win: () => { this.jump(3); const s = this.sim; s.ride = 0; s.p.z = -74; for (let i = 0; i < 4 && !s.boss; i++) s.step(IDLE, this.ctx.tuning); for (let i = 0; i < 90 && !s.boss; i++) s.step(IDLE, this.ctx.tuning); const b = s.boss!; b.hp = 0; b.state = 'beaten'; b.t = 1; b.x = 0; b.z = -82; s.p.x = 0; s.p.z = -79; s.p.yaw = 0; s.p.weapon = 'pan'; this.views(1 / 60); const v = this.robots.view(b.id); if (v) v.armour = [0, 0, 0]; },
    lose: () => { const s = this.sim; s.p.hp = 0; s.over = 'lose'; this.caught(); },
    auto: (on: boolean, tidy = true) => { this.bot = on ? new Bot(new Rng(11), tidy ? TIDY : CLUMSY) : null; }, god: () => { this.sim.p.hp = 1e6; },
    goto: (room: RoomId) => { this.jump(room); }, hall: () => { this.jump(2); }, aim: (x: number, z: number, yaw: number, pitch = 0) => { Object.assign(this.sim.p, { x, z, yaw, pitch, vx: 0, vz: 0 }); }, swap: () => { this.swap = true; },
    /** Stand in a room with its fight running. */
    fight: (room: RoomId) => { this.jump(room); const s = this.sim; s.ride = 0; s.hall = false; s.p.z = room === 0 ? 9.6 : ROOMS[room].enter - 3.2; s.step(IDLE, this.ctx.tuning); },
    place: (type: RobotType, x: number, z: number, state: Robot['state'] = 'chase') => { const s = this.sim as unknown as { spawn(q: unknown): Robot }; const r = s.spawn({ type, at: [x, z], yaw: 0 }); r.state = state; r.cd = 99; r.t = 0; return r.id; }, robot: (id: number) => this.robot(id), sim: () => this.sim,
    look: (x: number, y: number, z: number, tx: number, ty: number, tz: number) => { this.free = true; this.hud.show(false); this.hands.group.visible = false; const c = this.ctx.camera; c.position.set(x, y, z); c.lookAt(tx, ty, tz); }, outside: (x: number, y: number, z: number, tx: number, ty: number, tz: number) => { this.world.force('step'); (this.debug.look as unknown as (...a: number[]) => void)(x, y, z, tx, ty, tz); }, play: () => { this.free = false; this.hud.show(true); this.hands.group.visible = true; },
    tris: () => { const o: string[] = []; this.ctx.scene.traverseVisible((m) => { const k = m as THREE.Mesh; if (!k.isMesh) return; const n = ((k.geometry.index?.count ?? k.geometry.attributes.position.count) / 3) * ((k as THREE.InstancedMesh).count ?? 1); if (n) o.push(`${k.parent?.name ?? ''}/${k.name || k.type} ${Math.round(n)}${k.castShadow ? ' S' : ''}`); }); return o; },
    /** Furniture drawn without a matching box in the rules. */
    strays: () => (['lobby', 'offices', 'security', 'penthouse', 'hall', 'lift1'] as const).flatMap((n) => this.world.set(n).solids.map((b) => [(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2] as const).filter(([x, z]) => !SOLIDS.some((q) => x > q.x0 - 0.05 && x < q.x1 + 0.05 && z > q.z0 - 0.05 && z < q.z1 + 0.05)).map(([x, z]) => `${n} ${x.toFixed(1)},${z.toFixed(1)}`)),
  };
  private jump(room: RoomId): void { this.ctx.ui.closeHelp(); this.ctx.ui.hush(); this.begin(room); }
}
const IDLE: Cmd = { mx: 0, my: 0, lx: 0, ly: 0, swap: false, busy: false };
export default (): GameModule => new Raid();
