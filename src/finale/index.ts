import * as THREE from 'three';
import type { CrewId, GameContext, GameModule } from '../core/types';
import type { Touch } from '../core/input';
import { LightRig } from '../kit/lighting';
import { Fx } from '../kit/fx';
import { P } from '../kit/palette';
import { drawn } from '../kit/textures';
import { Timeline } from '../core/timeline';
import { ease, lerp, clamp, damp, TAU } from '../core/math';
import { ORDER } from '../core/combination';
import { Set as Garage, SAFE, Steam } from './set';
import { Dial, MARKS, TARGETS, Wheel, swept, type DialEvent, type WheelEvent } from './sim';
import { Cast } from './cast';
import { Bubbles } from './bubbles';
import { Lens, type Shot } from './lens';
import { Party, FLOOR } from './party';
import { Script, type Scene } from './script';
import { SOUNDS } from './sounds';
import { summaryCard } from './card';
import { BICKER, CLAIMS, CLAIM_ORDER, DOOR, HELP, OPENING, PROMPTS, SETTLED, WHEEL, type Said } from './lines';
import type { Move } from './poses';
import './finale.css';

type Mode = 'gather' | 'dial' | 'wheel' | 'door' | 'party' | 'summary';
/** Where they line up to look at the safe. */
const LINE: Record<CrewId, [number, number]> = { muscle: [2.85, 0.35], safecracker: [2.0, 0.05], lookout: [-0.55, 0.45], insideman: [0.3, 0.5], driver: [1.15, 0.55] };
/** Where the one who is helping stands, and how tall a box they need. */
const HELPER: Record<CrewId, { x: number; z: number; yaw: number; y: number; move: Move }> = {
  muscle: { x: -0.1, z: -1.68, yaw: 0.36, y: 0, move: 'finLean' }, safecracker: { x: 0.22, z: -1.52, yaw: 0.5, y: 0.37, move: 'finListen' }, driver: { x: 0.17, z: -1.5, yaw: 0.55, y: 0.15, move: 'finExplain' }, lookout: { x: 0.0, z: -1.5, yaw: 0.3, y: -0.1, move: 'phone' }, insideman: { x: 0.14, z: -1.48, yaw: 0.6, y: -0.07, move: 'finHope' },
};
/** Two more crowd in on the right. The others wait out of sight, so nobody ever crosses in front of the dial. */
const CROWD: Array<[number, number, number]> = [[2.24, -1.5, -0.62], [2.9, -0.95, -0.75]], LEFT: [number, number] = [-1.55, -0.7], RIGHT: [number, number] = [3.3, 0.9];
const AT_DIAL: Shot = { p: [1.02, 1.68, 0.46], t: [1.02, 1.655, -2], fov: 28.5 }, AT_WHEEL: Shot = { p: [1.15, 1.2, 1.2], t: [1.15, 1.0, -2], fov: 29 };

/** The Final Job. Everybody gathers, everybody helps, and the safe opens. */
class Finale implements GameModule {
  private ctx!: GameContext; private garage!: Garage; private cast!: Cast; private say!: Bubbles; private lens!: Lens; private party!: Party; private rig!: LightRig; private spot!: THREE.SpotLight; private readonly fx = new Fx(['spark', 'puff', 'star']); private readonly steam = new Steam(); private readonly time = new Timeline(); private readonly script = new Script(); private readonly dial = new Dial(); private readonly wheel = new Wheel();
  private mode: Mode = 'gather'; private clock = 0; private touch: Touch | null = null; private last = { x: 0, y: 0 }; private hint: HTMLElement | null = null; private bars: HTMLElement | null = null; private helper: CrewId | null = null; private tilt = 0; private press = 0; private bot = false; private botT = 0; private arrowK = 0; private bolts = [0, 0, 0]; private seen = 0; private closing = false; private readonly mood = { key: 1, fill: 1, env: 1 };

  async mount(ctx: GameContext): Promise<void> {
    this.ctx = ctx; const { scene, stage, audio } = ctx, L = stage.look; for (const [n, l] of Object.entries(SOUNDS)) audio.define(n, l); ctx.progress(0.05);
    this.rig = new LightRig(scene, stage, { key: '#ffd7a4', keyPower: 2.3, keyFrom: [-1.6, 6, -4.4], sky: '#8f86d8', ground: '#8a3f66', fill: 0.62, haze: '#2c1838', hazeNear: 7, hazeFar: 26, shadowSize: 4.6, environment: 0.34 }); this.keyFrom(-1.6, 6, 4.4);
    L.exposure = 1.04; L.vignette = 0.5; L.bloom = 0.6; L.saturation = 1.1; L.shadowTint.setRGB(0.9, 0.92, 1.16);
    const white = drawn(8, 8, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 8); }); this.spot = new THREE.SpotLight('#ffe2b0', 0, 30, 0.98, 0.35, 1.0); this.spot.map = white; this.spot.castShadow = true; this.spot.shadow.mapSize.set(1024, 1024); this.spot.shadow.bias = -0.0012; this.spot.shadow.normalBias = 0.03; this.spot.shadow.camera.near = 0.12; this.spot.shadow.autoUpdate = false; this.spot.shadow.needsUpdate = true; this.spot.position.set(SAFE.x + 0.05, 1.34, SAFE.z - 0.98); this.spot.target.position.set(SAFE.x - 0.3, 1.2, 2); scene.add(this.spot, this.spot.target);
    this.garage = new Garage(); await this.garage.build((k) => ctx.progress(0.1 + k * 0.5)); scene.add(this.garage.group); const actors = new THREE.Group(); scene.add(actors, this.fx.group, this.steam.mesh); this.cast = new Cast(ctx, actors); ctx.progress(0.75);
    this.say = new Bubbles(ctx.ui.layer, ctx.camera, audio, () => [stage.width, stage.height]); this.lens = new Lens(ctx.camera); this.party = new Party(ctx, this.garage, this.cast, this.lens, this.say, this.rig, this.spot, white); scene.add(this.party.group); ctx.progress(0.85); await new Promise((r) => setTimeout(r)); this.party.warm(); const names = [...Object.keys(SOUNDS), 'cheer', 'ding', 'star', 'clang', 'pop', 'thud', 'whoosh', 'tap', 'stamp', 'cash', 'tick']; for (let i = 0; i < names.length; i++) { audio.prepare([names[i]]); if (i % 3 === 2) { ctx.progress(0.86 + 0.14 * (i / names.length)); await new Promise((r) => setTimeout(r)); } }
    const { input } = ctx; input.on('tap', () => { if (this.mode === 'gather') this.hurry(); }); input.on('down', (t) => this.down(t)); input.on('move', (t) => this.move(t)); input.on('up', (t) => { if (t === this.touch) { this.touch = null; this.dial.release(); this.wheel.release(); } });
    this.gather(); this.lens.update(0);
  }
  /** Point the one shadow-casting light from somewhere new. */
  private keyFrom(x: number, y: number, z: number): void { this.rig.follow(SAFE.x, 0, 0.1); this.rig.key.position.copy(this.rig.key.target.position).add(new THREE.Vector3(x, y, z)); }
  private line([who, text]: Said, hold = 0.35): number { return this.say.say(this.cast.mouth(who), text, { hold, cls: who === 'safecracker' ? 'loud' : '' }); }
  private tip(text: string | null): void { this.say.floor = text ? 38 : 0; if (this.hint?.textContent === text) return; this.hint?.remove(); this.hint = null; if (text) { const e = document.createElement('div'); e.className = 'fin-hint'; e.textContent = text; this.ctx.ui.layer.append(e); this.hint = e; } }
  private letterbox(on: boolean): void { if (on && !this.bars) { this.bars = document.createElement('div'); this.bars.className = 'fin-bars'; this.ctx.ui.layer.prepend(this.bars); } if (!on) { this.bars?.remove(); this.bars = null; } }

  // ---- 1. everybody gathers ----
  private gather(): void { this.mode = 'gather'; this.garage.front.visible = true; this.letterbox(true); this.script.run(this.opening()); }
  private hurry(): void { if (this.script.hurry()) { this.say.clear(); this.ctx.audio.play('tap', { gain: 0.25 }); } }
  private *opening(): Scene {
    const c = this.cast, { audio } = this.ctx, face = Math.PI; this.keyFrom(-2.4, 6, 3.6); this.lens.cut({ p: [-1.5, 2.5, 3.3], t: [1.25, 1.15, -1.9], fov: 40, drift: [0.1, -0.09, -0.12] });
    c.put('muscle', 3.1, 2.7, face); c.put('safecracker', 2.4, 3.0, face); c.put('driver', -2.5, 0.3, face); c.put('insideman', -3.3, 0.1, face); c.put('lookout', -3.9, 0.9, face); for (const [id, d, s] of [['muscle', 2.5, 'sneak'], ['safecracker', 2.7, 'sneak'], ['driver', 2.5, 'sneak'], ['insideman', 2.3, 'sneak']] as const) c.go(id, LINE[id][0], LINE[id][1] - 0.35, face, d, s, 'finPeer');
    yield 0.9; c.go('lookout', 1.05, -1.42, face, 2.6, 'walk', 'phone'); c.get('lookout').overlay('phone'); yield 1.5; this.line(OPENING[0], 0.9); yield 1.15;
    // the Lookout finds the safe, with the face
    c.put('lookout', 1.05, -1.42, face); audio.play('clang', { gain: 0.7 }); this.ctx.feel.shake(0.28); this.ctx.feel.kick(-0.9); c.get('lookout').boing(-8); c.play('lookout', 'hit', { restart: true, then: 'phone' }); this.tilt = 0.5; this.fx.burst({ kind: 'star', at: new THREE.Vector3(1.05, 1.9, -1.7), count: 7 }); for (const id of ORDER) if (id !== 'lookout') c.get(id).boing(3); yield 0.7; yield this.line(OPENING[1], 0.5); c.go('lookout', ...LINE.lookout, face, 1.1, 'walk', 'phone'); c.get('safecracker').boing(4); c.play('safecracker', 'rant'); yield this.line(OPENING[2], 0.5);
    for (const id of ORDER) { c.put(id, ...LINE[id], face - (LINE[id][0] - SAFE.x) * 0.12); c.play(id, id === 'lookout' ? 'phone' : id === 'safecracker' ? 'rant' : 'idle'); } this.keyFrom(1.4, 4.6, -4.8); this.tip(null);
    for (const id of CLAIM_ORDER) { yield* this.claim(id); }
    this.lens.cut({ p: [1.2, 1.4, -1.86], t: [1.15, 1.34, 0.5], fov: 55, drift: [0, 0, 0.05] }); for (let i = 0; i < BICKER.length; i++) { const [who] = BICKER[i]; c.play(who, who === 'lookout' ? 'phone' : i % 2 ? 'point' : 'rant', { restart: true }); c.get(who).boing(4); c.turn(who, face + (i % 2 ? 0.5 : -0.5)); this.line(BICKER[i], 1.0); yield 0.78 - i * 0.055; } yield 0.7; this.say.clear(); for (const id of ORDER) { c.play(id, id === 'lookout' ? 'phone' : 'idle'); c.turn(id, face); c.get(id).boing(-2); } yield 0.9; c.play('muscle', 'talk'); yield this.line(SETTLED, 0.6); this.toDial(0);
  }
  private *claim(id: CrewId): Scene {
    const c = this.cast, [x, z] = LINE[id], tall = c.get(id).rig.world.head.y + c.get(id).def.build.face.eyeY, reply = CLAIMS[id].reply, side = x > SAFE.x ? -1 : 1, low = (o: CrewId): number => (o === 'lookout' ? 0.3 : 0), moves: Record<CrewId, Move> = { muscle: 'talk', safecracker: 'finShout', lookout: 'phone', insideman: 'flourish', driver: 'point' };
    this.lens.cut({ p: [x + side * 0.42, tall + 0.03 - low(id) * 2, z - 1.72], t: [x + side * 0.2, tall - 0.02 - low(id) * 0.5, z], fov: 35, drift: [side * -0.05, 0, 0.06], roll: side * 0.02 }); c.play(id, moves[id], { restart: true, then: id === 'lookout' ? 'phone' : id === 'safecracker' ? 'rant' : 'talk' }); c.get(id).boing(5); const t = this.line([id, CLAIMS[id].says], 0.45);
    for (const o of ORDER) if (o !== id && o !== 'lookout') c.get(o).lookAt(new THREE.Vector3(x, tall, z)); yield t;
    const [who, text] = reply, [rx, rz] = LINE[who], rt = c.get(who).rig.world.head.y + c.get(who).def.build.face.eyeY, s2 = rx > SAFE.x ? -1 : 1; this.lens.move({ p: [rx + s2 * 0.4, rt + 0.02 - low(who) * 2, rz - 1.78], t: [rx + s2 * 0.18, rt - 0.02 - low(who) * 0.5, rz], fov: 35 }, 0.24, ease.out); this.ctx.audio.play('whoosh', { gain: 0.18, rate: 1.3 }); c.play(who, who === 'lookout' ? 'phone' : who === 'safecracker' ? 'rant' : 'shrug', { restart: true }); yield 0.14; yield this.line([who, text], 0.45); c.look(null);
  }

  // ---- 2. the dial ----
  private toDial(index: number): void {
    const c = this.cast; this.script.stop(); this.say.clear(); this.letterbox(false); this.garage.front.visible = false; this.mode = 'dial'; this.keyFrom(-2.1, 5.4, 5.0); this.dial.jump(index); this.dial.drain(); this.garage.lamps(index); this.garage.face(TARGETS[index]); this.helper = null; this.helperIn(ORDER[index], true); if (index === 0) { this.lens.cut(AT_DIAL); this.tip(PROMPTS.dial); } else this.lens.move(AT_DIAL, 0.9); c.mood(null);
  }
  /** One steps up to help, from the left. The last one leaves that way, and turns up again on the right as if nothing had happened. */
  private helperIn(id: CrewId, now = false): void {
    const c = this.cast, h = HELPER[id], i = ORDER.indexOf(id), at = (k: number): CrewId => ORDER[(i + k) % 5], lift = (o: CrewId): number => (o === 'safecracker' ? 0.3 : o === 'driver' ? 0.1 : o === 'lookout' ? -0.1 : 0), pose = (o: CrewId): Move => (o === 'lookout' ? 'phone' : 'finPeer'), was = this.helper;
    this.helper = id; c.stethoscope(false); c.get('lookout').overlay(null); const slot = (o: CrewId, n: number): void => { const [x, z, yaw] = CROWD[n]; if (now) { c.put(o, x, z, yaw, lift(o)); c.play(o, pose(o)); } else c.go(o, x, z, yaw, 0.5, 'walk', pose(o), lift(o)); }; slot(at(3), 0);
    if (now || !was) { slot(at(4), 1); for (const k of [1, 2]) c.put(at(k), ...LEFT, 0); c.put(id, h.x, h.z, h.yaw, h.y); c.play(id, h.move); } else { this.say.drop(c.mouth(was)); c.go(was, ...LEFT, 0.5, 0.42, 'run', null); c.go(at(2), ...RIGHT, -0.8, 0.5, 'run', null); this.time.after(0.55, () => { if (this.helper !== id) return; c.put(was, ...RIGHT, -0.8); c.go(was, ...CROWD[1], 0.6, 'run', pose(was), lift(was)); }, 'crowd'); this.time.after(0.3, () => { if (this.helper !== id) return; c.put(id, ...LEFT, 0.6); c.go(id, h.x, h.z, h.yaw, 0.45, 'run', h.move, h.y); }, 'crowd'); }
    this.script.run(this.helping(id));
  }
  private *helping(id: CrewId): Scene {
    const H = HELP[id], c = this.cast; yield { hold: this.dial.index ? 0.7 : 0.5 }; c.stethoscope(id === 'safecracker'); let t = this.chat(id, H.intro); yield { hold: t }; if (id === 'safecracker') c.play(id, 'finListen'); let i = 0;
    for (;;) { yield { hold: 3.4 }; t = this.chat(id, H.nag[i++ % H.nag.length]); yield { hold: t }; if (id === 'safecracker') c.play(id, 'finListen'); }
  }
  private chat(id: CrewId, text: string): number { if (id === 'safecracker') { this.cast.play(id, 'finShout'); this.cast.get(id).boing(5); } if (id === 'muscle') this.press = 1; return this.line([id, text], 1.1); }
  private centre(o: THREE.Object3D, r: number): { x: number; y: number; r: number } { const c = this.ctx.camera, W = this.ctx.stage.width, H = this.ctx.stage.height, v = o.getWorldPosition(new THREE.Vector3()), e = v.clone().add(new THREE.Vector3(r, 0, 0)).project(c); v.project(c); return { x: (v.x * 0.5 + 0.5) * W, y: (0.5 - v.y * 0.5) * H, r: Math.abs(e.x - v.x) * 0.5 * W }; }
  private spot2(): { x: number; y: number; r: number } { return this.mode === 'wheel' ? this.centre(this.garage.safe.wheel, 0.33) : this.centre(this.garage.dial, 0.3); }
  /** The five lit numbers, on screen: nobody talks over those either. */
  private windows(): [number, number, number, number] { const a = this.centre(this.garage.lampMesh, 0.53); return [a.x - a.r, a.y - 30, a.x + a.r, a.y + 24]; }
  private down(t: Touch): void {
    if (this.mode === 'party' || this.mode === 'summary') { this.party.tap(t.x, t.y); this.tip(null); return; } if (this.mode !== 'dial' && this.mode !== 'wheel') return; if (this.touch) return;
    t.owner = 'dial'; this.touch = t; this.last = { x: t.x, y: t.y }; if (this.mode === 'dial') this.dial.grab(); else this.wheel.grab(); this.tip(null);
  }
  private move(t: Touch): void {
    if (t !== this.touch) return; const c = this.spot2(), a = swept(this.last.x - c.x, this.last.y - c.y, t.x - c.x, t.y - c.y, c.r); this.last = { x: t.x, y: t.y }; if (this.mode === 'dial') this.dial.drag((-a / TAU) * MARKS); else if (this.mode === 'wheel') this.wheel.drag(a);
  }
  private dialEvent(e: DialEvent): void {
    const { audio, feel } = this.ctx, g = this.garage; if (e.kind === 'tick') { const s = clamp(e.speed / 60); audio.play(e.major ? 'fin.tock' : 'fin.tick', { gain: 0.34 + s * 0.2, rate: 0.95 + s * 0.25 }); feel.kick(e.major ? 0.07 : 0.025, 0, 0, Math.sign(this.dial.vel || 1) * (e.major ? 0.16 : 0.07)); }
    else if (e.kind === 'close') audio.play('fin.near', { gain: 0.22 }); else if (e.kind === 'nudge') { const id = this.helper!; this.chat(id, HELP[id].nudge); this.cast.play(id, 'finGive'); this.cast.turn(id, 1.1); }
    else if (e.kind === 'lock') this.locked(e.index); else if (e.kind === 'next') { g.face(TARGETS[e.index]); g.lamps(e.index); this.helperIn(ORDER[e.index]); this.lens.move(AT_DIAL, 0.5); }
  }
  /** Each number lands harder than the one before. */
  private locked(i: number): void {
    const { audio, feel } = this.ctx, k = (i + 1) / 5, c = this.cast, at = this.garage.dial.getWorldPosition(new THREE.Vector3()); at.z += 0.06; feel.freeze(2 + i); feel.shake(0.1 + 0.34 * k); feel.kick(-0.5 - 1.5 * k, 0, 0.03 + 0.07 * k, (i % 2 ? 1 : -1) * k); feel.punch(-1 - 3.5 * k);
    audio.play('fin.clunk', { gain: 0.5 + 0.35 * k, rate: 1.16 - 0.3 * k, room: 0.15 + k * 0.35 }); if (i > 0) audio.play('fin.weight', { gain: 0.2 + 0.7 * k * k, rate: 1.2 - 0.25 * k, room: 0.4 }); audio.play('ding', { gain: 0.2, rate: 1 + i * 0.12, delay: 0.12 });
    this.garage.face(TARGETS[i], true); this.garage.lamps(i + 1, 0); this.fx.burst({ kind: 'spark', at, count: 8 + i * 5, size: [0.012, 0.03], dir: new THREE.Vector3(0, 0.15, 0.35), spread: 1.2, speed: [1.5, 4 + i] }); this.fx.ring(at, 0.4 + 0.05 * i, '#b8741a', 0.34, new THREE.Vector3(0, 0, 1)); if (i > 1) for (const x of [-0.95, 0.95]) this.fx.burst({ kind: 'puff', at: new THREE.Vector3(SAFE.x + x, 2.2, SAFE.z + 0.1), count: 3 + i * 2, colors: [P.paper, P.blush], dir: new THREE.Vector3(x, -0.4, 0.6), speed: [0.4, 1.4], size: [0.06, 0.2] });
    this.tilt = (i % 2 ? 1 : -1) * (0.3 + k); this.press = 0; const id = this.helper!; this.script.stop(); this.script.run(this.pleased(id, i)); for (const a of c.actors.values()) a.boing(1 + 5 * k);
  }
  private *pleased(id: CrewId, i: number): Scene { yield { hold: 0.12 }; this.line([id, HELP[id].lock], 0.5); this.cast.play(id, id === 'lookout' ? 'phone' : id === 'muscle' ? 'flex' : id === 'insideman' ? 'flourish' : 'cheer', { restart: true }); if (i === 4) { yield { hold: 1.35 }; this.toWheel(); } }

  // ---- 3. the wheel ----
  private toWheel(): void {
    const c = this.cast; this.mode = 'wheel'; this.time.cancel('crowd'); this.say.clear(); this.garage.lamps(5, 0); this.garage.face(-1); this.helper = null; c.stethoscope(false); c.get('lookout').overlay(null); this.keyFrom(-2.1, 5.4, 5.0); this.lens.move(AT_WHEEL, 0.8); if (this.touch) this.wheel.grab(); /* a thumb that never lifted carries straight on */
    for (const [id, x, z, yaw, y, m] of [['muscle', 0.1, -1.3, 0.5, 0, 'finPeer'], ['insideman', -0.5, -1.6, 0.7, 0, 'finPeer'], ['driver', 2.36, -1.45, -0.55, 0, 'finPeer'], ['safecracker', 2.14, -0.85, -0.75, 0, 'finPeer'], ['lookout', 2.95, -1.3, -0.6, 0, 'phone']] as const) c.go(id, x, z, yaw, 0.6, 'run', m, y); this.script.run(this.heaving()); this.tip(PROMPTS.wheel);
  }
  private *heaving(): Scene { yield { hold: 0.6 }; yield { hold: this.line(WHEEL.intro, 0.9) }; let i = 0; for (;;) { yield { hold: 4 }; const l = WHEEL.nag[i++ % WHEEL.nag.length]; yield { hold: this.line(l, 1) }; } }
  private wheelEvent(e: WheelEvent): void {
    const { audio, feel } = this.ctx, c = this.cast; if (e.kind === 'creak') { audio.play('fin.creak', { gain: 0.22 + e.effort * 0.3, rate: 0.85 + e.effort * 0.4 }); feel.kick(0.05, 0, 0, 0.14); this.tilt = Math.sin(this.clock * 40) * 0.12 * e.effort; } else if (e.kind === 'nudge') { this.line(WHEEL.nudge, 0.8); c.play('muscle', 'finHeave'); }
    else if (e.kind === 'heave') { const k = e.stage / 3, at = this.garage.safe.wheel.getWorldPosition(new THREE.Vector3()); audio.play('fin.heave', { gain: 0.55 + 0.35 * k, rate: 1.1 - 0.18 * k, room: 0.35 }); feel.freeze(2 + e.stage); feel.shake(0.2 + 0.3 * k); feel.kick(-1 * k, 0, 0.05, 1.2); feel.punch(-2 * k); for (let i = 0; i < 8 + e.stage * 4; i++) { const a = i * 2.4; this.steam.puff(at, new THREE.Vector3(Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0.3), 0.3, 0.55 + (i % 4) * 0.08); } this.fx.burst({ kind: 'spark', at, count: 14, speed: [2, 6] }); this.tilt = 0.9; c.jolt(-3 - e.stage); if (!e.last) this.line(WHEEL.heave[e.stage - 1], 0.7); else this.toDoor(); }
  }

  // ---- 4. the door ----
  private toDoor(): void { this.mode = 'door'; this.tip(null); this.touch = null; this.script.run(this.opens()); }
  private *opens(): Scene {
    const { audio, feel, stage, save } = this.ctx, c = this.cast, g = this.garage, L = stage.look, tween = (secs: number, run: (k: number) => void, e = ease.inOut): void => this.time.tween(secs, run, e); const M = this.mood;
    audio.music.play(null); yield { hold: 0.55 }; this.say.clear(); this.letterbox(true); for (const id of ORDER) c.play(id, id === 'lookout' ? 'phone' : 'finAwe'); tween(1.2, (k) => { M.key = lerp(1, 0.34, k); M.fill = lerp(1, 0.55, k); M.env = lerp(1, 0.5, k); L.vignette = lerp(0.5, 0.72, k); });
    this.lens.move({ p: [1.5, 1.32, 1.5], t: [1.3, 1.24, -2], fov: 33, drift: [0.03, 0, -0.1] }, 1.3); yield { hold: 1.0 };
    // bolts, one, two, three
    for (const [id, x, z] of [['muscle', -0.9, -0.5], ['insideman', -0.2, 0.1], ['safecracker', 0.35, -0.5], ['driver', 0.5, 0.5], ['lookout', -1.5, 0.2]] as const) c.put(id, x, z, Math.PI - 0.5);
    this.lens.cut({ p: [3.0, 1.62, -0.42], t: [1.96, 1.3, -2.02], fov: 31, drift: [-0.06, -0.06, -0.04] }); this.keyFrom(3.2, 4.4, 4.2); yield { hold: 0.42 };
    for (let i = 0; i < 3; i++) { this.time.tween(0.13, (k) => { this.bolts[i] = k; g.bolt(i, k); }, ease.in); yield { hold: 0.13 }; audio.play('fin.bolt', { gain: 0.72 + i * 0.1, rate: 1.1 - i * 0.12, room: 0.5 }); feel.freeze(2); feel.kick(-0.5 - i * 0.25, 0.3, 0.02, 0.5); feel.shake(0.12 + i * 0.06); const at = g.bolts[i].getWorldPosition(new THREE.Vector3()); this.fx.burst({ kind: 'spark', at, count: 12, dir: new THREE.Vector3(-1, 0.3, 0.7), spread: 0.8, speed: [1.5, 5] }); this.fx.burst({ kind: 'puff', at, count: 3, colors: [P.paper], speed: [0.3, 1], size: [0.05, 0.14] }); yield { hold: 0.4 - i * 0.09 }; }
    yield { hold: 0.34 }; audio.play('fin.hiss', { gain: 0.7, room: 0.4 }); for (let i = 0; i < 34; i++) { const y = 0.4 + ((i * 11) % 34) * 0.055; for (const side of [1, 0]) this.steam.puff(new THREE.Vector3(SAFE.x + (side ? 0.95 : -0.9 + ((i * 7) % 20) * 0.09), side ? y : 2.24, SAFE.z + 0.12), new THREE.Vector3(side ? 2.6 + (i % 5) * 0.4 : 0.1, side ? 0.3 : 1.2, 1.6 + (i % 3) * 0.5), 0.34 + (i % 4) * 0.08, 0.65 + (i % 5) * 0.09); yield { hold: 1 / 60 }; } yield { hold: 0.5 };
    // a crack of light, and it finds their faces
    save.change((d) => { d.finaleDone = true; }); for (const [id, x, z] of [['lookout', 0.05, 0.75], ['insideman', 0.82, 0.55], ['safecracker', 1.5, 0.25], ['driver', 2.1, 0.55], ['muscle', 2.9, 0.75]] as const) { c.put(id, x, z, Math.PI - (x - SAFE.x) * 0.16); c.play(id, id === 'lookout' ? 'phone' : 'finAwe', { restart: true }); } g.front.visible = true; g.portal.visible = true; this.spot.shadow.autoUpdate = true; this.rig.key.shadow.autoUpdate = false; this.keyFrom(1.2, 4, -5); M.key = 0.05; M.fill = 0.3; M.env = 0.22; L.exposure = 0.95; g.portal.material.uniforms.power.value = 3.2;
    audio.play('fin.groan', { gain: 0.5, room: 0.4 }); audio.play('fin.hum', { gain: 0.55, room: 0.5 }); this.lens.cut({ p: [2.5, 1.5, -2.25], t: [1.75, 1.22, 0.6], fov: 45, drift: [0, 0, 0.06] }); const spill = (a: number, k: number): void => { g.swing(a, k); this.spot.intensity = k * 21; };
    this.time.tween(2.5, (k) => spill(0.008 + k * 0.7, 0.45 + 0.85 * Math.min(1, k * 2.5)), (t) => t * t * (1.6 - 0.6 * t)); yield { hold: 1.05 }; this.line(DOOR.hum, 0.5); yield { hold: 1.5 };
    // everything stops
    this.say.clear(); yield { hold: 0.42 }; feel.freeze(6); yield { hold: 0.02 };
    for (const [id, x, z] of [['lookout', -1.1, 0.35], ['insideman', -0.45, 0.75], ['safecracker', 2.75, 0.75], ['driver', 3.0, 0.1], ['muscle', 3.35, 1.3]] as const) c.put(id, x, z, Math.PI - (x - SAFE.x) * 0.25); this.lens.cut({ p: [1.55, 0.95, 2.95], t: [0.85, 1.42, -2.1], fov: 42, drift: [0.03, 0.02, 0.14] }); g.front.visible = false; audio.play('fin.boom', { gain: 1, room: 0.6 }); audio.play('fin.gale', { gain: 0.75, room: 0.3 }); feel.impact(0.9, 1); feel.flash(0.28, '#ffe8c4', 6); c.wind = 1; for (const id of ORDER) { c.play(id, 'finBrace'); c.get(id).boing(6); }
    this.time.tween(1.15, (k) => { const q = k < 0.78 ? ease.in(k / 0.78) * 0.35 + (k / 0.78) * 0.65 : 1 + Math.sin(((k - 0.78) / 0.22) * Math.PI) * 0.045; spill(0.708 + 1.242 * q, 1.3 - 0.35 * k); }, ease.linear); const gust = (n: number): void => { for (let i = 0; i < 2; i++) this.party.paper.throw(new THREE.Vector3(SAFE.x, 1.3, SAFE.z + 0.3), n, new THREE.Vector3(-0.1, 0.16, 1), { speed: [9, 19], spread: 0.42, size: [0.13, 0.24], jitter: 0.8, colors: PAGES }); };
    gust(10); yield { hold: 0.9 }; audio.play('fin.wall', { gain: 0.9, rate: 0.8, room: 0.5 }); feel.shake(0.5); feel.kick(-1.6, 1, 0.08, 1); gust(8); yield { hold: 0.5 };
    // and then nobody breathes at all
    for (const [id, x, z] of [['lookout', -0.35, 0.75], ['insideman', 0.42, 0.55], ['safecracker', 1.1, 0.25], ['driver', 1.75, 0.55], ['muscle', 2.55, 0.75]] as const) c.put(id, x, z, Math.PI - (x - SAFE.x) * 0.14); g.front.visible = true; this.lens.cut({ p: [1.16, 1.34, -2.02], t: [0.95, 1.22, 0.6], fov: 47, drift: [0, 0, 0.1] }); gust(5); yield { hold: 0.5 }; c.wind = 0; yield { hold: 0.35 }; for (const id of ORDER) c.play(id, id === 'lookout' ? 'phone' : 'finAwe', { restart: true }); yield { hold: 1.0 }; audio.play('fin.toot', { gain: 0.5, room: 0.2 }); for (const id of ORDER) if (id !== 'lookout') c.get(id).boing(2.5); yield { hold: 0.55 }; this.line(DOOR.petals, 0.1); yield { hold: 0.62 }; this.bang();
  }
  private bang(): void { const g = this.garage; this.script.stop(); this.say.clear(); this.time.clear(); this.mode = 'party'; this.letterbox(false); this.spot.shadow.autoUpdate = false; this.rig.key.shadow.autoUpdate = true; g.swing(1.95, 0); g.calm(); this.spot.intensity = 16; for (let i = 0; i < 3; i++) g.bolt(i, 1); g.lamps(5, 0); g.face(-1); g.portal.visible = true; this.mood.key = this.mood.fill = this.mood.env = -1; this.keyFrom(-3.4, 6.2, 5.4); this.party.start(); this.seen = 0; }

  // ---- 6. the bill ----
  private summary(): void {
    if (this.mode === 'summary') return; this.mode = 'summary'; this.tip(null); this.say.clear(); this.ctx.ui.layer.querySelector('.fin-done')?.remove(); this.party.sum(); this.lens.move({ p: [2.35, 1.35, 6.9], t: [2.45, 1.9, -4], fov: 42 }, 1.3); const { ui, audio, save } = this.ctx; audio.play('whoosh', { gain: 0.5 });
    summaryCard(this.ctx, save.data, (id) => { const a = this.cast.get(id); a.boing(5); this.cast.play(id, save.data.losses[id] > 2 ? 'facepalm' : 'wave', { restart: true, then: 'idle' }); }, (s, fn) => this.time.after(s, fn), () => { if (this.closing) return; this.closing = true; ui.hush(); this.ctx.goTo('hideout'); });
  }

  // ---- frame ----
  always(dt: number): void { this.party.always(dt); }
  update(dt: number): void {
    this.clock += dt; this.time.update(dt); this.script.update(dt); const g = this.garage; if (this.bot) this.thumb(dt);
    if (this.mode === 'dial' || this.mode === 'door' || this.mode === 'wheel') { this.dial.step(dt); for (const e of this.dial.drain()) if (this.mode === 'dial') this.dialEvent(e); }
    if (this.mode === 'wheel' || this.mode === 'door') { this.wheel.step(dt); for (const e of this.wheel.drain()) if (this.mode === 'wheel') this.wheelEvent(e); }
    g.dial.rotation.z = (this.dial.reading / MARKS) * TAU; g.safe.wheel.rotation.z = -this.wheel.angle; this.say.keep = this.mode === 'dial' || this.mode === 'wheel' ? this.spot2() : null; if (this.say.keep && this.mode === 'dial') this.say.keep.r *= 1.12; this.say.strip = this.mode === 'dial' ? this.windows() : null;
    // the arrow: which way, if you have been wondering
    const show = (this.mode === 'dial' && this.dial.phase === 'turn' && this.dial.hinted && !this.dial.nudging && Math.abs(this.dial.error) > 2) || (this.mode === 'wheel' && this.wheel.idle > 2.4 && !this.wheel.done); this.arrowK = damp(this.arrowK, show ? 1 : 0, 9, dt); const a = g.arrow, s = Math.max(1e-3, this.arrowK) * (1 + Math.sin(this.clock * 6) * 0.03), way = this.mode === 'wheel' ? -1 : Math.sign(this.dial.error) || 1; a.visible = this.arrowK > 0.02; a.scale.set(s, s * way, s); a.rotation.z = ((this.clock * 0.9) % 1) * 0.42 * way; a.position.set(0.9, this.mode === 'wheel' ? -0.38 : 0.36, this.mode === 'wheel' ? 0.27 : 0.2);
    this.tilt = damp(this.tilt, 0, 7, dt); this.press = damp(this.press, this.helper === 'muscle' && this.mode === 'dial' ? 0.4 : 0, 3, dt); g.safe.root.rotation.z = -this.press * 0.012 + Math.sin(this.clock * 46) * 0.008 * this.tilt; g.safe.root.position.x = SAFE.x + Math.sin(this.clock * 53) * 0.006 * this.tilt;
    this.cast.update(dt); this.fx.update(dt); this.steam.update(dt, this.ctx.camera); this.party.update(dt); g.update(this.clock); this.lens.update(dt); this.say.update(dt); const M = this.mood, r = this.rig; if (M.key >= 0) { r.key.intensity = 2.3 * M.key; r.fill.intensity = 0.62 * M.fill; this.ctx.scene.environmentIntensity = 0.34 * M.env; }
    if (this.party.on) { for (const side of g.collapse(this.party.t, dt)) { const { audio, feel } = this.ctx, pan = side === 'back' ? 0 : side === 'left' ? -0.7 : 0.7; audio.play('fin.wall', { gain: 0.75, pan, rate: side === 'back' ? 0.85 : 1 }); feel.shake(0.34); feel.kick(-0.9, pan, 0.03); const n = 9; for (let i = 0; i < n; i++) { const k = i / (n - 1) - 0.5; this.fx.burst({ kind: 'puff', at: side === 'back' ? new THREE.Vector3(k * 11, 0.1, -7.6) : new THREE.Vector3((side === 'left' ? -1 : 1) * 9.6, 0.1, k * 6), count: 3, colors: ['#c9a0c8', '#a88ac0'], speed: [1, 3], size: [0.3, 0.8], life: [0.5, 1.1] }); } } }
    if (this.mode === 'party') { this.seen += dt; if (this.seen > 6.5 && this.seen - dt <= 6.5) this.tip(PROMPTS.fireworks); if (this.seen > 12 && this.seen - dt <= 12) this.tip(null); if (this.seen > 14 && !this.ctx.ui.layer.querySelector('.fin-done')) { const b = this.ctx.ui.button(PROMPTS.done, () => this.summary(), 'small pink fin-done'); b.dataset.act = 'count'; this.say.floor = 0; } }
  }
  /** Plays the real thing, with the same touches a thumb makes. */
  private thumb(dt: number): void {
    const { input, stage, rng } = this.ctx, id = 77; this.botT += dt; if (this.mode === 'gather') { if (this.botT > 0.5) { this.botT = 0; input.tap(stage.width / 2, stage.height * 0.6); } return; }
    if (this.mode === 'dial' || this.mode === 'wheel') {
      const c = this.spot2(); if (this.mode === 'dial' && this.dial.phase !== 'turn') { if (this.touch) input.up(id); return; } if (!this.touch) { input.up(id); input.down(id, c.x + c.r * 0.8, c.y); return; } const e = this.mode === 'dial' ? -this.dial.error : 20, rate = clamp(e * 5, -34, 34), ang = Math.atan2(this.touch.y - c.y, this.touch.x - c.x) + (rate / MARKS) * TAU * dt * (this.mode === 'wheel' ? 1.3 : 1) + rng.range(-0.004, 0.004); input.move(id, c.x + Math.cos(ang) * c.r * 0.8, c.y + Math.sin(ang) * c.r * 0.8);
    } else if (this.mode === 'party' && this.botT > 0.45) { this.botT = 0; input.tap(rng.range(60, stage.width - 60), rng.range(50, stage.height * 0.55)); }
  }
  pause(): void { this.dial.release(); this.wheel.release(); } resume(): void {}
  unmount(): void { this.script.stop(); this.time.clear(); this.say.clear(); this.party.dispose(); this.cast.dispose(); }
  debug = {
    state: () => ({ mode: this.mode, digit: this.dial.index, reading: this.dial.reading, target: this.dial.targetMark, phase: this.dial.phase, error: this.dial.error, hinted: this.dial.hinted, nudging: this.dial.nudging, stage: this.wheel.stage, effort: this.wheel.effort, wheelDone: this.wheel.done, door: this.garage.open, t: this.party.t, beat: this.party.beat, bursts: this.party.works.bursts, taps: this.party.taps, free: this.party.free, lookedUp: this.party.lookedUp, given: [...this.party.given], guests: this.party.guestsIn, helper: this.helper, bubbles: this.say.count, centre: this.mode === 'dial' || this.mode === 'wheel' ? this.spot2() : null, finaleDone: this.ctx.save.data.finaleDone }),
    auto: (on = true) => { this.bot = on; if (!on && this.touch?.id === 77) this.ctx.input.up(77); }, gather: () => this.gather(), digit: (n = 0) => this.toDial(clamp(Math.round(n), 0, 4)), wheel: () => { this.toDial(4); this.toWheel(); }, open: () => { if (this.mode !== 'wheel') { this.toDial(4); this.toWheel(); } this.toDoor(); }, party: () => this.bang(), summary: () => { if (this.mode !== 'party') this.bang(); this.summary(); }, hush: () => this.say.clear(), floor: () => FLOOR, scene: () => this.ctx.scene,
  };
}
const PAGES = [P.cream, P.white, P.paper].map((c) => new THREE.Color(c));
export default (): GameModule => new Finale();
