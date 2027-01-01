import * as THREE from 'three';
import { GAME_IDS, type GameContext, type GameId, type GameModule, type GameResult, type PlaceId } from './types';
import { PLACES, LOADING } from './places';
import { Stage, defaultLook, disposeTree } from './stage';
import { Input } from './input';
import { Feel } from './feel';
import { Save } from './save';
import { Rng } from './rng';
import { loadTuning, storeTuning, type Tuning } from './tuning';
import { Audio } from '../audio/audio';
import type { TrackName } from '../audio/music';
import { Ui, h, ICON } from '../ui/ui';
import { Links } from '../links/registry';
import type { Link, LinkId } from '../links/links';
import { Portraits } from '../characters/portraits';
import { nextJob } from './route';
import { Results, type ResultInfo } from '../results/results';
import { settingsSheet } from '../ui/settings';

export const STEP = 1 / 60;
const MAX_STEPS = 4;
type Where = PlaceId | 'results';

export interface TestHandle {
  where(): Where; busy(): boolean; go(place: PlaceId): Promise<void>;
  /** Stop real time; `step` then drives the game. */ manual(on: boolean): void; step(frames: number, render?: boolean): void;
  save: Save; links: Links; tuning: Tuning; input: Input; feel: Feel; stage: Stage; ui: Ui; audio: Audio;
  module(): GameModule | null; debug(): Record<string, (...args: never[]) => unknown>; win(id: GameId): void; /** End the current game with this result. */ finish(r: GameResult): void; grant(id: LinkId): void; seed(n: number): void; stats(): Record<string, number>; frames: number[]; errors: string[];
}

/** Boots the game, owns the loop, moves between places and looks after saving, pausing and loading. */
export class Shell {
  readonly stage: Stage; readonly input: Input; readonly feel: Feel; readonly audio: Audio; readonly ui: Ui; readonly save: Save; readonly links: Links; readonly tuning: Tuning;
  readonly portraits: Portraits;
  private module: GameModule | null = null; private scene = new THREE.Scene(); private camera: THREE.PerspectiveCamera | THREE.OrthographicCamera = new THREE.PerspectiveCamera(); private offResize: (() => void) | null = null;
  where: Where = 'hideout'; busy = true; private paused = false; private portrait = false; private sheet: HTMLElement | null = null;
  private last = 0; private acc = 0; private manual = false; private readonly frames: number[] = []; private seed = 0; private readonly errors: string[] = [];
  private readonly iris: HTMLElement; private readonly hole: HTMLElement; private readonly bar: HTMLElement; private readonly rotate: HTMLElement; private readonly pauseBtn: HTMLElement;
  private token = 0;

  constructor(private readonly root: HTMLElement) {
    const canvas = h('canvas', '', '', root); canvas.id = 'view';
    this.save = new Save(safeStorage()); this.tuning = loadTuning(); this.links = new Links(this.save);
    this.stage = new Stage(canvas); this.input = new Input(canvas); this.feel = new Feel(this.stage, () => this.save.data.settings.shake);
    this.audio = new Audio(() => this.save.data.settings); this.ui = new Ui(root, this.audio); this.portraits = new Portraits(this.stage, this.save);
    this.ui.portrait = (w) => this.portraits.get(w); this.ui.onHelp = (l) => this.followLink(l);
    this.pauseBtn = this.ui.round(ICON.pause, 'Pause', () => this.openPause(), this.ui.root); this.pauseBtn.id = 'pause';
    this.iris = h('div', 'on hold', '<div class="hole"></div><div class="load"><div class="big"></div><p></p><div class="bar"><i></i></div></div>', root); this.iris.id = 'iris'; this.hole = this.iris.querySelector('.hole')!; this.bar = this.iris.querySelector('.bar i')!; this.setIris(0);
    this.rotate = h('div', '', '<div><div class="phone">ow</div><div class="big">Turn your phone</div><p>This is a wide crime.<br>Nothing happening? Your rotation lock is on. Very secure. Turn it off.</p></div>', root); this.rotate.id = 'rotate';
    this.listen();
  }

  private listen(): void {
    const size = () => { this.stage.resize(); this.checkPortrait(); };
    new ResizeObserver(size).observe(this.root); addEventListener('orientationchange', () => setTimeout(size, 250)); size();
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.audio.suspend(); this.openPause(true); } else { this.audio.resume(); this.last = 0; } });
    addEventListener('pagehide', () => this.audio.suspend()); addEventListener('pageshow', () => this.audio.resume());
    for (const e of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu', 'selectstart']) document.addEventListener(e, (x) => x.preventDefault());
    document.addEventListener('touchmove', (e) => { if (!(e.target as HTMLElement).closest?.('.sheet, .scroll')) e.preventDefault(); }, { passive: false });
    this.stage.canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); this.stage.canvas.addEventListener('webglcontextrestored', () => location.reload());
    addEventListener('error', (e) => this.errors.push(String(e.message))); addEventListener('unhandledrejection', (e) => this.errors.push(String(e.reason)));
  }
  private checkPortrait(): void {
    const p = this.stage.height > this.stage.width; if (p === this.portrait) return; this.portrait = p; this.rotate.classList.toggle('on', p); this.input.releaseAll();
    if (p) { this.module?.pause?.(); this.audio.suspend(); } else { this.audio.resume(); if (!this.paused) this.module?.resume?.(); }
  }

  async start(): Promise<void> {
    if (__TEST__) this.expose();
    requestAnimationFrame(this.tick);
    await this.goTo('hideout');
  }

  // ---- loop ----
  private readonly tick = (now: number): void => {
    requestAnimationFrame(this.tick); if (this.manual) return;
    const dt = this.last ? (now - this.last) / 1000 : STEP; this.last = now;
    this.acc = Math.min(this.acc + dt, STEP * MAX_STEPS); let stepped = false;
    while (this.acc >= STEP - 1e-4) { this.acc -= STEP; this.step(); stepped = true; }
    if (stepped) { const t = performance.now(); this.draw(); if (__TEST__) { this.frames.push(performance.now() - t); if (this.frames.length > 1200) this.frames.shift(); } }
  };
  private step(): void {
    if (this.portrait || this.paused) return;
    this.audio.update(STEP);
    if (this.busy || !this.module) return;
    if (this.feel.freezeFrames > 0) this.feel.freezeFrames--; else this.module.update(STEP);
    if (!this.module) return;
    this.module.always?.(STEP); this.feel.step(STEP); this.ui.update(STEP); this.input.endStep();
  }
  private draw(): void { if (this.busy || this.portrait) return; this.feel.apply(this.camera); this.stage.render(this.scene, this.camera); this.feel.restore(this.camera); }

  // ---- travel ----
  async goTo(place: PlaceId): Promise<void> {
    const token = ++this.token, L = LOADING[place]; this.closeSheet();
    this.iris.querySelector('.big')!.textContent = L.title; this.iris.querySelector('p')!.textContent = L.lines[Math.floor(Math.random() * L.lines.length)]; this.bar.style.width = '0%';
    await this.irisTo(0); if (token !== this.token) return; this.iris.classList.add('hold');
    try {
      const make = await PLACES[place]().catch((e: unknown) => this.stale(e)); if (token !== this.token) return;
      await this.swap(place, make()); if (token !== this.token) return;
    } catch (err) {
      console.error(err); this.errors.push(String(err)); this.unmount();
      if (place !== 'hideout') { this.iris.classList.remove('hold'); await this.goTo('hideout'); this.ui.toast('That did not go to plan. Try again.'); }
      else { this.iris.querySelector('.big')!.textContent = 'The plan fell over'; this.iris.querySelector('p')!.textContent = 'Close the game and open it again.'; }
      return;
    }
    this.iris.classList.remove('hold'); this.busy = false; this.draw(); await this.irisTo(1);
    if (place === 'hideout' && !this.manual) { const next = nextJob(this.save.data.won) ?? 'finale'; setTimeout(() => void PLACES[next]().catch(() => {}), 1500); } // fetch the likely next place while they look around
  }
  /** A download failed, usually because a newer version was published while this one was open. Reload once to pick it up. */
  private stale(e: unknown): never | Promise<never> {
    const key = 'the-job.reloaded', last = Number(sessionStorage.getItem(key) ?? 0); if (__TEST__ || Date.now() - last < 30_000) throw e;
    sessionStorage.setItem(key, String(Date.now())); location.reload(); return new Promise(() => {});
  }
  private unmount(): void {
    this.busy = true; const m = this.module; this.module = null; try { m?.unmount(); } catch (e) { console.error(e); }
    disposeTree(this.scene); this.offResize?.(); this.offResize = null; this.input.reset(); this.feel.reset(); this.ui.clear(); this.audio.voice.stop(); this.audio.forgetCustom(); this.stage.renderer.renderLists.dispose();
  }
  private async swap(where: Where, module: GameModule): Promise<void> {
    this.unmount(); this.where = where; this.paused = false; this.stage.look = defaultLook(); this.scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(50, this.stage.aspect, 0.05, 200); this.camera = cam;
    this.offResize = this.stage.onResize(() => { const c = this.camera as THREE.PerspectiveCamera; if (c.isPerspectiveCamera) { c.aspect = this.stage.aspect; c.updateProjectionMatrix(); } });
    const game = (GAME_IDS as readonly string[]).includes(where) ? (where as GameId) : null;
    const ctx: GameContext = {
      stage: this.stage, scene: this.scene, camera: cam, input: this.input, feel: this.feel, audio: this.audio, ui: this.ui, links: this.links.viewFor(game), tuning: this.tuning, save: this.save, rng: new Rng(this.seed || (Date.now() & 0xffffffff)),
      useCamera: (c) => { this.camera = c; }, finish: (r) => { if (game) void this.finish(game, r); }, goTo: (p) => void this.goTo(p), progress: (k) => { this.bar.style.width = `${Math.round(k * 92)}%`; },
    };
    const music: TrackName = where === 'results' ? 'hideout' : where; this.audio.music.play(music);
    this.pauseBtn.style.display = where === 'hideout' || where === 'results' ? 'none' : '';
    await module.mount(ctx); this.module = module; await this.stage.compile(this.scene, this.camera); this.last = 0; this.acc = 0;
  }

  /** Record a finished run, pay out, hand over the favor and show the result. */
  private async finish(game: GameId, r: GameResult): Promise<void> {
    if (this.busy) return; this.busy = true; const token = ++this.token, first = r.won && !this.save.data.won[game], trip = this.save.data.returnTo, back = trip && this.save.data.tripTo === game ? trip : null; // only if this is the game the trip was for
    this.save.change((d) => { d.plays[game]++; if (r.won) d.won[game] = true; else d.losses[game]++; d.cash += r.cash; d.earned += r.cash; d.best[game] = Math.max(d.best[game], r.stars ?? 0); d.last = { game, won: r.won }; });
    const favor = r.won ? this.links.grantFrom(game) : null; if (r.won && back) this.save.change((d) => { d.tripTo = back; d.returnTo = d.trail.pop() ?? null; if (!d.returnTo) d.tripTo = null; });
    const info: ResultInfo = { game, result: r, first, favor, back: r.won && back && back !== game ? back : null, retry: () => void this.goTo(game), go: (p) => void this.goTo(p) };
    await this.irisTo(0); if (token !== this.token) return; await this.swap('results', new Results(info)); this.busy = false; this.draw(); await this.irisTo(1);
  }
  /** Help trips nest: each one remembers where it set off from, and wins lead back one step at a time. */
  private followLink(link: Link): void { this.save.change((d) => { d.trail = [...d.trail, ...(d.returnTo ? [d.returnTo] : [])].filter((g) => g !== link.from && g !== link.to); d.returnTo = link.to; d.tripTo = link.from; }); void this.goTo(link.from); }

  // ---- iris wipe, in the shape of a doughnut ----
  private irisK = 0;
  private setIris(k: number): void { this.irisK = k; const full = Math.hypot(this.root.clientWidth, this.root.clientHeight) / 10 + 4; this.hole.style.setProperty('--s', String(Math.max(0.0001, k * full))); this.iris.classList.toggle('on', k < 1); }
  private irisTo(k: number): Promise<void> {
    if (this.irisK === k) return Promise.resolve(); if (this.manual || document.hidden) { this.setIris(k); return Promise.resolve(); }
    this.audio.play('whoosh', { gain: 0.5, rate: k ? 1.15 : 0.9 });
    return new Promise((done) => { const from = this.irisK, t0 = performance.now(), dur = k ? 420 : 300; const run = () => { const t = Math.min(1, (performance.now() - t0) / dur), e = k ? t * t * t : 1 - (1 - t) ** 3; this.setIris(from + (k - from) * e); if (t < 1) requestAnimationFrame(run); else done(); }; run(); });
  }

  // ---- pause ----
  openPause(quiet = false): void {
    if (this.busy || this.paused || this.where === 'hideout' || this.where === 'results') return;
    this.paused = true; this.module?.pause?.(); this.input.releaseAll(); if (!quiet) this.audio.play('back'); this.audio.voice.stop(); this.audio.music.intensity = 0.3;
    const veil = h('div', 'veil', '', this.ui.root), s = h('div', 'card sheet', '<h2 class="big">Hold it</h2>', veil), st = h('div', 'stack', '', s); this.sheet = veil; st.style.gridTemplateColumns = '1fr 1fr';
    this.ui.button('Carry on', () => this.closeSheet(), 'pink', st); let sure = false; const over = this.ui.button('Start over', () => { if (!sure) { sure = true; over.textContent = 'Lose it all? Tap again'; return; } this.save.change((d) => { for (const k of RESTART(this.where)) delete d.notes[k]; }); void this.goTo(this.where as PlaceId); }, 'plain', st); over.dataset.act = 'restart';
    this.ui.button('Hideout', () => { this.save.change((d) => { d.returnTo = null; d.tripTo = null; d.trail = []; }); void this.goTo('hideout'); }, 'plain', st); this.ui.button('Settings', () => settingsSheet(this.ui, this.save, this.audio, false), 'plain', st);
  }
  closeSheet(): void { this.sheet?.remove(); this.sheet = null; if (this.paused) { this.paused = false; this.last = 0; this.audio.music.intensity = 1; this.module?.resume?.(); } }

  storeTuning(): void { storeTuning(this.tuning); }
  private expose(): void {
    const s = this; // eslint-disable-line @typescript-eslint/no-this-alias
    window.__game = {
      where: () => s.where, busy: () => s.busy, go: (p) => s.goTo(p), manual: (on) => { s.manual = on; s.last = 0; }, step: (n, render = true) => { for (let i = 0; i < n; i++) s.step(); if (render) s.draw(); },
      save: s.save, links: s.links, tuning: s.tuning, input: s.input, feel: s.feel, stage: s.stage, ui: s.ui, audio: s.audio, module: () => s.module, debug: () => s.module?.debug ?? {},
      finish: (r) => { void s.finish(s.where as GameId, r); },
      win: (id) => { s.save.change((d) => { d.won[id] = true; }); s.links.grantFrom(id); }, grant: (id) => s.links.grant(id), seed: (n) => { s.seed = n; },
      stats: () => ({ ...s.stage.stats, geometries: s.stage.renderer.info.memory.geometries, textures: s.stage.renderer.info.memory.textures, programs: s.stage.renderer.info.programs?.length ?? 0 }), frames: s.frames, errors: s.errors,
    };
  }
}
/** What "Start over" forgets. Each game keeps its place under its own checkpoint. */
const RESTART = (where: Where): string[] => [`${where}.checkpoint`, ...(where === 'safecracker' ? ['safecracker.solved'] : [])];
const safeStorage = (): Storage | null => { try { return window.localStorage; } catch { return null; } };
