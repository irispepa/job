import * as THREE from 'three';
import type { GameContext, GameModule } from '../../core/types';
import type { Touch } from '../../core/input';
import type { LoopHandle } from '../../audio/audio';
import { Timeline } from '../../core/timeline';
import { Spring, clamp, damp } from '../../core/math';
import { Bag } from '../../core/rng';
import { LightRig } from '../../kit/lighting';
import { Fx } from '../../kit/fx';
import { P } from '../../kit/palette';
import { h } from '../../ui/ui';
import { Bot, CLUMSY, TIDY } from './bot';
import { Chef } from './chef';
import { Ceremony } from './ceremony';
import { Diners } from './diners';
import { Dishes } from './dishes';
import { Inspector } from './figure';
import { allFood, forgetFood, type Look } from './food';
import { Hud } from './hud';
import { BACK, COOKERS, MENU, RAT, RECIPES, SEATS, SPOTS, TOP, WALL, isCrate, type Recipe, type Slot, type Spot } from './layout';
import { BARNABY, CHEF, DINER, END, INSPECTOR, PROMPTS, SHIFTS } from './lines';
import { Machines, TINT } from './machines';
import { Slideshow, captionOf, makeIcons, photograph, pickShots } from './photos';
import { dressKitchen } from './room';
import { KitchenSet } from './set';
import { RULES, SHIFT_COUNT, Sim, type Ev, type EventKind, type Item, type Why } from './sim';
import { SOUNDS } from './sounds';
import { Dials, Flames, Pads, Steam } from './vfx';

const NOTE = 'insideman.checkpoint', TUT = 'insideman.tut', UP = new THREE.Vector3(0, 1, 0), v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const VEG = ['#ff8a2b', P.tomato, '#5fbf7a', '#e9c7ef'], SOOT = ['#4a3a52', '#5d4a66', '#3a2c42'], FOAM = [P.white, '#e9f4ff', P.cream];
type Mode = 'play' | 'board' | 'ask' | 'over';

/** The Inside Man's kitchen: reads fingers, steps the rules, and turns what happened into noise, steam and sprinkles. */
class Kitchen implements GameModule {
  private ctx!: GameContext; private rig!: LightRig; private sim!: Sim; private kit!: Machines; private diners!: Diners; private boss!: Inspector; private chef!: Chef; private dishes!: Dishes; private hud!: Hud; private fx!: Fx; private dials = new Dials(); private steam = new Steam(); private flames = new Flames(); private pads = new Pads(); private icon!: (r: Recipe, l?: Look) => string;
  private readonly later = new Timeline(); private mode: Mode = 'play'; private t = 0; private offs: Array<() => void> = []; private bot: Bot | null = null; private show: Slideshow | null = null; private party: Ceremony | null = null; private ended = false; private offered = false; private warmed = false; private probe!: HTMLElement;
  // camera
  private readonly home = { pos: v3(0, 5, 10), at: v3(0, 1, 0) }; private readonly lean = new Spring(0, 0, 120, 13); private readonly leanTo = new THREE.Vector3(); private dark = 0;
  // the finger
  private touch: Touch | null = null; private held: Item | null = null; private over: Spot | null = null; private readonly ray = new THREE.Raycaster(); private readonly a = v3(0, 0, 0); private readonly b = v3(0, 0, 0);
  // sound and talk
  private sizzle: LoopHandle | null = null; private bags = new Map<string, Bag<string>>(); private quiet = 0; private slip = 26; private steamT = 0; private serveAt = 0; private tut = { step: 0, soup: false, drag: 0 }; private known = new Set<string>();

  async mount(ctx: GameContext): Promise<void> {
    this.ctx = ctx; const { scene, audio, ui, stage, save } = ctx; for (const [n, l] of Object.entries(SOUNDS)) audio.define(n, l);
    this.rig = new LightRig(scene, stage, { key: '#ffe9c8', keyPower: 3.6, keyFrom: [-5.2, 8.6, 6.4], sky: '#f4ecff', ground: '#b0607e', fill: 1.15, haze: '#8a3a5c', hazeNear: 13, hazeFar: 34, shadowSize: 5.6, environment: 0.5 }, 1024); Object.assign(stage.look, { bloom: 0.55, bloomThreshold: 1.35, vignette: 0.36, saturation: 1.1, exposure: 1.02 }); stage.look.shadowTint.setRGB(0.95, 0.94, 1.08); stage.look.lightTint.setRGB(1.01, 1, 0.97);
    const shift = clamp(Math.round(save.data.notes[NOTE] ?? 0), 0, SHIFT_COUNT - 1), set = new KitchenSet({ sky: '#f6e6ee', ground: '#b87088', power: 0.5, bounce: 0.55, bounceColor: '#d98a74', reach: 1.7 }); dressKitchen(set); scene.add(await set.build((k) => ctx.progress(k * 0.6)));
    allFood(); this.kit = new Machines(shift); ctx.progress(0.7); await new Promise((r) => setTimeout(r)); this.diners = new Diners(); this.boss = new Inspector(ctx.links.active); this.boss.root.position.set(4.12, ctx.links.active ? 0.17 : 0, ctx.links.active ? -0.62 : -0.42); this.boss.root.rotation.y = -0.42; this.chef = new Chef(save.data.worn.insideman); this.dishes = new Dishes(this.kit); this.fx = new Fx(['crumb', 'puff', 'sprinkle', 'star', 'confetti', 'spark']); for (const m of this.fx.group.children) m.castShadow = false;
    scene.add(this.kit.group, this.diners.group, this.boss.root, this.chef.actor.root, this.dishes.group, this.fx.group, this.dials.mesh, this.steam.mesh, this.flames.mesh, this.pads.mesh); if (ctx.links.active) scene.add(this.seat()); ctx.progress(0.8); await new Promise((r) => setTimeout(r));
    this.icon = makeIcons(ctx); ctx.progress(0.92); ui.layer.classList.add('im'); this.probe = h('div', '', '', ui.layer); Object.assign(this.probe.style, { position: 'absolute', left: 'var(--l)', right: 'var(--r)', top: '0', height: '1px' }); this.hud = new Hud(ui, (r) => this.icon(r)); this.chef.onStep = () => audio.play('step', { gain: 0.22, rate: 1.25 });
    this.fit(); this.offs.push(stage.onResize(() => this.fit()), ctx.input.on('down', (t) => this.down(t)), ctx.input.on('move', (t) => { if (t === this.touch) this.reach(t); }), ctx.input.on('up', (t) => this.up(t))); audio.prepare(Object.keys(SOUNDS)); audio.prepare(['ding', 'stamp', 'smash', 'step', 'pop', 'star', 'deny', 'ping', 'squash', 'fanfare', 'splat', 'whoosh']); for (const w of ['lookout', 'insideman'] as const) ui.portrait(w); this.sizzle = audio.loop('sizzle');
    this.begin(shift, null); this.kit.warm(); this.diners.warm(); this.fx.warm(); this.dishes.warm(); this.pads.mesh.count = this.dials.mesh.count = this.flames.mesh.count = 1; this.fx.ring(this.a.set(0, 1, 0), 0.2);
  }
  /** Something for a compromised official to sit on. */
  private seat(): THREE.Object3D { const g = this.kit.crate(); g.position.set(4.17, 0, -0.76); g.scale.y = 1.36; g.rotation.y = -0.42; return g; }

  /** Stand the camera where the whole kitchen fits inside the safe area, whatever shape the phone says it is. */
  private fit(): void {
    const { camera: cam, stage } = this.ctx, W = stage.width, H = stage.height, box = this.probe.getBoundingClientRect(), root = stage.canvas.getBoundingClientRect(), side = Math.max(box.left - root.left, root.right - box.right) + 4; cam.fov = 21; cam.aspect = W / H; cam.near = 2; cam.far = 60; const pitch = 0.44, dir = v3(0, Math.sin(pitch), Math.cos(pitch)), at = v3(0, 1, 0), p = v3(0, 0, 0), y = (x: number, yy: number, z: number): number => { p.set(x, yy, z).project(cam); return (0.5 - p.y / 2) * H; };
    let d = 9; for (let n = 0; n < 60; n++, d += 0.15) { at.set(0, 1, 0); for (let i = 0; i < 6; i++) { cam.position.copy(at).addScaledVector(dir, d); cam.lookAt(at); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const err = y(0, TOP, 1.36) - (H - 54); at.y -= (err / H) * d * 0.37; } cam.position.copy(at).addScaledVector(dir, d); cam.lookAt(at); cam.updateMatrixWorld(); p.set(4.06, TOP, 1.2).project(cam); const right = (p.x / 2) * W, top = y(0, 1.72, BACK); if (right <= W / 2 - side && top >= 74) break; }
    this.home.pos.copy(cam.position); this.home.at.copy(at);
  }
  private screen(x: number, y: number, z: number): { x: number; y: number } { const c = this.ctx.camera; c.updateMatrixWorld(); this.b.set(x, y, z).project(c); return { x: (this.b.x / 2 + 0.5) * this.ctx.input.width, y: (0.5 - this.b.y / 2) * this.ctx.input.height }; }

  // ---- shifts ----
  private begin(shift: number, from: Sim | null): void {
    const { ctx } = this; this.sim = new Sim(ctx.rng.fork(), shift, ctx.links.active, from?.stats); this.dishes.clear(); this.hud.clear(); this.hud.show(true); this.hud.violations(0); this.held = this.touch = null; this.kit.unlock(shift); this.kit.lasagna.set(5 + shift * 2); ctx.save.change((d) => { d.notes[NOTE] = shift; }); this.boss.calm(); this.mode = 'play'; this.sim.gentle = shift === 0 && !ctx.save.hasSeen(TUT); this.tut.step = this.sim.gentle ? 1 : 0; ctx.audio.music.intensity = 0.65 + shift * 0.15; this.slip = 22;
    if (ctx.links.active) { this.later.after(0.25, () => { const now = this.sim; void ctx.ui.sayOne(ctx.links.link!.from, 'active', ctx.links.link!.active).then(() => { if (this.sim === now && this.mode === 'play') this.say([CHEF.start, CHEF.second, CHEF.third][shift]); }); ctx.ui.toast('The inspector owes you one'); }); } else this.later.after(0.3, () => this.say([CHEF.start, CHEF.second, CHEF.third][shift], true));
  }
  /** Between shifts: what is new, in pictures, and one button. */
  private board(next: number): void {
    const { ctx } = this; this.mode = 'board'; this.hud.show(false); ctx.ui.prompt(null); ctx.ui.hush(); const fresh = RECIPES.find((r) => MENU[r].from === next)!, S = SHIFTS[next], veil = h('div', 'im-veil', '', ctx.ui.layer), c = h('div', 'card im-board', `<h2 class="big">${S.title}</h2><p>${S.line}</p>`, veil), ch = h('div', 'chain', '', c), looks: Look[] = fresh === 'lasagna' ? ['raw', 'cut', 'done', 'served'] : ['raw', 'done', 'served']; ch.style.setProperty('--c', TINT[fresh]); looks.forEach((l, i) => { if (i) h('i', '', '', ch); const im = h('img', '', '', h('span', '', '', ch)); im.src = this.icon(fresh, l); im.alt = ''; });
    ctx.ui.button('Open the kitchen', () => { veil.remove(); this.begin(next, this.sim); }, 'pink', c).dataset.act = 'open';
  }
  private offer(then: () => void): void {
    const { ctx } = this, link = ctx.links.link; if (!link || ctx.links.active || this.offered) { then(); return; } this.offered = true; this.mode = 'ask'; this.drop(); ctx.ui.prompt(null); this.hud.hush(); void ctx.ui.sayOne(link.from, 'offer', link.offer); ctx.ui.help(link, () => { ctx.ui.hush(); then(); });
  }

  // ---- fingers ----
  /** What is under a finger. Trouble first, then whatever is nearest, with a nudge toward things that can be picked up. */
  private pick(x: number, y: number): Spot | 'rat' | null {
    const e = this.sim.trouble; let best: Spot | 'rat' | null = null, near = 60; if (e?.state === 'on') { if (e.kind === 'rat') { const q = this.screen(this.ratX(), TOP + 0.24, RAT.z); if (Math.hypot(q.x - x, (q.y - y) * 0.85) < 46) return 'rat'; } else { const s = SPOTS[e.spot], q = this.screen(s.x, s.y + (e.kind === 'glaze' ? 0.28 : 0.2), s.z + 0.2); if (Math.hypot(q.x - x, q.y - y) < (e.kind === 'glaze' ? 62 : 54)) return e.spot; } }
    for (const k of Object.keys(SPOTS) as Spot[]) { if (k === 'bin' || k === 'fuse' || k === 'glaze' || k === 'pass') continue; if (isCrate(k) && !this.kit.openCrate(k)) continue; const s = SPOTS[k], q = this.screen(s.x, s.y + 0.14, s.z), i = this.sim.at(k), live = isCrate(k) || (k === 'sink' && this.sim.dirty > 0) || (!!i && (i.state === 'ready' || i.state === 'burnt' || (i.state === 'cook' && this.sim.phase(i) !== 'raw'))), d = Math.hypot(q.x - x, (q.y - y) * 0.8) - (live ? 16 : 0); if (d < near) { near = d; best = k; } } return best;
  }
  private target(x: number, y: number, list: readonly Spot[]): Spot | null { let best: Spot | null = null, near = 84; for (const k of list) { const s = SPOTS[k], q = this.screen(s.x, s.y + 0.14, s.z), wide = k === 'pass' ? Math.max(0, Math.abs(q.x - x) - 120) : q.x - x, d = Math.hypot(wide, q.y - y); if (d < near) { near = d; best = k; } } return best; }
  private down(t: Touch): void {
    if (this.mode !== 'play' || this.held || t.owner || !this.warmed) return; const k = this.pick(t.x, t.y); if (!k) return; t.owner = 'food'; if (k === 'rat' || k === 'sink' || k === this.sim.trouble?.spot && this.sim.trouble.state === 'on') { this.sim.tap(k); if (k !== 'rat') this.kit.squash(k, -6); if (k === 'sink') this.ctx.audio.play(this.sim.dirty ? 'tap' : 'deny', { gain: 0.5 }); else this.ctx.audio.play('tap', { gain: 0.5 }); this.drain(); return; }
    const i = this.sim.lift(k); if (i) { this.held = i; this.touch = t; this.dishes.dragging = false; this.reach(t); } this.drain();
  }
  private reach(t: Touch): void {
    if (!this.held) return; if (!this.dishes.dragging && t.travel > 13) { this.dishes.dragging = true; } const c = this.ctx.camera, y = t.y - 46; this.ray.setFromCamera(this.ctx.input.ndc({ x: t.x, y }), c); const o = this.ray.ray.origin, d = this.ray.ray.direction, q = (1.2 - o.y) / d.y, z = d.y < 0 ? o.z + d.z * q : -2, zz = clamp(z, -0.95, 1.5), k = (zz - o.z) / d.z; this.dishes.hand.set(o.x + d.x * k, o.y + d.y * k, zz);
    this.over = this.dishes.dragging ? this.target(t.x, t.y - 20, [...this.sim.targets(this.after(this.held)), 'pass']) : null; if (this.over === 'pass' && !this.sim.targets(this.after(this.held)).includes('pass') && this.sim.stepOf(this.after(this.held))) this.over = null;
  }
  /** The held dish as it will be once it is off the heat. */
  private after(i: Item): Item { return i.hot ? { ...i, step: i.step + 1 } : i; }
  private up(t: Touch): void {
    if (t !== this.touch || !this.held) return; const i = this.held, far = this.dishes.dragging, o = SPOTS[i.from], q = this.screen(o.x, o.y + 0.14, o.z), home = Math.hypot(q.x - t.x, q.y - t.y) < 44; this.held = this.touch = null; this.dishes.toss(i); this.dishes.dragging = false; if (t.cancelled) this.sim.drop(i, null); else if (!far || i.state === 'burnt') this.sim.drop(i, 'auto'); else { if (this.over) this.tut.drag++; this.sim.drop(i, this.over ?? (home && t.travel < 40 ? 'auto' : null)); } this.over = null; this.drain();
  }
  private drop(): void { if (this.held) { this.sim.drop(this.held, null); this.held = this.touch = null; this.dishes.dragging = false; this.over = null; this.drain(); } }
  private ratX(): number { const e = this.sim.trouble; return e ? RAT.from + (RAT.to - RAT.from) * (1 - e.left / e.max) : RAT.from; }

  // ---- what happened ----
  private drain(): void { const list = this.sim.events; this.sim.events = []; for (const e of list) this.on(e); }
  private sound(n: string, x: number, gain = 0.7, rate = 1): void { this.ctx.audio.play(n, { gain, rate, pan: clamp(x / 6, -0.7, 0.7) }); }
  private line(key: string, lines: readonly string[]): string { let b = this.bags.get(key); if (!b) this.bags.set(key, (b = new Bag(lines, this.ctx.rng.fork()))); return b.draw(); }
  /** He mutters as he works. Important things cut in; the rest wait for a gap. */
  private say(lines: readonly string[], must = false): void { if (!must && (this.hud.talking || this.quiet > 0)) return; const s = this.line(lines[0], lines), d = this.ctx.audio.voice.speak('insideman', s); this.hud.speak('The Inside Man', s, P.rose, Math.max(d, s.length * 0.045) + 0.9); this.quiet = 5.5; }
  private other(who: string, lines: readonly string[], color: string, sound: string): void { const s = this.line(lines[0], lines); this.ctx.audio.voice.stop(); this.ctx.audio.play(sound, { gain: 0.6 }); this.hud.speak(who, s, color, s.length * 0.05 + 1.1); this.quiet = 4; }
  private tip(key: string, text: string, seconds = 5): void { if (this.ctx.save.hasSeen(`insideman.${key}`) || this.known.has(key)) return; this.known.add(key); this.ctx.ui.prompt(text); this.tipLeft = seconds; this.tipKey = key; }
  private tipLeft = 0; private tipKey = '';
  private learned(key: string): void { if (!this.ctx.save.hasSeen(`insideman.${key}`)) this.ctx.save.markSeen(`insideman.${key}`); if (this.tipKey === key) { this.ctx.ui.prompt(null); this.tipKey = ''; this.tipLeft = 0; } }

  private on(e: Ev): void {
    const { fx, kit, sim, dishes, ctx } = this, { feel } = ctx;
    switch (e.t) {
      case 'order': this.hud.add(e.order); this.sound('paper', SEATS[e.order.seat]); this.diners.list[e.order.seat].nod.kick(3); if (e.order.recipe !== 'tower') this.tip(e.order.recipe, { soup: PROMPTS.soup, lasagna: PROMPTS.lasagna, pudding: PROMPTS.pudding, tower: '' }[e.order.recipe], 7); break;
      case 'lift': this.sound('grab', SPOTS[e.item.from].x, 0.6, e.item.hot ? 1.15 : 1); kit.squash(e.item.from, -6); if (isCrate(e.item.from)) { this.learned(e.item.recipe); if (this.tut.step === 1) this.tut.step = 2; } if (e.item.hot) { const p = SPOTS[e.item.from]; fx.burst({ kind: 'crumb', at: this.a.set(p.x, p.y + 0.3, p.z), count: 7, colors: e.item.recipe === 'soup' ? ['#ff8a1f', '#ffc04a'] : e.item.recipe === 'tower' ? ['#f2a52c', P.lemon] : [P.cream, P.dough], speed: [1, 2.6], size: [0.02, 0.05], floor: TOP, life: [0.4, 0.7] }); } break;
      case 'putback': if (!isCrate(e.item.from)) this.sound('plop', SPOTS[e.item.from].x, 0.4); break;
      case 'send': this.sound('toss', SPOTS[e.item.spot].x, 0.45); dishes.toss(e.item); break;
      case 'land': { const p = SPOTS[e.item.spot]; this.sound('plop', p.x, 0.45); dishes.squash(e.item.id, -6); kit.squash(e.item.spot, -3); break; }
      case 'binned': dishes.bin(e.item, ctx.tuning.kitchenTimers); kit.squash('bin', -7); this.sound('clunk', -0.7, 0.5, 1.5); fx.burst({ kind: 'puff', at: this.a.copy(dishes.at(e.item.id)).setY(1.2), count: 5, colors: SOOT, size: [0.12, 0.26] }); break;
      case 'full': { this.sound('deny', SPOTS[e.spot].x, 0.35); for (const s of e.spots) { kit.squash(s, 6); const i = sim.at(s); if (i) dishes.squash(i.id, 7); } if (e.spots[0] === 'pass') { const q = this.screen(0, 1.35, -1.2); this.hud.pop('No ticket', q.x, q.y, '#fff0d4', 20, 0.8); } break; }
      case 'notyet': { this.sound('deny', SPOTS[e.spot].x, 0.25, 1.3); const i = sim.at(e.spot); if (i) dishes.squash(i.id, 5); kit.squash(e.spot, 3); break; }
      case 'start': this.start(e.job.verb, e.job.spot, e.job.item); break;
      case 'beat': this.beat(e.job.verb, e.job.spot, e.job.item, e.n); break;
      case 'finish': if (e.job.item) dishes.squash(e.job.item, 4); break;
      case 'phase': { const p = SPOTS[e.item.spot], x = p.x; if (e.phase === 'gold') { this.sound('ready', x, 0.5); dishes.squash(e.item.id, 6); fx.burst({ kind: 'star', at: this.a.set(x, p.y + 0.42, p.z + 0.1), count: 5, size: [0.05, 0.1], speed: [0.8, 2] }); if (this.tut.step === 2) this.tut.step = 3; } else if (e.phase === 'smoke') { this.sound('warn', x, 0.5); dishes.squash(e.item.id, -4); } else if (e.phase === 'burnt') { this.sound('whoomp', x, 0.7, 1.3); fx.burst({ kind: 'puff', at: this.a.set(x, p.y + 0.35, p.z), count: 16, colors: SOOT, size: [0.2, 0.5], speed: [1, 3] }); feel.shake(0.15); } break; }
      case 'slam': this.slam(e); break;
      case 'dirty': this.sound('place', SPOTS.sink.x, 0.3, 1.2); kit.squash('sink', -3); if (e.n >= 3) this.tip('sink', PROMPTS.sink); break;
      case 'clean': this.learned('sink'); this.sound('star', SPOTS.sink.x, 0.35); fx.burst({ kind: 'star', at: this.a.set(SPOTS.sink.x, TOP + 0.3, SPOTS.sink.z), count: 9, size: [0.06, 0.13] }); break;
      case 'topple': this.sound('smash', SPOTS.sink.x, 1); feel.shake(0.4); feel.freeze(3); fx.burst({ kind: 'crumb', at: this.a.set(SPOTS.sink.x, TOP + 0.35, SPOTS.sink.z), count: 46, colors: [P.white, P.white, P.glaze], speed: [1.5, 5], size: [0.04, 0.12], floor: TOP + 0.02, linger: 2 }); break;
      case 'violation': this.caught(e.why, e.recipe, e.n); break;
      case 'favor': this.forgiven(); break;
      case 'trouble': this.brewing(e.kind, e.spot); break;
      case 'trouble-on': this.struck(e.kind, e.spot); break;
      case 'trouble-end': this.settled(e.kind, e.spot, e.good); break;
      case 'shift-over': this.closing(); break;
      case 'won': this.promoted(); break;
      case 'lost': this.mode = 'over'; this.drop(); this.ctx.ui.prompt(null); this.hud.point(null); this.later.after(1.7, () => this.montage()); break;
    }
  }
  private start(verb: string, spot: Spot, item: number): void { const x = SPOTS[spot].x; if (verb === 'flambe') { this.dishes.flip(item); this.sound('flip', x); } else if (verb === 'wash') this.sound('scrub', x, 0.6); else if (verb === 'serve') { this.dishes.squash(item, -4); this.sound('whoosh', 0, 0.3, 1.5); } }
  private beat(verb: string, spot: Spot, item: number, n: number): void {
    const { fx, kit, dishes, ctx } = this, p = SPOTS[spot], at = this.a.set(p.x, p.y + 0.16, p.z), i = this.sim.get(item);
    if (verb === 'chop') { this.sound('chop', p.x, 0.75, 0.94 + n * 0.05); dishes.squash(item, -8); kit.squash(spot, -3); ctx.feel.kick(-0.18, 0, 0); fx.burst({ kind: 'crumb', at, count: 9, colors: VEG, speed: [1.4, 3.6], size: [0.025, 0.06], floor: TOP + 0.02, linger: 1.5 }); }
    else if (verb === 'layer') { this.sound('slap', p.x, 0.75, 0.92 + n * 0.08); dishes.squash(item, -9); ctx.feel.kick(-0.16, 0, 0); fx.burst({ kind: 'crumb', at, count: 9, colors: [['#e5452e'], ['#ffe2a0'], ['#ffcf4a']][n], speed: [1.2, 3.2], size: [0.03, 0.07], floor: TOP + 0.02, linger: 1.5 }); }
    else if (verb === 'glaze') { this.sound('pour', p.x, 0.8); kit.glazePour(p.x); this.later.after(0.12, () => { dishes.squash(item, -9); fx.burst({ kind: 'sprinkle', at: v3(p.x, p.y + 0.35, p.z), count: 16, speed: [1, 2.8], size: [0.03, 0.055], floor: TOP + 0.02, linger: 2 }); fx.burst({ kind: 'crumb', at: v3(p.x, p.y + 0.15, p.z), count: 8, colors: [P.glaze, P.blush], speed: [1, 2.4], size: [0.03, 0.07], floor: TOP + 0.02, linger: 2 }); }); }
    else if (verb === 'flambe') { if (!n) { kit.flambe(); this.sound('grab', p.x, 0.5, 0.8); } else { this.sound('whoomp', p.x, 0.9); this.blaze = 1; ctx.feel.flash(0.16, '#ffb35c', 9); ctx.feel.shake(0.12); dishes.squash(item, 6); fx.burst({ kind: 'spark', at, count: 22, speed: [2, 6] }); } }
    else if (verb === 'drop' && i) { const s = spot.startsWith('fryer') ? 'oilDrop' : spot.startsWith('hob') ? 'potDrop' : 'ovenIn'; this.sound(s, p.x, 0.75); dishes.squash(item, -7); kit.squash(spot, -5); if (s === 'oilDrop') { fx.burst({ kind: 'crumb', at, count: 15, colors: ['#ffcf4a', '#f2a52c', P.lemon], speed: [1.6, 3.8], size: [0.02, 0.055], floor: TOP + 0.08, life: [0.4, 0.8] }); this.steam.puff(p.x, p.y + 0.3, p.z, 0.6, 0.5, '#fff2dd', 1.1, 0.9); this.steam.puff(p.x + 0.1, p.y + 0.3, p.z, 0.5, 0.45, '#fff2dd', 0.9, 1); } else if (s === 'potDrop') fx.burst({ kind: 'crumb', at: at.setY(p.y + 0.42), count: 11, colors: ['#cfe3c4', P.sky, '#ffc04a'], speed: [1.2, 2.8], size: [0.025, 0.055], floor: TOP, life: [0.4, 0.8] }); else fx.burst({ kind: 'spark', at, count: 12, speed: [1, 3.5], colors: ['#ff8a2a', P.mustard] }); }
    else if (verb === 'wash') { this.sound('scrub', p.x, 0.4, 1 + n * 0.1); kit.squash('sink', -5); fx.burst({ kind: 'puff', at: at.setY(p.y + 0.3), count: 7, colors: FOAM, size: [0.07, 0.17], speed: [0.7, 2], life: [0.5, 1] }); }
    else if (verb === 'douse') { this.sound('foam', p.x, 0.9); fx.burst({ kind: 'puff', at, count: 34, colors: FOAM, size: [0.16, 0.45], speed: [1, 3.4], life: [0.5, 1.2] }); }
    else if (verb === 'fuse') { this.sound('clunk', p.x, 1); kit.flipFuse(true); fx.burst({ kind: 'spark', at, count: 14, speed: [2, 5] }); } else if (verb === 'taste') { this.sound('pop', p.x, 0.7); kit.glaze.act('taste', 2); kit.glaze.boing(3); }
  }
  private blaze = 0;
  /** The moment the whole kitchen exists for. */
  private slam(e: Extract<Ev, { t: 'slam' }>): void {
    const { ctx, fx, kit } = this, x = SEATS[e.order.seat], at = v3(x, 1.07, -1.2), big = e.perfect; this.dishes.slam(e.item, big); this.hud.spear(e.order.id); kit.spear(); this.diners.gasp(e.order.seat, big); this.serveAt = this.t;
    const q = this.screen(x * 0.9, 2.62, -1.5);
    if (big) {
      const c = Math.min(e.combo, 9); ctx.feel.impact(1, x / 2); ctx.feel.flash(0.22, '#fff2cf', 12); this.leanTo.copy(at); this.lean.kick(2.1); this.sound('slam', x, 1); this.sound('ding', x, 0.75, 1 + (c - 1) * 0.06); this.sound('spear', -1.5, 0.5); kit.quake(1, x); kit.squash('bell', -9);
      fx.ring(at.clone().setY(1.05), 1.35, P.lemon, 0.34); fx.ring(at.clone().add(v3(0, 0.25, 0.2)), 0.95, P.cream, 0.28, v3(0, 0.45, 0.9).normalize()); fx.burst({ kind: 'sprinkle', at, count: 46, dir: UP, spread: 0.85, speed: [2.4, 6], size: [0.045, 0.09], floor: 1.03, linger: 1.4 }); fx.burst({ kind: 'puff', at, count: 14, dir: v3(0, 0.25, 0.2), spread: 1.2, colors: [P.white, P.cream], size: [0.12, 0.3], speed: [2.4, 5], life: [0.2, 0.42] }); fx.burst({ kind: 'star', at: at.clone().setY(1.3), count: 12, speed: [2.5, 5.5], size: [0.08, 0.19] }); fx.burst({ kind: 'crumb', at, count: 12, colors: [TINT[e.item.recipe], P.dough], speed: [2, 5], size: [0.03, 0.07], floor: 1.03, linger: 1.5 }); for (let i = 0; i < 7; i++) this.steam.puff(x + (i - 3) * 0.13, 1.25, -1.1, 0.55, 0.5, '#fff6e6', 1.5, 0.9);
      this.hud.pop(e.combo > 1 ? `Perfect!<small>Combo &times;${e.combo}</small>` : 'Perfect!', q.x, q.y, e.combo > 4 ? '#ff8ab9' : '#ffe066', 32 + c * 2, 1.1); this.chef.smug(true); if (e.combo >= 4 && e.combo % 3 === 1) this.say(CHEF.combo, true); else this.say(CHEF.perfect);
    } else { ctx.feel.freeze(2); ctx.feel.shake(0.16); ctx.feel.kick(-0.7, 0, 0.03); this.sound('place', x, 0.9); this.sound('ding', x, 0.35, 0.92); this.sound('spear', -1.5, 0.35); kit.quake(0.4, x); kit.squash('bell', -4); fx.burst({ kind: 'puff', at, count: 6, size: [0.12, 0.26], speed: [1, 2.6] }); fx.burst({ kind: 'sprinkle', at, count: 9, speed: [1.5, 3], size: [0.035, 0.06], floor: 1.03, linger: 0.8 }); this.hud.pop('Served', q.x, q.y, '#fff0d4', 22, 0.8); this.say(CHEF.served); }
    this.later.after(1.15, () => this.sound('munch', x, 0.35)); if (this.tut.step) { this.tut.step = 0; ctx.save.markSeen(TUT); ctx.ui.prompt(null); this.hud.point(null); this.later.after(1.4, () => this.tip('order', PROMPTS.order, 5)); }
  }
  private caught(why: Why, recipe: Recipe | null, n: number): void {
    const { ctx } = this; this.boss.violation(() => { const q = this.screen(3.9, 1.95, -0.3); this.sound('stamp', 4, 1); ctx.feel.freeze(4); ctx.feel.shake(0.3); ctx.feel.kick(-0.8, -0.5, 0); this.hud.violations(n); this.hud.stamp(captionOf({ kind: why, recipe }), q.x - 168, q.y + 40, false, 1.5); }); this.sound('whoosh', 4, 0.4, 0.8);
    this.later.after(0.75, () => { if (this.mode === 'play' || this.mode === 'over') this.other('The Inspector', INSPECTOR[why], '#525a73', 'mutter'); }); if (why === 'late' || why === 'wrong') { const o = DINER[why]; this.later.after(0.05, () => this.other('A robot executive', o, '#5b4a9c', 'bleep')); }
    if (n < RULES.violations) { this.later.after(3.4, () => { if (this.mode === 'play') this.say({ burnt: CHEF.burnt, late: CHEF.late, wrong: CHEF.wrong, plates: CHEF.plates, rat: CHEF.ratlost, fire: CHEF.firelost }[why], true); }); this.later.after(1.9, () => { if (this.mode === 'play') this.offer(() => { this.mode = 'play'; }); }); }
  }
  private forgiven(): void { this.sound('wretch', 4, 0.5); this.boss.shrug(() => { const q = this.screen(3.9, 1.5, -0.3); this.sound('stamp', 4, 0.9, 1.15); this.ctx.feel.freeze(3); this.ctx.feel.shake(0.14); this.hud.stamp('I saw<br>nothing', q.x - 128, q.y - 10, true, 2.1); }); this.later.after(0.5, () => this.other('The Inspector', INSPECTOR.favor, '#14574f', 'mutter')); this.later.after(4.2, () => { if (this.mode === 'play') this.say(CHEF.mercy, true); }); }

  // ---- trouble ----
  private brewing(kind: EventKind, spot: Spot): void { if (kind === 'rat') this.sound('squeak', -4, 0.5); else if (kind === 'fire') this.sound('warn', SPOTS[spot].x, 0.4, 0.8); else if (kind === 'power') this.sound('zap', 3.5, 0.3); else { this.kit.glazeOut(true); this.kit.glaze.act('rest'); this.sound('boing', 2.4, 0.4); } }
  private struck(kind: EventKind, spot: Spot): void {
    const x = SPOTS[spot].x; if (kind === 'rat') { this.kit.rat.visible = true; this.sound('squeak', -4, 0.7); this.say(CHEF.rat, true); this.tip('rat', PROMPTS.rat); } else if (kind === 'fire') { this.sound('whoomp', x, 1); this.ctx.feel.shake(0.2); this.say(CHEF.fire, true); this.tip('fire', PROMPTS.fire); } else if (kind === 'power') { this.sound('outage', 0, 1); this.kit.flipFuse(false); this.say(CHEF.power, true); this.tip('power', PROMPTS.power); } else { this.kit.glaze.act('want', 1.6); this.other('Barnaby Glaze', BARNABY.want, '#c9306f', 'boast'); this.tip('glaze', PROMPTS.glaze2); }
  }
  private settled(kind: EventKind, spot: Spot, good: boolean): void {
    const x = SPOTS[spot].x; if (good) this.learned(kind); else if (this.tipKey === kind) { this.ctx.ui.prompt(null); this.tipKey = ''; } this.flee = 0;
    if (kind === 'rat') { if (good) { this.sound('squeak', this.ratAt / 6, 1, 1.3); this.sound('boing', 0, 0.4, 1.4); this.flee = 1; this.fx.burst({ kind: 'puff', at: v3(this.ratAt, TOP + 0.15, RAT.z), count: 9, size: [0.1, 0.24] }); this.say(CHEF.ratgone, true); } else this.kit.rat.visible = false; } else if (kind === 'fire') { if (good) this.say(CHEF.fireout, true); else this.sound('whoomp', x, 0.9, 0.8); }
    else if (kind === 'power') { this.sound('ping', 0, 0.5); this.kit.flipFuse(true); this.say(CHEF.powerback, true); this.ctx.feel.flash(0.2); } else { this.kit.glaze.act(good ? 'joy' : 'huff', 1.8); this.kit.glaze.face = good ? { smile: 1, mouth: 0.8, brow: 1 } : { smile: -1, brow: -1, lid: 0.4 }; this.other('Barnaby Glaze', good ? BARNABY.good : BARNABY.huff, '#c9306f', 'boast'); if (good) { this.fx.burst({ kind: 'sprinkle', at: v3(x, 2.5, WALL + 0.4), count: 30, speed: [1.5, 4] }); const q = this.screen(x, 2.1, WALL + 0.3); this.hud.pop('Patience up', q.x, q.y + 60, '#8fe0c2', 22, 1.2); } this.later.after(1.7, () => { this.kit.glazeOut(false); this.later.after(0.5, () => { this.kit.glaze.face = { smile: 1, brow: 0.4, mouth: 0.2 }; }); }); }
  }
  private flee = 0; private ratAt = 0;

  // ---- endings ----
  private closing(): void { this.mode = 'over'; this.drop(); this.ctx.ui.prompt(null); this.hud.point(null); this.tipKey = ''; this.ctx.audio.play('fanfare', { gain: 0.45 }); this.ctx.ui.toast('Shift over', 1.4); this.chef.smug(true); this.fx.burst({ kind: 'confetti', at: v3(0, 1.2, 0), count: 70, speed: [3, 7], spread: 0.6, floor: TOP, linger: 1 }); const next = this.sim.shift + 1; this.ctx.save.change((d) => { d.notes[NOTE] = next; }); this.later.after(1.7, () => { if (next === 1) this.offer(() => this.board(next)); else this.board(next); }); }
  private promoted(): void { this.mode = 'over'; this.later.clear(); this.kit.glazeOut(false); this.ctx.ui.hush(); this.drop(); this.ctx.ui.prompt(null); this.hud.show(false); this.hud.clear(); this.dishes.clear(); this.ctx.save.change((d) => { d.notes[NOTE] = 0; }); this.boss.calm(); this.party = new Ceremony(this.ctx, this.chef, this.boss, this.diners, this.kit, this.fx, this.home, (w) => { this.hud.bubble(); this.say(CHEF[w], true); }); }
  private montage(): void {
    const { ctx, sim } = this, shots = pickShots(sim.history, ctx.rng, RECIPES.filter((r) => sim.unlocked(r))), urls = photograph(ctx, shots); this.hud.show(false); ctx.ui.hush(); ctx.audio.voice.stop(); ctx.audio.music.intensity = 0.2; this.later.clear();
    this.show = new Slideshow(ctx, shots, urls, (w, i) => { if (w === 'flash') ctx.audio.play('shutter', { rate: 1 + i * 0.03 }); else if (w === 'stamp') { ctx.audio.play('stamp', { rate: 1 - i * 0.03 }); ctx.feel.shake(0.1); } else this.finish(false); }, ctx.rng);
  }
  private finish(won: boolean): void {
    if (this.ended) return; this.ended = true; const s = this.sim.stats, E = won ? END.win : END.lose, { rng } = this.ctx, v = s.violations, stars = won ? (v <= 1 && s.perfect >= s.served * 0.5 ? 3 : v <= 3 ? 2 : 1) : 0; this.ctx.finish({ won, cash: won ? Math.min(300, 150 + s.perfect * 4 + s.best * 5 - v * 5) : Math.min(80, 30 + this.sim.shift * 12 + s.perfect * 2), headline: rng.pick(E.headlines), quip: rng.pick(E.quips), stats: [{ label: 'dishes served', value: String(s.served) }, { label: 'perfect plates', value: String(s.perfect) }, { label: 'best combo', value: `×${s.best}` }, { label: 'violations', value: String(v) }], stars });
  }

  // ---- every step ----
  update(dt: number): void {
    if (!this.warmed) { this.warmed = true; this.kit.settle(); } this.t += dt; this.later.update(dt); const { sim, ctx } = this;
    if (this.show) { this.show.update(dt); return; } if (this.party) { this.party.update(dt, ctx.camera); this.scenery(dt); if (this.party.done) this.finish(true); return; }
    if (this.mode === 'play') { if (this.bot) { const k = this.bot.step(sim, dt); if (k) this.press(k); } sim.step(dt, ctx.tuning); this.drain(); if (this.held && !sim.items.includes(this.held)) this.held = this.touch = null; this.teach(dt); this.hud.time(sim.clock / RULES.shift); this.quiet -= dt; this.slip -= dt; if (this.slip < 0 && !this.hud.talking) { this.slip = 30; this.say(CHEF.slips); } }
    this.scenery(dt); this.look(dt);
  }
  always(dt: number): void { this.hud.always(dt); }
  private scenery(dt: number): void {
    const { sim, kit } = this, k = this.ctx.tuning.kitchenTimers, has = (s: Slot): boolean => !!sim.at(s), cooking = (s: Slot): boolean => { const i = sim.at(s); return !!i && i.state === 'cook'; }, e = sim.trouble; kit.update(dt, { dirty: sim.dirty, power: sim.power, has, cooking, oven: 1 });
    const worry = SEATS.map((_, i) => { const o = sim.orders.find((q) => q.seat === i); return o ? 1 - o.left / o.max : -1; }); this.diners.update(dt, worry, sim.eating, !sim.power); this.chef.actor.talk = Math.max(this.chef.actor.talk, this.ctx.audio.voice.level('insideman')); this.chef.update(dt, sim); this.boss.update(dt); this.dishes.update(dt, sim, k, (i) => this.mode === 'play' && (i.state === 'ready' || i.state === 'burnt' || (i.state === 'cook' && sim.phase(i) !== 'raw')));
    // clocks over the heat
    this.dials.begin(); if (this.mode !== 'over') for (const i of sim.items) if (i.state === 'cook' || (i.state === 'held' && i.hot)) { const p = SPOTS[i.from === i.spot || i.state === 'cook' ? i.spot : i.from], ph = sim.phase(i), pulse = ph === 'gold' ? 0.5 + 0.5 * Math.sin(this.t * 16) : 0; this.dials.add(p.x, p.y + (i.spot.startsWith('hob') ? 0.82 : i.spot.startsWith('oven') ? 0.78 : 0.68), p.z + 0.3, 0.43 * (ph === 'gold' ? 1.12 + pulse * 0.1 : ph === 'smoke' ? 1 + 0.08 * Math.sin(this.t * 24) : 1), sim.dial(i), pulse); } this.dials.end();
    // fire, blue and otherwise
    this.flames.begin(dt); for (const s of ['hob0', 'hob1'] as const) if (sim.power && has(s)) this.flames.ring(SPOTS[s].x, TOP + 0.045, BACK, 0.2, 0.085, 9, true); if (sim.power) for (let i = 0; i < 7; i++) this.flames.tongue(SPOTS.oven0.x - 0.24 + i * 0.205, TOP + 0.04, WALL + 0.2, 0.3 + (i % 2) * 0.1, i); this.blaze = Math.max(0, this.blaze - dt * 1.3);
    for (const i of sim.items) if (i.recipe === 'pudding' && (MENU.pudding.steps.length === i.step || (i.state === 'work' && i.spot === 'torch' && this.blaze > 0))) { const q = this.dishes.at(i.id, this.b), g = 1 + this.blaze * 1.6; for (let n = 0; n < 3; n++) this.flames.tongue(q.x + (n - 1) * 0.09, q.y + 0.27, q.z + 0.06, (0.24 + (n === 1 ? 0.1 : 0)) * g, n + i.id, n !== 1); } if (this.kit && sim.man.job?.verb === 'flambe' && sim.man.t > 0.25) { const [x, y, z] = kit.torchTip; this.flames.tongue(x - 0.06, y - 0.16, z, 0.2, 5, true); }
    if (e?.kind === 'fire') { const s = SPOTS[e.spot], out = e.spot.startsWith('oven'), p = { x: s.x, y: s.y, z: s.z + (out ? 0.5 : 0) }; if (e.state === 'on') this.flames.fire(p.x, p.y + 0.06, p.z + 0.1, Math.min(1, e.t * 3) * (1 + 0.5 * (1 - e.left / e.max))); else if (e.state === 'handled') this.flames.fire(p.x, p.y + 0.06, p.z + 0.1, 0.75); } this.flames.end();
    // vapour
    this.steamT += dt; if (this.steamT > 0.13) { this.steamT = 0; const n = Math.floor(this.t / 0.13); for (const s of COOKERS) { const i = sim.at(s); if (!i || (i.state !== 'cook' && i.state !== 'burnt')) continue; const ph = sim.phase(i), p = SPOTS[s]; if (ph === 'smoke' || ph === 'burnt') this.steam.puff(p.x, p.y + 0.4, p.z + 0.1, 0.5, 0.62, '#3a2c42', 1, 1.2); else if (n % 2) this.steam.puff(p.x, p.y + (s.startsWith('hob') ? 0.46 : 0.34), p.z, 0.36, 0.3); } if (n % 5 === 0) this.steam.puff(-4.9 + Math.sin(n) * 0.4, kit.lasagna.height + 0.1, -0.1, 0.5, 0.2); if (n % 7 === 0) this.steam.puff(SPOTS.sink.x, TOP + 0.1, SPOTS.sink.z, 0.34, 0.14); if (e?.kind === 'fire') { const p = SPOTS[e.spot]; this.steam.puff(p.x, p.y + 0.3, p.z, 0.55, 0.5, '#4a3a52', 1.1, 1.3); } } this.steam.update(dt);
    // pads under whatever can take what you are holding, or needs a tap
    this.pads.begin(dt); if (this.held && this.mode === 'play') { const list = sim.targets(this.after(this.held)); for (const s of list) { const p = SPOTS[s]; if (s === 'pass') { const o = sim.ticketFor(this.held.recipe); this.pads.add(o ? SEATS[o.seat] : 0, 1.05, -1.2, 1.1, this.over === 'pass'); } else this.pads.add(p.x, p.y + (s.startsWith('hob') ? 0.46 : s.startsWith('fryer') ? 0.2 : 0.07), p.z + 0.02, s.startsWith('hob') ? 0.82 : 0.96, this.over === s); } } if (sim.dirty >= 4) this.pads.add(SPOTS.sink.x, TOP + 0.06, SPOTS.sink.z, 1.12, sim.dirty >= 6); this.pads.end();
    // the rat's progress
    if (e?.kind === 'rat' && e.state === 'on') { this.ratAt = this.ratX(); kit.rat.visible = true; kit.rat.position.set(this.ratAt, TOP, RAT.z); kit.rat.rotation.y = 0.75; kit.rat.scale.setScalar(1.25); } else if (this.flee > 0) { this.flee -= dt * 1.5; this.ratAt -= dt * 9; kit.rat.position.set(this.ratAt, TOP + Math.abs(Math.sin(this.flee * 14)) * 0.25, RAT.z); kit.rat.rotation.y = -1.3; if (this.flee <= 0) kit.rat.visible = false; }
    this.fx.update(dt); this.hud.update(dt); this.noise(); const warn = e?.kind === 'power' && e.state === 'warn' ? (Math.sin(this.t * 46) > 0.2 ? 0.5 : 0) : 0, dim = Math.max(warn, sim.power ? 0 : 1, (this.party?.dim ?? 0) * 0.58); this.dark = damp(this.dark, dim, dim > this.dark ? 22 : 9, dt); this.mood();
  }
  private mood(): void { const d = this.dark, L = this.ctx.stage.look; L.exposure = 1.02 * (1 - d * 0.7); L.shadowTint.setRGB(0.95 - d * 0.3, 0.94 - d * 0.1, 1.08 + d * 0.4); L.lightTint.setRGB(1.01 - d * 0.18, 1 - d * 0.06, 0.97 + d * 0.2); L.bloom = 0.55 + d * 0.5; this.rig.key.intensity = 3.5 * (1 - d * 0.5); }
  /** The pan-side hiss follows how much is frying, and how badly. */
  private noise(): void { let g = 0, c = 3800; if (this.mode === 'play' && this.sim.power) for (const s of COOKERS) { const i = this.sim.at(s); if (!i || i.state !== 'cook') continue; const p = this.sim.phase(i); g += (s.startsWith('fryer') ? 0.05 : s.startsWith('hob') ? 0.022 : 0.012) * (p === 'smoke' ? 1.9 : 1); if (p === 'smoke') c = 2400; } this.sizzle?.set({ gain: Math.min(0.14, g), cutoff: c }); }
  private look(dt: number): void { const c = this.ctx.camera, k = clamp(this.lean.step(dt), -0.2, 1) * 0.16; c.position.copy(this.home.pos); this.a.copy(this.home.at); if (Math.abs(k) > 1e-4) { this.a.lerp(this.leanTo, k * 1.6); c.position.lerp(this.leanTo, k); } c.lookAt(this.a); }

  /** First dish, one finger-sized step at a time. Afterwards only short reminders, once each. */
  private teach(dt: number): void {
    const { sim, ctx } = this; if (this.tipLeft > 0 && (this.tipLeft -= dt) <= 0) { ctx.ui.prompt(null); this.tipKey = ''; } const s = this.tut.step; if (!s) { const e = sim.trouble, on = e?.state === 'on'; this.hud.point(!on ? null : e!.kind === 'rat' ? this.screen(this.ratX() + 0.05, TOP + 0.66, RAT.z) : this.screen(SPOTS[e!.spot].x - (e!.kind === 'glaze' ? 0.34 : 0), SPOTS[e!.spot].y + { fire: 0.85, power: -0.06, glaze: -0.12, rat: 0 }[e!.kind], SPOTS[e!.spot].z + 0.2), e?.kind === 'power' || e?.kind === 'glaze'); return; } const i = sim.items.find((q) => q.recipe === 'tower'); let text: string | null = null, at: { x: number; y: number } | null = null; const over = (k: Spot, y: number): { x: number; y: number } => { const p = SPOTS[k]; return this.screen(p.x, p.y + y, p.z); };
    if (!sim.orders.length && !i) { /* wait for the ticket */ } else if (!i) { text = PROMPTS.dough; at = over('dough', 0.5); } else if (i.state === 'ready') { text = PROMPTS.glaze; at = over(i.spot, 0.62); } else if (i.state === 'cook') { const g = sim.phase(i) !== 'raw'; text = g ? PROMPTS.gold : PROMPTS.fry; if (g) at = over(i.spot, 1.0); } else if (i.state === 'work' || i.state === 'wait' || i.state === 'fly') text = null; ctx.ui.prompt(text); this.hud.point(at);
  }
  /** Press a station the way a thumb would, through the real screen. */
  private press(k: Spot | 'rat'): void { const p = k === 'rat' ? { x: this.ratX(), y: TOP + 0.24, z: RAT.z } : k === 'glaze' ? { x: SPOTS.glaze.x, y: SPOTS.glaze.y + 0.28, z: WALL + 0.3 } : { x: SPOTS[k].x, y: SPOTS[k].y + 0.16, z: SPOTS[k].z + 0.04 }, q = this.screen(p.x, p.y, p.z); this.ctx.input.tap(q.x, q.y); }

  /** A phone call can leave a running loop dead, so start it afresh. */
  resume(): void { this.sizzle?.stop(); this.sizzle = this.ctx.audio.loop('sizzle'); }
  pause(): void { this.drop(); this.sizzle?.set({ gain: 0 }); }
  unmount(): void { this.later.clear(); this.offs.forEach((f) => f()); this.sizzle?.stop(); this.chef.actor.dispose(); this.boss.dispose(); this.kit.dispose(); forgetFood(); }

  debug = {
    state: () => { const s = this.sim; return { mode: this.mode, shift: s.shift, clock: s.clock, orders: s.orders.map((o) => ({ recipe: o.recipe, seat: o.seat, left: o.left, item: o.item })), items: s.items.map((i) => ({ id: i.id, recipe: i.recipe, state: i.state, spot: i.spot, step: i.step, phase: s.phase(i) })), jobs: s.jobs.length, dirty: s.dirty, violations: s.violations, favorUsed: s.favorUsed, combo: s.combo, stats: { ...s.stats }, trouble: s.trouble ? { kind: s.trouble.kind, state: s.trouble.state, spot: s.trouble.spot } : null, power: s.power, help: s.help, offered: this.offered, over: s.over, tut: this.tut.step, held: this.held?.id ?? 0, party: !!this.party, show: !!this.show }; },
    win: () => { this.skipTo(SHIFT_COUNT - 1); this.sim.clock = 0.02; }, lose: () => { for (const w of ['burnt', 'plates', 'rat', 'late'] as const) if (!this.sim.over) this.sim.break(w, w === 'burnt' ? 'tower' : null); this.drain(); },
    auto: (on: boolean, tidy = false) => { this.bot = on ? new Bot(this.ctx.rng.fork(), tidy ? TIDY : CLUMSY) : null; }, shift: (n: number) => this.skipTo(n), close: () => { this.sim.clock = 0.02; }, event: (k: EventKind) => { this.sim.trouble = null; this.sim.begin(k); }, violate: (w: Why, r: Recipe | null = null) => { this.sim.break(w, r); this.drain(); }, tap: (k: Spot | 'rat') => this.press(k), where: (k: Spot) => this.screen(SPOTS[k].x, SPOTS[k].y + 0.14, SPOTS[k].z), spots: () => Object.fromEntries((Object.keys(SPOTS) as Spot[]).map((k) => [k, this.screen(SPOTS[k].x, SPOTS[k].y + 0.14, SPOTS[k].z)])),
    /** Put a finished dish in the Inside Man's path, so the next thing that happens is a slam. */
    plate: (r: Recipe = 'tower', perfect = true, seat = 1) => { const s = this.sim as unknown as { ids: number; gentle: boolean }; s.gentle = false; this.tut.step = 0; const id = s.ids++, o = { id, recipe: r, seat, left: 30, max: 36, item: 0 }; this.sim.orders = this.sim.orders.filter((q) => q.seat !== seat); this.sim.orders.push(o); this.hud.add(o); const from: Spot = r === 'tower' ? 'fount0' : r === 'pudding' ? 'torch' : r === 'soup' ? 'hob1' : 'oven0', i: Item = { id: s.ids++, recipe: r, step: MENU[r].steps.length, state: 'ready', spot: from, from, t: 0, cook: 0, hot: false, perfect, seat: -1, order: 0 }; this.sim.items.push(i); this.sim.drop(Object.assign(i, { state: 'held' }), 'auto'); this.drain(); },
    longest: () => { const all = [...Object.values(CHEF).flat(), ...Object.values(INSPECTOR).flat()] as string[], l = all.reduce((a, q) => (q.length > a.length ? q : a)); this.hud.speak('The Inside Man', l, P.rose, 9); return l; }, clean: () => { this.sim.gentle = false; this.tut.step = 0; this.ctx.ui.prompt(null); }, photos: (list: Array<{ kind: string; recipe: Recipe | null }>) => { const shots = list as Parameters<typeof photograph>[1]; this.hud.show(false); this.show = new Slideshow(this.ctx, shots, photograph(this.ctx, shots), () => {}, this.ctx.rng); return shots.length; }, slid: () => this.serveAt,
  } as unknown as Record<string, (...args: never[]) => unknown>;
  private skipTo(n: number): void { this.ctx.ui.layer.querySelectorAll('.im-veil').forEach((e) => e.remove()); this.later.clear(); this.begin(n, this.sim ?? null); this.sim.gentle = false; this.tut.step = 0; this.ctx.ui.prompt(null); }
}
export default (): GameModule => new Kitchen();
