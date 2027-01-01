import * as THREE from 'three';
import type { GameContext, GameModule } from '../../core/types';
import type { Touch } from '../../core/input';
import type { LoopHandle } from '../../audio/audio';
import { Timeline } from '../../core/timeline';
import { Spring, clamp, damp, dampAngle, ease, lerp, smooth, wrapAngle } from '../../core/math';
import { LightRig } from '../../kit/lighting';
import { Fx } from '../../kit/fx';
import { P } from '../../kit/palette';
import { FIN, drum, join, part, rbox } from '../../kit/geo';
import { toyMaterial } from '../../kit/materials';
import { disposeTree } from '../../core/stage';
import { CRUISE, Sim, stageOf, type Ev } from './sim';
import { Thumb } from './bot';
import { cityMap } from './maps';
import { City } from './city';
import { GATE_AT } from './dress';
import { MOODS, buildSky } from './sky';
import { Clutter } from './clutter';
import { Skids, VanView } from './vanview';
import { Smoke } from './smoke';
import { Mishap, fakeVan } from './mishap';
import { Hud } from './hud';
import { cop, forgetModels, robot } from './models';
import { defineSounds } from './sounds';
import { BACK, DOORLESS, DRIVER, GATE, LAW, OWNER, PROMPTS, RESULT } from './lines';

type Phase = 'intro' | 'chase' | 'ask' | 'away' | 'park' | 'crash' | 'end';
const SAVED = 'driver.checkpoint', SUN = new THREE.Vector3(-34, 11, 20), MOON = new THREE.Vector3(26, 17, -18), REACH = 62;

class Driver implements GameModule {
  private ctx!: GameContext; private rig!: LightRig; private fx = new Fx(['crumb', 'spark', 'puff', 'sprinkle', 'confetti']); private time = new Timeline(); private phase: Phase = 'intro'; private chase: 0 | 1 = 0; private clock = 0; private t = 0;
  private world = new THREE.Group(); private city!: City; private sky!: THREE.Group; private sim!: Sim; private clutter!: Clutter; private van!: VanView; private skids!: Skids; private reek!: Smoke; private cops: THREE.Group[] = []; private rider!: THREE.Mesh; private gates: Array<{ leaf: THREE.Mesh; lamps: THREE.Mesh; open: number; want: number; y: number }> = []; private streaks!: THREE.InstancedMesh;
  // hands
  private steerBy: Touch | null = null; private base = 0; private second: Touch | null = null; private button = false; private offs: Array<() => void> = []; private taught = { steer: 0, drift: 0 };
  // camera
  private yaw = 0; private eye = new THREE.Vector3(); private look = new THREE.Vector3(); private camY = 0; /** How far the camera leans off the wall the van is rubbing along, signed like `d`. */ private hug = 0; private fov = 60; private tilt = 0; private swing = new Spring(0, 0, 46, 10); private low = new Spring(0, 0, 46, 11); private slow = 1; private slowFor = 0; private slowTo = 1;
  private hud!: Hud; private engine: LoopHandle | null = null; private screech: LoopHandle | null = null; private siren: LoopHandle | null = null; private wind: LoopHandle | null = null; private rev = 0.8; private smokeT = 0;
  private sum = { top: 0, knocked: 0, near: 0, laws: 0, stands: 0 }; private asked = false; private driftAsk = 0; private chat = 9; private lawSay = 4; private nextPop = 0; private standsSeen = 0; private mishap: Mishap | null = null; private bot: { on: boolean; mind: Thumb } = { on: false, mind: new Thumb(3, 0.75) }; private paused = false; private ended = false; private next: City | null = null; private copKeep = false;

  // ---- setting up ----
  async mount(ctx: GameContext): Promise<void> {
    this.ctx = ctx; const { scene, save, ui, audio, input } = ctx; defineSounds(audio); this.chase = (save.data.notes[SAVED] ?? 0) >= 1 ? 1 : 0; scene.add(this.world); ctx.camera.near = 0.25; ctx.camera.far = 430; ctx.feel.scale = 1.6;
    Object.assign(ctx.stage.look, { bloom: 0.5, bloomThreshold: 1.35, vignette: 0.34, saturation: 1.1 }); this.city = new City(cityMap(this.chase), ctx.links.active); await this.city.build((k) => ctx.progress(k * 0.7));
    this.van = new VanView(save.data.worn, this.chase === 1); ctx.progress(0.85); scene.add(this.van.root, this.fx.group); this.skids = new Skids(); scene.add(this.skids.mesh); this.reek = new Smoke(this.city.map.mood); scene.add(this.reek.mesh); this.streaks = speedLines(); scene.add(this.streaks); this.hud = new Hud(ctx, (on) => { this.button = on; }); this.stageSet();
    this.offs.push(input.on('down', (t) => this.down(t)), input.on('up', (t) => this.up(t))); this.engine = audio.loop('engine'); this.screech = audio.loop('screech'); this.siren = audio.loop('siren'); this.wind = audio.loop('wind'); audio.prepare(['standHit', 'bump', 'knock', 'wood', 'doorOff', 'boostOn', 'plop', 'crunch', 'smash', 'splat']); this.fx.group.children.forEach((m) => { m.castShadow = false; }); this.fx.warm(); this.clutter.warm(); this.enter(); ui.prompt(null);
  }
  /** Fill the world with one chase. */
  private stageSet(): void {
    const { ctx } = this, map = this.city.map, mood = MOODS[map.mood], night = map.mood === 'night'; this.rig?.dispose(); this.rig = new LightRig(ctx.scene, ctx.stage, mood, 1536); Object.assign(ctx.stage.look, { exposure: night ? 1.14 : 1.02, bloom: night ? 0.62 : 0.46 });
    this.sky = buildSky(map.mood, night ? MOON : SUN); this.sim = new Sim(this.chase, ctx.links.active, ctx.rng.int(1, 9999), ctx.tuning); this.clutter = new Clutter(this.sim, this.fx); this.world.add(this.city.group, this.sky, this.clutter.group); this.van.mend(); this.reek.mood(map.mood); this.bot.mind = new Thumb(3, this.bot.mind.skill); this.cops = this.sim.cops.map((c) => { const g = new THREE.Group(), m = new THREE.Mesh(cop(c.kind), toyMaterial()); m.castShadow = true; g.add(m); g.userData.kind = c.kind; this.world.add(g); return g; }); this.rider = new THREE.Mesh(robot({ hat: 'cap', body: P.white, trim: P.glaze, up: true }), toyMaterial()); this.rider.castShadow = true; this.rider.visible = this.chase === 1; this.world.add(this.rider);
    const p = this.city.parking(), M = map.main, spot = M.spot(p.s, p.d); for (const [x, k, c] of [[5.5, 'mini', 1], [-5.4, 'van', 3]] as const) this.clutter.parked.push({ kind: k, x: spot.x + Math.cos(spot.h) * x, y: spot.y + 0.14, z: spot.z - Math.sin(spot.h) * x, h: spot.h, color: c }); this.makeGates();
  }
  private makeGates(): void {
    const c = this.city.map.cuts[0], L = c.path.length, leaf = (): THREE.BufferGeometry => { const a: THREE.BufferGeometry[] = []; for (let i = 0; i < 12; i++) a.push(part(rbox(0.16, 0.5, 14.4, 0.05, 1), i < 2 ? P.ink : i % 2 ? '#e0664a' : P.tomato, FIN.vinyl, { at: [0, 0.26 + i * 0.5, 0] })); for (let i = 0; i < 9; i++) a.push(part(rbox(0.18, 1.3, 0.55, 0.04, 1), P.mustard, FIN.vinyl, { at: [0, 0.55, -6.4 + i * 1.6], rot: [0.5, 0, 0] })); a.push(part(rbox(0.2, 1.9, 1.9, 0.5, 2), P.mustard, FIN.brass, { at: [-0.1, 3.1, 0] }), part(drum(0.34, 0.24, 0.05, 16), P.ink, FIN.vinyl, { at: [-0.16, 3.3, 0], rot: [0, 0, Math.PI / 2] }), part(rbox(0.24, 0.8, 0.26, 0.05, 1), P.ink, FIN.vinyl, { at: [-0.16, 2.85, 0] })); return join(a); }, lamp = (): THREE.BufferGeometry => join([-1, 1].flatMap((s) => [part(drum(0.5, 0.5, 0.12, 14), '#ff8a1f', FIN.glow, { at: [-0.9, 7.2, s * 8.2], rot: [0, 0, 0] }), part(drum(0.6, 0.16, 0.04, 14), P.ink, FIN.vinyl, { at: [-0.9, 6.9, s * 8.2] })]));
    this.gates = [GATE_AT + 0.5, L - GATE_AT - 0.5].map((s, i) => { const q = c.path.spot(s, 0), g = new THREE.Group(), m = new THREE.Mesh(leaf(), toyMaterial()), l = new THREE.Mesh(lamp(), toyMaterial()); m.castShadow = true; g.position.set(q.x, q.y, q.z); g.rotation.y = q.h + (i ? Math.PI : 0); g.add(m, l); this.world.add(g); return { leaf: m, lamps: l, open: 0, want: 0, y: q.y }; });
  }
  /** Cameras, sirens, action. */
  private enter(silent = false): void {
    const { ui } = this.ctx; this.phase = 'intro'; this.cine = null; this.t = 0; this.swing.snap(Math.PI * 0.86); this.low.snap(1); this.hud.show(false); this.slow = 1; this.slowFor = 0; this.chat = 13; this.lawSay = 1.1; this.standsSeen = 0; const S = this.sim; S.gap = 15; S.van.v = 18; this.yaw = S.van.vh; this.camY = S.van.y; this.place(1 / 60, 1);
    if (silent) return; this.time.after(0.35, () => void ui.sayOne('driver', `dr.start${this.chase}`, this.chase ? DRIVER.night : DRIVER.start)); this.ctx.audio.play('squeal', { gain: 0.45 }); this.ctx.audio.play('honk', { gain: 0.3, delay: 0.5 });
  }
  private down(t: Touch): void { if (this.phase === 'crash' || this.phase === 'park' || this.phase === 'away') { if (this.t > 0.7) this.skip(); return; } if (!this.steerBy) { this.steerBy = t; this.base = t.x; } else if (!this.second) this.second = t; }
  private up(t: Touch): void { if (t === this.steerBy) { this.steerBy = null; if (this.second && !t.cancelled) { /* the drifting thumb stays a drifting thumb */ } } if (t === this.second) this.second = null; }
  private get hands(): { steer: number; drift: boolean } {
    const t = this.steerBy; let steer = 0; if (t) { const dx = t.x - this.base; if (Math.abs(dx) > REACH + 14) this.base = t.x - Math.sign(dx) * (REACH + 14); const k = clamp(Math.abs(t.x - this.base) / REACH); steer = Math.sign(t.x - this.base) * (k < 0.06 ? 0 : ((k - 0.06) / 0.94) ** 1.12); } return { steer, drift: this.button || !!this.second };
  }

  // ---- every step ----
  update(dt: number): void {
    this.clock += dt; this.t += dt; this.time.update(dt); if (this.slowFor > 0) { this.slowFor -= dt; this.slow = damp(this.slow, this.slowTo, 30, dt); } else this.slow = damp(this.slow, 1, 5.5, dt); if (this.slow > 0.985) this.slow = 1;
    if (this.bot.on) this.botStep(); if (this.phase === 'ask') { this.shake(dt); return; } if (this.phase === 'crash') return this.crashing(dt); if (this.phase === 'park') return this.parking(dt); if (this.phase === 'away') return this.departing(dt); if (this.phase === 'end') return this.loiter(dt);
    const S = this.sim, v = S.van, h = this.hands, sd = dt * this.slow; S.step(sd, this.phase === 'intro' ? { steer: h.steer * 0.5, drift: false } : this.cine ? { steer: 0, drift: S.van.drifting } : h); this.hear(); if (this.phase !== 'intro' && this.phase !== 'chase') return;
    if (this.phase === 'intro') { S.gap = Math.max(S.gap, 15 + this.t * 17); if (this.t > 0.75) { this.swing.target = 0; this.low.target = 0; } if (this.t > 1.9) { this.phase = 'chase'; this.hud.show(true); this.ctx.ui.toast(this.chase ? 'Lose them for good!' : 'Lose the law!', 2.2); this.teach('steer'); } }
    this.lessons(dt); this.clutter.eye.copy(this.ctx.camera.position); this.clutter.update(sd); this.van.update(sd, v, this.clutter); this.law(sd); this.gateWork(dt); this.smoke(sd); this.place(dt); this.chatter(dt); this.noise(dt); this.hud.update(dt, S.gap, S.prog / S.map.finish, stageOf(v.hp), clamp(v.charge / 1.25), v.drifting, this.steerBy ? this.steerBy.x : null, this.steerBy?.y ?? 0, this.base);
  }
  always(dt: number): void { const sd = this.phase === 'ask' ? 0 : dt * (this.ctx.feel.freezeFrames > 0 ? 0.12 : this.slow); this.fx.update(sd); this.reek?.update(sd, this.ctx.camera.position); }

  // ---- what just happened ----
  private hear(): void {
    const { audio, feel, ui, rng } = this.ctx, S = this.sim, v = S.van, list = S.events.splice(0); for (const e of list) switch (e.type) {
      case 'smash': { const k = e.thing.kind; this.clutter.smash(e.thing, e.vx, e.vz); const big = ['fruit', 'cake', 'glass', 'table', 'fish', 'duck', 'ring', 'statue'].includes(k); audio.play(k === 'glass' ? 'smash' : k === 'cake' || k === 'fruit' || k === 'fish' ? 'splat' : k === 'duck' ? 'boing' : k === 'statue' || k === 'hydrant' || k === 'bin' ? 'clang' : ['crate', 'chair', 'table', 'board'].includes(k) ? 'wood' : 'knock', { gain: big ? 0.6 : 0.42, rate: rng.range(0.9, 1.15) }); feel.shake(big ? 0.2 : 0.07); if (big) { feel.kick(-0.5, rng.range(-0.5, 0.5)); this.van.bob.kick(1.2); if (k === 'cake' || k === 'glass') feel.freeze(3); } break; }
      case 'stand': this.doughnuts(e); break;
      case 'car': this.clutter.car(e.car, e.vx, e.vz, e.speed); audio.play('crunch', { gain: 0.9 }); audio.play('honk', { gain: 0.35, delay: 0.12, rate: 1.2 }); feel.freeze(4); feel.shake(0.5); feel.kick(-1.6, 0, 0.1); feel.punch(-3); this.van.bob.kick(3); if (rng.chance(0.6)) this.say('car', DRIVER.car); break;
      case 'solid': audio.play('bump', { gain: 0.9 }); audio.play('clang', { gain: 0.35, rate: 0.7 }); feel.freeze(3); feel.shake(0.42); feel.kick(-1.2, 0, 0.14); this.fx.burst({ kind: 'spark', at: V.set(e.x, v.y + 0.7, e.z).clone(), count: 22, dir: new THREE.Vector3(e.nx, 0.6, e.nz) }); this.van.roll.kick(rng.sign() * 2.4); if (rng.chance(0.5)) this.say('wall', DRIVER.wall); break;
      case 'wall': audio.play('bump', { gain: clamp(e.speed / 9) * 0.8 }); feel.shake(clamp(e.speed / 20) * 0.6); feel.kick(-0.5, -e.side * 0.8); this.fx.burst({ kind: 'spark', at: V.set(e.x, v.y + 0.6, e.z).clone(), count: 14, dir: new THREE.Vector3(Math.cos(v.vh), 0.5, -Math.sin(v.vh)) }); this.van.roll.kick(-e.side * 2); if (e.speed > 6 && rng.chance(0.35)) this.say('wall', DRIVER.wall); break;
      case 'scrape': this.fx.burst({ kind: 'spark', at: V.set(e.x, v.y + 0.5, e.z).clone(), count: 3, dir: new THREE.Vector3(-Math.cos(v.vh), 0.5, Math.sin(v.vh)), speed: [4, 9] }); break;
      case 'near': this.hud.pop('Near miss'); audio.play('whoosh', { gain: 0.55, rate: 1.2 }); if (rng.chance(0.4)) this.say('near', DRIVER.near); break;
      case 'leap': this.clutter.startle(e.thing); if (rng.chance(0.25)) audio.play('servo', { gain: 0.25, rate: rng.range(1.3, 1.8) }); break;
      case 'driftOn': audio.play('whoosh', { gain: 0.25, rate: 0.8 }); this.taught.drift = Math.max(this.taught.drift, 1); break;
      case 'driftOff': if (e.boost > 0) { audio.play('boostOn', { gain: 0.35 + e.boost * 0.45, rate: 0.9 + e.boost * 0.25 }); feel.punch(4 + e.boost * 5); feel.kick(0.5, 0, 0.16 * e.boost); this.van.pitch.kick(1.6); this.flame(e.boost); if (e.boost > 0.9) { this.hud.pop('Full boost'); if (rng.chance(0.45)) this.say('drift', DRIVER.drift); } } break;
      case 'jump': audio.play('whoosh', { gain: 0.6, rate: 0.7 }); this.van.pitch.kick(1); if (rng.chance(0.6)) this.say('jump', DRIVER.jump); break;
      case 'land': audio.play('thud', { gain: 0.8 }); feel.shake(0.3); feel.kick(-1.2); this.van.bob.kick(-3.6); if (e.air > 0.5) this.hud.pop('Airborne'); for (const s of [1, -1] as const) this.reek.cough(this.van.tyre(s, v, V), Math.cos(v.vh) * v.v * 0.6, 0.5, -Math.sin(v.vh) * v.v * 0.6, 6, 1); break;
      case 'hurt': this.van.shed(e.to, this.clutter, this.world, v); audio.play('doorOff', { gain: 0.8 }); feel.shake(0.2); if (e.to === 2 || e.to === 3) this.time.after(1, () => { const [who, text] = rng.pick(DOORLESS); void ui.say(who, text); }); break;
      case 'recover': audio.play('boing', { gain: 0.5 }); this.van.bob.kick(4); this.say('recover', DRIVER.recover); break;
      case 'gain': if (e.why !== 'Near miss' && e.why !== 'Doughnuts' && e.metres >= 4 && this.clock > this.nextPop && e.why !== 'Drift' && e.why !== 'Flight') { this.nextPop = this.clock + 1; this.hud.pop(e.why); } break;
      case 'lunge': this.hud.hail(ui.draw('dr.lunge', LAW.lunge)); audio.play('honk', { gain: 0.3, rate: 1.5 }); break;
      case 'ram': audio.play('bump', { gain: 0.8 }); feel.shake(0.35); feel.kick(-0.6, e.side * 1.4); this.van.roll.kick(-e.side * 3); break;
      case 'shunt': audio.play('crunch', { gain: 0.7 }); audio.play('fall', { gain: 0.3, delay: 0.1 }); feel.freeze(4); feel.shake(0.3); this.fx.burst({ kind: 'spark', at: new THREE.Vector3(e.cop.x, e.cop.y + 0.8, e.cop.z), count: 22 }); this.time.after(0.3, () => this.hud.hail(ui.draw('dr.shunt', LAW.shunt))); break;
      case 'gateShut': break; case 'closing': this.lawSay = 12; this.time.after(1.2, () => this.hud.hail(ui.draw('dr.detour', LAW.detour))); audio.play('honk', { gain: 0.25, rate: 1.3 }); break; case 'cutIn': if (S.map.cuts[e.cut].gate) this.time.after(0.5, () => void ui.say('safecracker', GATE.through[this.chase], { urgent: true })); break; case 'cutOut': break;
      case 'garage': audio.play('boostOn', { gain: 0.9 }); audio.play('fanfare', { gain: 0.4, delay: 0.1 }); feel.punch(9); feel.flash(0.28, '#ffe9b0', 5); this.fx.burst({ kind: 'confetti', at: new THREE.Vector3(v.x + Math.cos(v.vh) * 12, v.y + 4, v.z - Math.sin(v.vh) * 12), count: 130, speed: [3, 11], size: [0.1, 0.22] }); this.van.mend(stageOf(v.hp)); ui.toast(this.chase ? 'Secret garage: four hundred Barnabys' : 'Secret garage: ducks, mostly'); break;
      case 'boxing': this.hud.hail(ui.draw('dr.box', LAW.box)); this.teach('box'); this.say('boxed', DRIVER.boxed, 0.7); break; case 'free': ui.prompt(null); this.say('free', DRIVER.free, 0.8); break;
      case 'won': this.escaped(); return; case 'lost': this.crash(); return;
    }
  }
  /** The big moment. Wind-up is the drift itself; this is everything after contact. */
  private doughnuts(e: Extract<Ev, { type: 'stand' }>): void {
    const { audio, feel, ui } = this.ctx, v = this.sim.van, n = this.standsSeen++, first = n === 0, full = n < 2, side = Math.sign((e.thing.x - v.x) * Math.sin(v.vh) + (e.thing.z - v.z) * Math.cos(v.vh)) || 1; this.clutter.stand(e.thing, e.vx, e.vz); audio.play('standHit', { gain: 1 }); audio.play('squeal', { gain: 0.35, rate: 1.1 }); feel.freeze(6); feel.shake(0.5); feel.kick(-2, -side * 1.2, 0.16, side); feel.punch(-4); feel.flash(0.22, '#ffd0e4', 9); this.van.bob.kick(4.5); this.van.roll.kick(-side * 2.6); this.van.garnish(); this.hud.pop('Doughnuts!', true);
    if (full) { // one beat on impact, then cut to the far side of the stall, then to the man himself
      const M = this.sim.path, t = e.thing, q = M.project(t.x, t.z, v.s, 20), c = M.spot(q.s + 7.4, q.d - side * 3.9), l = M.spot(q.s + 0.9, q.d - side * 1.3), o = this.clutter.owner.position, C = Math.cos(t.h), K = -Math.sin(t.h), up = new THREE.Vector3(0, 1, 0); v.ghost = Math.max(v.ghost, 2);
      this.cine = { t: -0.1, shots: [{ dur: 0.92, slow: 0.27, from: new THREE.Vector3(c.x, c.y + 0.95, c.z), to: new THREE.Vector3(l.x, l.y + 1.9, l.z), move: new THREE.Vector3(Math.cos(v.vh), 0.5, -Math.sin(v.vh)), fov: [56, 46] }] }; if (first) this.cine.shots.push({ dur: 1.15, slow: 0.3, from: new THREE.Vector3(o.x + C * 3.1 + K * 0.9, o.y + 1.35, o.z + K * 3.1 - C * 0.9), to: o.clone().addScaledVector(up, 1.15), move: new THREE.Vector3(-C * 0.5, 0, -K * 0.5), fov: [44, 38] }); this.slowTo = 0.2; this.slowFor = 0.1; this.hud.show(false);
    } else { this.slowTo = 0.36; this.slowFor = 0.34; this.low.target = -0.9; this.time.after(0.7, () => { this.low.target = 0; }); } this.slow = this.slowTo; this.time.after(0.34, () => audio.play('plop', { gain: 0.7 })); this.time.after(first ? 1.02 : 0.3, () => this.hud.hail(first ? OWNER[0] : ui.draw('dr.owner', OWNER), { who: 'Stall owner' })); this.time.after(2.2, () => { if (this.ctx.rng.chance(0.6)) this.say('stand', DRIVER.stand); });
  }
  private say(key: string, lines: readonly string[], chance = 1): void { const { ui, rng } = this.ctx; if (ui.speaking || !rng.chance(chance) || this.chat < 3) return; this.chat = 11; void ui.sayOne('driver', `dr.${key}`, lines); }
  private chatter(dt: number): void {
    const { ui, rng } = this.ctx; this.chat -= dt; this.lawSay -= dt; if (this.chat <= 0 && !ui.speaking) { this.chat = rng.range(16, 24); const [who, text] = JSON.parse(ui.draw('dr.back', BACK.map((b) => JSON.stringify(b)))) as (typeof BACK)[number]; void ui.say(who, text); } if (this.lawSay <= 0 && !this.cine) { this.lawSay = rng.range(10, 15); if (this.t < 4 && this.phase === 'intro') this.hud.hail(ui.draw('dr.law.start', LAW.start)); else if (this.sim.gap < 75 && !this.ctx.audio.voice.who) this.hud.hail(ui.draw('dr.law', LAW.chase)); }
    const d = this.van.driver; d.talk = Math.max(d.talk, this.ctx.audio.voice.level('driver')); d.mood = this.sim.van.drifting ? 'happy' : this.sim.gap < 7 ? 'shock' : 'smug'; for (const a of this.van.crew) a.root.visible = this.van.stage >= 2 && !this.cine; for (const a of this.van.crew) a.talk = Math.max(a.talk, this.ctx.audio.voice.level(a.id));
  }

  // ---- teaching ----
  private teach(k: 'steer' | 'drift' | 'release' | 'box'): void { const { save, ui } = this.ctx; if (k !== 'box' && save.hasSeen(`driver.${k}`)) return; ui.prompt(PROMPTS[k]); }
  private learned(k: string): void { const { save, ui } = this.ctx; if (!save.hasSeen(`driver.${k}`)) save.markSeen(`driver.${k}`); ui.prompt(null); }
  private lessons(dt: number): void {
    const { save } = this.ctx, S = this.sim, v = S.van; if (this.phase !== 'chase') return; if (this.cine) { this.ctx.ui.prompt(null); return; } if (!save.hasSeen('driver.steer')) { this.teach('steer'); if (Math.abs(v.steer) > 0.25) this.taught.steer += dt; if (this.taught.steer > 0.5) this.learned('steer'); return; }
    if (!save.hasSeen('driver.drift')) { if (v.drifting) { this.learned('drift'); this.teach('release'); } else if (Math.abs(S.path.at(v.s + 26).k) > 0.012) this.teach('drift'); if ((this.driftAsk += dt) > 22) this.learned('drift'); } else if (!save.hasSeen('driver.release')) { if (v.boost > 0.2) this.learned('release'); else if (v.drifting) this.teach('release'); }
  }

  // ---- the law, drawn ----
  private law(dt: number): void {
    const S = this.sim, flash = Math.sin(this.clock * 17) > 0; S.cops.forEach((c, i) => { const g = this.cops[i], behind = S.prog - c.s; g.visible = c.mode !== 'away' && behind < 130 && behind > -30; if (!g.visible) return; const roller = c.kind === 'roller'; g.position.set(c.x, c.y + (roller ? 2.05 : 0.02 + Math.abs(Math.sin(this.clock * 15 + i)) * 0.05), c.z); g.rotation.set(0, c.h, 0); if (roller) { const m = g.children[0]; m.rotation.z -= (CRUISE * dt) / 2.05; this.rider.visible = true; this.rider.position.set(c.x, c.y + 4.05 + Math.abs(Math.sin(this.clock * 9)) * 0.16, c.z); this.rider.rotation.set(0, c.h, Math.sin(this.clock * 9) * 0.16); } else { g.rotation.z = Math.sin(this.clock * 11 + i) * 0.02; g.scale.setScalar(flash && c.kind === 'siren' ? 1.015 : 1); } }); if (!S.cops.some((c, i) => c.kind === 'roller' && this.cops[i].visible)) this.rider.visible = false;
  }

  // ---- the gate ----
  private gateWork(dt: number): void {
    const { ui, links } = this.ctx, S = this.sim, c = S.map.cuts[0], to = c.a - S.prog, here = S.van.road <= 1 && to < 150 && S.prog < c.b + 30; this.gates.forEach((g, i) => { g.leaf.parent!.visible = here && (i === 0 ? S.prog < c.b - 40 : S.prog > c.a + 20 || S.van.road === 1); if (S.help) g.want = i === 0 ? (to < 50 ? 1 : 0) : S.van.road === 1 || S.prog > c.a + 40 ? 1 : 0; if (g.want > g.open) { if (g.open === 0) this.ctx.audio.play('gateUp', { gain: i ? 0.4 : 0.8 }); g.open = Math.min(1, g.open + dt / (i ? 0.7 : 1.5)); } g.leaf.position.y = smooth(g.open) * 5.75; g.leaf.scale.y = 1 - smooth(g.open) * 0.86; g.leaf.position.x = Math.sin(this.clock * 60) * 0.02 * (g.open > 0 && g.open < 1 ? 1 : 0); const on = Math.sin(this.clock * (S.help ? 14 : 8)) > 0; g.lamps.scale.set(1, 1, 1); (g.lamps.material as THREE.Material).visible = true; g.lamps.visible = on || g.open > 0.98; });
    if (!S.help && !this.asked && to < 92 && to > 40 && this.phase === 'chase') this.ask(); if (S.help && !this.asked && to < 84 && to > 0) { this.asked = true; ui.toast('Garage opening'); void ui.sayOne('safecracker', 'active', links.link!.active, { urgent: true }); }
  }
  /** Everything stops while the player reads. */
  private ask(): void {
    const { ui, links, audio } = this.ctx, l = links.link!; this.asked = true; if (this.phase !== 'chase') return; this.phase = 'ask'; this.t = 0; this.steerBy = this.second = null; this.button = false; this.hud.show(false); this.hud.hushBot(); this.hud.dark(); ui.prompt(null); this.quiet(); audio.play('squeal', { gain: 0.4 }); void ui.sayOne(l.from, 'offer', l.offer, { urgent: true }); this.time.after(0.55, () => ui.help(l, () => { void ui.sayOne('safecracker', 'dr.long', GATE.long, { urgent: true }); this.resumeChase(); }));
  }
  private resumeChase(): void { this.phase = 'chase'; this.hud.show(true); this.slow = 0.15; this.slowTo = 0.6; this.slowFor = 0.5; this.ctx.ui.toast('Left, and around'.replace('Left', this.chase ? 'Right' : 'Left')); this.ctx.audio.play('honk', { gain: 0.3 }); }
  /** A hovering look at the gate while the card is up. */
  private shake(dt: number): void { const c = this.sim.map.cuts[0], g = c.path.spot(GATE_AT, 0), cam = this.ctx.camera, v = this.sim.van, k = smooth(clamp(this.t / 1.1)), e = c.path.spot(GATE_AT - 21, 1.5); this.gates.forEach((q) => { q.lamps.visible = Math.sin(this.t * 8) > 0; }); V.copy(this.eye).lerp(W.set(e.x, e.y + 2.6, e.z), k); cam.position.copy(V); W.copy(this.look).lerp(V.set(g.x, g.y + 5.6, g.z), k); cam.fov = lerp(this.fov, 62, k); cam.updateProjectionMatrix(); cam.lookAt(W); this.sky.position.copy(cam.position); this.city.show(v.road, v.s, Math.max(this.sim.prog, c.a - 60)); this.rig.follow(g.x, g.y, g.z); this.van.driver.update(dt); }

  // ---- rubber and smoke ----
  private smoke(dt: number): void {
    const v = this.sim.van, slide = v.drifting || v.boost > 0.35, mark = (v.drifting || Math.abs(v.slip) > 0.22) && v.air <= 0; for (const [i, s] of [[0, 1], [1, -1]] as const) { const at = this.van.tyre(s, v, V); at.y = v.y + 0.028; this.skids.lay(i as 0 | 1, mark ? at : null); } const k = clamp(v.charge / 1.25), hot = k > 0.95; for (const [i, s] of [[0, 1], [1, -1]] as const) this.reek.lay(i, slide && v.air <= 0 ? this.van.tyre(s, v, V) : null, v, v.drifting ? k : clamp(v.boost)); this.smokeT -= dt; if (slide && v.air <= 0 && this.smokeT <= 0) { this.smokeT = 0.028; if (k > 0.35) this.fx.burst({ kind: 'spark', at: this.van.tyre(this.ctx.rng.sign() as 1 | -1, v, new THREE.Vector3()), count: 1, colors: hot ? [P.glaze] : [P.lemon], dir: new THREE.Vector3(-Math.cos(v.h), 0.7, Math.sin(v.h)), speed: [3, 8] }); }
  }
  private flame(k: number): void { const v = this.sim.van, at = new THREE.Vector3(v.x - Math.cos(v.h) * 2.3, v.y + 0.5, v.z + Math.sin(v.h) * 2.3), dir = new THREE.Vector3(-Math.cos(v.h), 0.15, Math.sin(v.h)); this.fx.burst({ kind: 'spark', at, count: Math.round(10 + k * 26), dir, spread: 0.35, speed: [6, 16], size: [0.05, 0.1], colors: [P.lemon, P.glaze, P.mustard] }); this.reek.cough(at, dir.x * 5 + Math.cos(v.vh) * v.v * 0.6, 0.6, dir.z * 5 - Math.sin(v.vh) * v.v * 0.6, 9, 1.1); }

  // ---- camera ----
  private place(dt: number, snap = 0): void {
    const S = this.sim, v = S.van, cam = this.ctx.camera, path = S.path, k = clamp(v.v / CRUISE, 0.3, 1.6), f = path.at(v.s + 11), head = f.h - v.rel * 0.35; this.swing.step(dt); this.low.step(dt); if (snap) this.yaw = head; this.yaw = dampAngle(this.yaw, head + clamp(-v.slip * 0.16, -0.12, 0.12), 4.6, dt); this.camY = snap || Math.abs(this.camY - v.y) > 8 ? v.y : damp(this.camY, v.y, v.air > 0 ? 2.5 : 7, dt);
    const a = this.yaw + this.swing.x, boxed = clamp((9 - S.gap) / 7), dist = 7.5 + (k - 1) * 1.4 + boxed * 2.2 - this.low.x * 0.7, up = 3.35 + boxed * 0.7 - this.low.x * 1.35; this.eye.set(v.x - Math.cos(a) * dist, this.camY + up, v.z + Math.sin(a) * dist);
    const here = path.at(v.s), hug = v.road === 1 || Math.abs(this.swing.x) > 0.5 ? 0 : smooth(clamp((6.4 - here.w + Math.abs(v.d)) / 3.4)) * Math.sign(v.d); this.hug = snap ? hug : damp(this.hug, hug, 4, dt); const H = Math.abs(this.hug); // near a wall the camera steps out over the road and looks along it
    const q = path.project(this.eye.x, this.eye.z, v.s - 6, 22), g = path.at(Math.max(0, q.s)), room = v.road === 1 ? g.w - 1 : Math.max(1.4, g.w - lerp(3.4, 6.3, H)); if (Math.abs(q.d) > room && q.s > 1) { const p = path.spot(q.s, Math.sign(q.d) * room); this.eye.x = p.x; this.eye.z = p.z; } this.eye.y = Math.max(this.eye.y, g.y + 0.9);
    const turn = Math.abs(this.swing.x) > 0.5 ? clamp((Math.abs(this.swing.x) - 0.5) / 0.7) : 0, ahead = lerp(9.5, 1.5, turn), side = this.van.root; void side; W.set(v.x + Math.cos(this.yaw) * ahead, this.camY + lerp(1.35, 1.1, turn) + v.up * 0.3, v.z - Math.sin(this.yaw) * ahead); W.x -= Math.sin(f.h) * this.hug * 2.4; W.z -= Math.cos(f.h) * this.hug * 2.4; this.look.copy(W); cam.position.copy(this.eye); cam.lookAt(W); this.tilt = damp(this.tilt, clamp(-v.slip * 0.045 - v.steer * 0.012, -0.045, 0.045), 5, dt); cam.rotateZ(this.tilt);
    this.fov = damp(this.fov, 56 + clamp(k - 0.7, 0, 0.9) * 20 + (v.boost > 0 ? 6 : 0) - turn * 8, v.boost > 0 ? 8 : 4, dt); cam.fov = this.fov; const cine = this.cine; if (cine) { cine.t += dt; const q = cine.shots[0], u = clamp(cine.t / q.dur); this.slowTo = q.slow; this.slowFor = 0.1; if (cine.t >= 0) { cam.position.copy(q.from).addScaledVector(q.move, u); cam.lookAt(q.to); cam.rotateZ(0.05); cam.fov = lerp(...q.fov, smooth(u)); } if (u >= 1) { cine.shots.shift(); cine.t = 0; if (!cine.shots.length) { this.cine = null; this.yaw = head; this.hud.show(true); } } }
    cam.updateProjectionMatrix(); this.sky.position.copy(cam.position); this.city.show(v.road, v.s, S.prog, turn > 0 || cine ? 90 : 34); this.rig.follow(v.x + Math.cos(this.yaw) * 17, v.y, v.z - Math.sin(this.yaw) * 17); this.lines(dt, k);
  }
  /** A short cutaway, for the one moment that deserves it. */
  private cine: { t: number; shots: Array<{ dur: number; slow: number; from: THREE.Vector3; to: THREE.Vector3; move: THREE.Vector3; fov: [number, number] }> } | null = null;
  private lineT: number[] = Array.from({ length: 18 }, (_, i) => i / 18);
  /** A few streaks at the edges of the picture, only when properly quick. */
  private lines(dt: number, k: number): void { const v = this.sim.van, on = clamp((k - 1.12) / 0.3) * (this.phase === 'chase' ? 1 : 0), cam = this.ctx.camera; this.streaks.visible = on > 0.02; if (!this.streaks.visible) return; this.streaks.position.copy(cam.position); this.streaks.quaternion.copy(cam.quaternion); (this.streaks.material as THREE.MeshBasicMaterial).opacity = on * 0.34; this.lineT.forEach((t, i) => { t += dt * (1.6 + (i % 4) * 0.3); if (t > 1) t -= 1; this.lineT[i] = t; const a = i * 2.4 + 0.35, r = 2.6 + (i % 5) * 0.5; E.set(0, 0, 0); this.streaks.setMatrixAt(i, M.makeTranslation(Math.cos(a) * r * 1.9, Math.sin(a) * r, -24 + t * 26)); }); this.streaks.instanceMatrix.needsUpdate = true; void v; }

  // ---- noise ----
  private noise(dt: number): void {
    const S = this.sim, v = S.van, k = v.v / CRUISE, gear = k < 0.55 ? k / 0.55 : k < 0.95 ? (k - 0.55) / 0.4 : 0.75 + (k - 0.95) * 0.8, want = 0.78 + gear * 0.5 + (v.drifting ? 0.2 + v.charge * 0.16 : 0) + (v.air > 0 ? 0.4 : 0); this.rev = damp(this.rev, want, 5, dt); const s = this.slow; this.engine?.set({ gain: 0.075 + (v.boost > 0 ? 0.03 : 0), rate: this.rev * (0.5 + s * 0.5), cutoff: 260 + k * 190 + (v.boost > 0 ? 300 : 0) }); this.screech?.set({ gain: v.drifting && v.air <= 0 ? 0.075 + Math.min(1, v.charge) * 0.05 : 0, rate: (0.82 + v.charge * 0.24) * (0.5 + s * 0.5) }); this.siren?.set({ gain: clamp((95 - S.gap) / 90) ** 2 * 0.1 + (this.cops[3]?.visible ? 0.02 : 0), rate: 1, cutoff: 700 + clamp(1 - S.gap / 90) * 1800 }); this.wind?.set({ gain: clamp(k - 0.5) * 0.11, rate: 0.8 + k * 0.4 });
  }
  private quiet(): void { for (const l of [this.engine, this.screech, this.siren, this.wind]) l?.set({ gain: 0 }); }

  // ---- getting away ----
  private tally(): void { const S = this.sim, t = this.sum; t.top = Math.max(t.top, S.top); t.knocked += S.knocked; t.near += S.near; t.stands += S.stands; for (const n of S.laws.values()) t.laws += n; }
  private escaped(): void {
    const { ui, audio } = this.ctx; this.tally(); this.phase = 'away'; this.cine = null; this.t = 0; this.copKeep = true; this.hud.show(false); this.hud.dark(); this.hud.hushBot(); ui.prompt(null); this.slow = 1; this.slowFor = 0; this.steerBy = this.second = null; this.button = false; this.swing.snap(0); this.low.snap(0); audio.play('whoosh', { gain: 0.5 }); this.hud.skippable(true); const M = this.sim.map.main, e = this.sim.map.finish;
    if (this.chase === 0) { const say = ui.draw.bind(ui); [0.9, 2.0, 3.0].forEach((t, i) => this.time.after(t, () => this.hud.hail(say('dr.bridge', LAW.bridge), { centre: true, who: ['Siren Car', 'Limousine', 'Golf Cart'][i] }), 'away')); this.next = new City(cityMap(1), this.ctx.links.active); void this.next.build(() => {}, () => new Promise((r) => setTimeout(r, 6))); }
    else { this.time.after(2.85, () => { const q = M.spot(e + 45, 24); audio.play('splash', { gain: 0.9 }); this.ctx.feel.shake(0.25); this.fx.burst({ kind: 'puff', at: new THREE.Vector3(q.x, q.y - 3, q.z), count: 46, dir: new THREE.Vector3(0, 1, 0), spread: 0.5, speed: [7, 16], size: [1, 2.6], life: [0.6, 1.3], gravity: -14, drag: 0.5, colors: [P.sky, P.white] }); }, 'away'); this.time.after(3.0, () => this.hud.hail(ui.draw('dr.sea', LAW.sea), { centre: true }), 'away'); this.time.after(0.4, () => audio.play('fall', { gain: 0.3, delay: 1.6 }), 'away'); }
  }
  /** A fixed camera watches the law not manage it. */
  private departing(dt: number): void {
    const S = this.sim, v = S.van, M = S.map.main, cam = this.ctx.camera, e = S.map.finish, T = this.t, night = this.chase === 1; S.step(dt, { steer: 0, drift: false }); S.events.length = 0; this.clutter.update(dt); this.van.update(dt, v, this.clutter); this.smoke(dt); this.skids.lay(0, null); const at = night ? e + 2 : M.zone('bridge').from - 9;
    S.cops.forEach((c, i) => { const g = this.cops[i]; if (i === 3) { g.visible = false; return; } g.visible = true; if (night && c.kind === 'roller') { const s = at - 34 + T * 27, d = s > e + 6 ? Math.min(40, (s - e - 6) * 0.6) : 0, q = M.spot(s, d), drop = Math.max(0, d - 13.5); g.position.set(q.x, q.y + 2.05 - drop * drop * 0.1, q.z); g.rotation.set(0, q.h - 0.3, 0); g.children[0].rotation.z = -s / 2.05; g.visible = drop < 9; this.rider.visible = g.visible; this.rider.position.set(q.x, g.position.y + 2 + Math.abs(Math.sin(T * 9)) * 0.2 + drop * 0.16, q.z); this.rider.rotation.y = q.h; return; } const k = ease.out(clamp(T / (0.9 + i * 0.14))), d = [-3.1, 3.1, 0.2][i], s = lerp(at - 46 - i * 7, at - [0, 0.6, 9][i], k), q = M.spot(s, d); g.position.set(q.x, q.y, q.z); g.rotation.set(0, q.h + (i < 2 ? -Math.sign(d) * 0.16 : 0), Math.sin(T * 8 + i) * 0.012); const nod = Math.max(0, Math.sin(T * 5 - i * 2.1)); g.rotation.z += k > 0.97 && !night ? nod * 0.035 : 0; });
    const F = M.at(at), c = night ? M.spot(at + 15, -5.5) : M.spot(at + 9.5, 1.6), l = night ? M.spot(at + 16 + clamp(T - 0.6, 0, 2.2) * 13, 9) : M.spot(at - 3, 0); cam.position.set(c.x, c.y + (night ? 4.4 : 1.5), c.z); if (!night) cam.position.addScaledVector(W.set(Math.cos(F.h), 0, -Math.sin(F.h)), T * 0.5); V.set(l.x, l.y + (night ? 1.5 : 2.5), l.z); if (this.look.distanceTo(V) > 60 || T < 0.05) this.look.copy(V); this.look.lerp(V, 0.12); cam.fov = night ? 46 : 52; cam.updateProjectionMatrix(); cam.lookAt(this.look); this.sky.position.copy(cam.position); this.city.show(0, at, at, 90, 150); this.rig.follow(l.x, l.y, l.z); this.streaks.visible = false; this.quietish();
    if (T > (night ? 4.9 : 4.3)) this.skip();
  }
  private quietish(): void { this.engine?.set({ gain: 0.03, rate: 0.7 }); this.screech?.set({ gain: 0 }); this.wind?.set({ gain: 0 }); this.siren?.set({ gain: 0.03 }); }
  private skip(): void { if (this.phase === 'away') { this.time.cancel('away'); this.hud.hushBot(); this.hud.skippable(false); if (this.chase === 0) void this.nightfall(); else this.startPark(); } else if (this.phase === 'park') { if (this.t > 2.6) this.win(); } else if (this.phase === 'crash') this.lose(); }
  /** One down. Swap the whole city behind a title card. */
  private async nightfall(): Promise<void> {
    if (this.phase === 'end') return; this.phase = 'end'; const { ctx } = this; ctx.save.change((d) => { d.notes[SAVED] = 1; }); this.quiet(); ctx.audio.play('fanfare', { gain: 0.5 }); const card = this.hud.card('One chase down', 'The law would like a word. Night shift.'), token = (this.token = {}); await this.wait(0.4); if (token !== this.token) return; const old = this.world, city = this.city; while (!this.next || !this.next.ready) { await this.wait(0.05); if (token !== this.token) return; }
    ctx.scene.remove(old); this.clutter.dispose(); disposeTree(old); city.dispose(); this.chase = 1; this.city = this.next; this.next = null; this.world = new THREE.Group(); ctx.scene.add(this.world); this.van.lights(true); this.stageSet(); this.clutter.warm(); this.asked = false; this.enter(true); this.phase = 'end'; await ctx.stage.compile(ctx.scene, ctx.camera); await this.wait(0.9); if (token !== this.token) return; card.classList.remove('on'); setTimeout(() => card.remove(), 350); this.enter();
  }
  private token: object = {};
  private wait(s: number): Promise<void> { return new Promise((r) => this.time.after(s, r)); }
  private loiter(_dt: number): void { /* behind a card */ }

  // ---- the accidental masterpiece ----
  private park = { s0: 0, d0: 0, s: 0, d: 0, h: 0, landed: false, out: false };
  private startPark(): void {
    const { ui, audio } = this.ctx, v = this.sim.van, p = this.city.parking(); this.phase = 'park'; this.t = 0; this.copKeep = false; for (const c of this.cops) c.visible = false; this.rider.visible = false; const f = this.sim.map.main.at(p.s); this.park = { s0: p.s - 44, d0: -2, s: p.s, d: p.d, h: f.h, landed: false, out: false }; v.road = 0; v.drifting = false; audio.play('squeal', { gain: 0.8 }); this.time.after(0.55, () => audio.play('squeal', { gain: 0.7, rate: 0.85 })); this.hud.skippable(false); ui.prompt(null); this.quiet(); this.look.copy(this.van.root.position); this.van.treat.visible = false;
  }
  private parking(dt: number): void {
    const S = this.sim, v = S.van, M = S.map.main, k = this.park, T = this.t, { ui, audio, feel } = this.ctx, u = clamp(T / 1.75), e = 1 - (1 - u) ** 2.3, s = lerp(k.s0, k.s, e), d = lerp(k.d0, k.d, smooth(clamp((u - 0.25) / 0.72))) - Math.sin(u * Math.PI) * 2.4, q = M.spot(s, d); S.time += dt; v.s = s; v.d = d; v.x = q.x; v.z = q.z; v.y = q.y + (Math.abs(d) > 8 ? 0.14 : 0); v.h = q.h + (1 - ease.out(u)) * Math.PI * 4; v.vh = q.h; v.v = u < 1 ? 22 * (1 - u) : 0; v.slip = u < 0.96 ? 0.6 * (1 - u) : 0; v.steer = 0; v.drifting = u < 0.9; v.charge = 1.2; v.air = 0; v.up = 0; v.pitch = 0; v.boost = 0;
    this.clutter.update(dt); this.van.update(dt, v, this.clutter); if (u < 0.97) this.smoke(dt); else { this.skids.lay(0, null); this.skids.lay(1, null); } v.drifting = false;
    if (u >= 1 && !k.landed) { k.landed = true; audio.play('bump', { gain: 0.5 }); audio.play('ding', { gain: 0.6, delay: 0.12 }); feel.shake(0.22); this.van.roll.kick(3.4); this.van.bob.kick(-2); this.time.after(0.25, () => { if (this.van.stage >= 4) this.van.mend(3); audio.play('honk', { gain: 0.3, rate: 1.4 }); }); }
    if (T > 2.35 && !k.out) { k.out = true; const a = this.van.driver, r = a.root, at = M.spot(k.s + 0.6, k.d - 2.3); r.removeFromParent(); r.scale.setScalar(1); r.position.set(at.x, at.y + 0.14, at.z); r.rotation.set(0, at.h + Math.PI / 2 - 0.35 + Math.PI / 2, 0); r.traverse((o) => { o.castShadow = true; }); this.world.add(r); a.mood = 'happy'; a.play('cheer'); a.boing(9); audio.play('fanfare', { gain: 0.7 }); audio.play('pop', { gain: 0.5 }); void ui.sayOne('driver', 'dr.park', DRIVER.park, { urgent: true }); for (const x of [-4, 4]) { const c = M.spot(k.s + x, k.d - 1.5); this.fx.burst({ kind: 'confetti', at: new THREE.Vector3(c.x, c.y + 0.3, c.z), count: 90, dir: new THREE.Vector3(0, 1, 0), spread: 0.45, speed: [5, 12], floor: c.y + 0.16, linger: 3, size: [0.08, 0.17] }); } }
    if (k.out) { const a = this.van.driver; a.talk = Math.max(a.talk, audio.voice.level('driver')); a.update(dt); } const cam = this.ctx.camera, z = smooth(clamp((T - 1.9) / 0.9)), c = M.spot(k.s + lerp(7.5, 3.2, z), k.d - lerp(14.5, 9.2, z)), l = M.spot(k.s + lerp(-3 * (1 - u) * 3, 0.1, u), k.d - lerp(2, 0.4, z)); cam.position.set(c.x, c.y + lerp(3.1, 1.7, z), c.z); V.set(l.x, l.y + lerp(1.7, 2.9, z), l.z); this.look.lerp(V, T < 0.05 ? 1 : 0.16); cam.fov = lerp(52, 47, z); cam.updateProjectionMatrix(); cam.lookAt(this.look); this.sky.position.copy(cam.position); this.city.show(0, k.s, k.s, 90, 120); this.rig.follow(q.x, q.y, q.z); this.streaks.visible = false; if (T > 5.3) this.win();
  }
  private win(): void {
    if (this.ended) return; this.ended = true; const { ctx, sum } = this, r = ctx.rng, hp = this.sim.van.hp, stars = 1 + (hp > 45 ? 1 : 0) + (sum.stands >= 6 ? 1 : 0); ctx.save.change((d) => { d.notes[SAVED] = 0; }); ctx.finish({ won: true, cash: Math.round(clamp(150 + sum.stands * 9 + sum.near * 5 + hp * 0.5, 150, 300)), headline: r.pick(RESULT.win), quip: r.pick(RESULT.winQuip), stars, stats: this.stats() });
  }
  private stats(): Array<{ label: string; value: string }> { const t = this.sum; return [{ label: 'top speed', value: `${Math.round(t.top * 3.6)} km/h` }, { label: 'knocked over', value: String(t.knocked) }, { label: 'near misses', value: String(t.near) }, { label: 'laws broken', value: String(t.laws) }]; }

  // ---- losing, properly ----
  private crash(): void {
    const { ctx } = this; this.tally(); this.phase = 'crash'; this.cine = null; this.t = 0; this.hud.show(false); this.hud.dark(); this.hud.hushBot(); ctx.ui.prompt(null); ctx.ui.hush(); this.quiet(); this.slow = 1; this.slowFor = 0; this.steerBy = this.second = null; this.button = false; ctx.feel.flash(0.5, '#fff0d4', 7); ctx.audio.play('crunch', { gain: 1 }); ctx.feel.freeze(4); this.streaks.visible = false; for (const c of this.cops) c.visible = false; this.rider.visible = false; this.city.group.visible = false; this.van.treat.visible = false; for (const g of this.gates) g.leaf.parent!.visible = false;
    this.skids.lay(0, null); this.skids.lay(1, null); this.skids.mesh.visible = false; const level = Math.min(2, ctx.save.data.losses.driver); this.mishap = new Mishap(ctx, this.fx, this.clutter, this.van, this.hud, this.forced ?? level, this.city.map.mood, new THREE.Vector3(this.sim.van.x, 0, this.sim.van.z + 900), this.sim.van); this.world.add(this.mishap.root);
  }
  private forced: number | null = null;
  private crashing(dt: number): void { const m = this.mishap!, v = this.sim.van, f = m.focus; this.sim.time += dt; v.x = f.x; v.z = f.z; v.vh = 0; this.clutter.update(dt); this.van.update(dt, fakeVan(v), this.clutter); m.update(dt); const c = this.ctx.camera.position; this.sky.position.copy(c); this.sky.children[1].visible = !m.aloft; this.rig.follow(m.focus.x + 3, m.focus.y, m.focus.z); if (m.done) this.lose(); }
  private lose(): void { if (this.ended) return; this.ended = true; const { ctx, sum } = this, r = ctx.rng; ctx.finish({ won: false, cash: Math.round(clamp(30 + this.sim.prog / 60 + sum.stands * 3, 30, 80)), headline: r.pick(RESULT.lose), quip: r.pick(RESULT.loseQuip), stats: this.stats() }); }

  // ---- a robot thumb, for tests ----
  private botStep(): void {
    const i = this.ctx.input; if (this.ctx.ui.helpOpen && this.phase === 'ask' && this.t > 1.5) { (this.ctx.ui.helpOpen.querySelector('[data-act="decline"]') as HTMLElement | null)?.click(); return; } const c = this.phase === 'chase' ? this.bot.mind.think(this.sim, 1 / 60) : { steer: 0, drift: false }; const x = 200, y = 300; if (this.phase !== 'chase') { if (i.touches.has(-7)) i.up(-7, true); if (i.touches.has(-8)) i.up(-8, true); return; } if (!i.touches.has(-7)) i.down(-7, x, y); i.move(-7, this.base + Math.sign(c.steer) * Math.abs(c.steer) ** 0.9 * REACH, y); if (c.drift && !i.touches.has(-8)) i.down(-8, 760, 300); if (!c.drift && i.touches.has(-8)) i.up(-8);
  }
  private jump(s: number, d = 0): void { const S = this.sim; if (this.phase === 'intro' || this.phase === 'ask') { this.phase = 'chase'; this.ctx.ui.closeHelp(); this.hud.show(true); } this.cine = null; this.slow = 1; this.slowFor = 0; this.time.clear(); this.swing.snap(0); this.low.snap(0); S.van.road = 0; S.van.s = s; S.van.d = d; S.van.rel = 0; S.van.v = CRUISE; S.van.steer = 0; S.cars.forEach((c) => { if (c.s < s + 20) c.hit = true; }); S.things.forEach((t) => { t.hit = t.hit && (t.road !== 0 || t.s < s); }); S.step(1 / 600, { steer: 0, drift: false }); S.events.length = 0; S.gap = 40; (S as unknown as { lastProg: number }).lastProg = S.prog; this.place(1 / 60, 1); for (let i = 0; i < 40; i++) this.place(1 / 30); this.law(0.01); this.gateWork(0.001); this.clutter.update(0.001); this.van.update(0.016, S.van, this.clutter); }
  debug = {
    state: () => { const S = this.sim, v = S.van; return { phase: this.phase, chase: this.chase, state: S.state, prog: Math.round(S.prog), finish: S.map.finish, s: v.s, d: v.d, road: v.road, speed: v.v, hp: v.hp, gap: S.gap, box: S.box, drifting: v.drifting, steer: v.steer, charge: v.charge, boost: v.boost, knocked: S.knocked + this.sum.knocked, stands: S.stands, help: S.help, asking: this.phase === 'ask', stage: this.van.stage, slow: this.slow, time: S.time, hands: this.hands, base: this.base }; },
    win: () => { if (this.phase === 'crash') return; this.ctx.ui.closeHelp(); this.time.clear(); this.tally(); this.hud.show(false); this.startPark(); }, lose: (level?: number) => { if (level !== undefined) this.forced = level; this.ctx.ui.closeHelp(); if (this.phase === 'crash') return; this.phase = 'chase'; this.time.clear(); this.crash(); }, auto: (on: boolean, skill = 0.75) => { this.bot.on = on; this.bot.mind = new Thumb(3, skill); if (!on) { this.ctx.input.up(-7, true); this.ctx.input.up(-8, true); } },
    at: (s: number, d = 0) => this.jump(s, d), zone: (tag: string, k = 0) => this.jump(this.sim.map.main.mid(tag, k)), stand: (i = 0) => { const t = this.sim.things.filter((q) => q.kind === 'stand' && q.road === 0)[i]; this.jump(t.s - 24, -Math.sign(t.d) * 2); }, gate: () => this.jump(this.sim.map.cuts[0].a - 105), finish: () => { this.jump(this.sim.map.finish - 20); }, hurt: (n: number) => this.sim.hurt(n), gap: (n: number) => { this.sim.gap = n; }, sim: () => this.sim, hud: (on: boolean) => this.hud.show(on),
    /** How open the view is: the share of the picture's width, at the horizon, with 16 clear metres ahead, and the share of the whole picture that is shopfront within 9. */
    view: () => { const cam = this.ctx.camera, ray = new THREE.Raycaster(), at = new THREE.Vector2(); cam.updateMatrixWorld(); this.city.group.updateMatrixWorld(); let open = 0, near = 0, n = 0; const hit = (x: number, y: number): THREE.Intersection | undefined => { at.set(x, y); ray.setFromCamera(at, cam); return ray.intersectObject(this.city.group, true).find((h) => h.object.visible); }; for (let i = 0; i < 25; i++) { const x = (i + 0.5) / 12.5 - 1, far = new THREE.Vector3(x, 0, 0.5).unproject(cam).sub(cam.position); far.y = 0; far.normalize().multiplyScalar(30).add(cam.position); const q = far.project(cam), h = hit(x, clamp(q.y, -1, 1)); if (!h || h.distance > 16) open++; for (let j = 0; j < 9; j++) { const k = hit(x, (j + 0.5) / 4.5 - 1); n++; if (k && k.distance < 9 && (k.face?.normal.y ?? 1) < 0.7) near++; } } return { open: open / 25, near: near / n }; },
    cam: (x: number, y: number, z: number, lx: number, ly: number, lz: number) => { const v = this.sim.van, c = this.ctx.camera, w = (a: number, b: number): [number, number] => [v.x + Math.cos(v.h) * a + Math.sin(v.h) * b, v.z - Math.sin(v.h) * a + Math.cos(v.h) * b], [px, pz] = w(x, z), [qx, qz] = w(lx, lz); c.position.set(px, v.y + y, pz); c.lookAt(qx, v.y + ly, qz); this.ctx.stage.render(this.ctx.scene, c); },
  } as unknown as Record<string, (...args: never[]) => unknown>;

  pause(): void { this.paused = true; this.quiet(); this.button = false; }
  resume(): void { this.paused = false; }
  unmount(): void { this.token = {}; this.offs.forEach((f) => f()); for (const l of [this.engine, this.screech, this.siren, this.wind]) l?.stop(); this.van?.dispose(); this.clutter?.dispose(); this.city?.dispose(); this.next?.dispose(); this.mishap?.dispose(); this.time.clear(); forgetModels(); void this.paused; void this.copKeep; void wrapAngle; }
}
const V = new THREE.Vector3(), W = new THREE.Vector3(), E = new THREE.Euler(), M = new THREE.Matrix4();
function speedLines(): THREE.InstancedMesh { const g = new THREE.PlaneGeometry(0.022, 5); g.rotateX(Math.PI / 2); const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: P.cream, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), 18); m.frustumCulled = false; m.renderOrder = 5; m.name = 'streaks'; return m; }
export default (): GameModule => new Driver();
