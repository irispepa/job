import { render, RATE, type Layer } from './synth';
import { SOUNDS, type SoundName } from './sounds';
import { Music } from './music';
import { Voice } from './voice';
import { Rng } from '../core/rng';
import type { Settings } from '../core/save';

const TAKES = 4;
export interface PlayOpts { gain?: number; rate?: number; pan?: number; delay?: number; /** 0 dry to 1 wet. */ room?: number }
export interface LoopHandle { set(o: { gain?: number; rate?: number; cutoff?: number }): void; stop(): void }

/** Web Audio with buses, a small room, and recovery from phone calls. Obeys the silent switch. */
export class Audio {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private sfx!: GainNode; private musicBus!: GainNode; private voiceBus!: GainNode; private room!: GainNode;
  private takes = new Map<string, AudioBuffer[]>(); private custom = new Map<string, Layer[]>(); private last = new Map<string, number>();
  private readonly rng = new Rng(2027); private unlocked = false; private stuck = 0;
  readonly music = new Music(() => (this.ctx && this.unlocked ? { ctx: this.ctx, out: this.musicBus } : null));
  readonly voice = new Voice(() => (this.ctx && this.unlocked && this.ctx.state === 'running' ? { ctx: this.ctx, out: this.voiceBus } : null));

  constructor(private readonly settings: () => Settings) {
    // "ambient" follows the ring/silent switch and lets the player's own music carry on.
    try { const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (s) s.type = 'ambient'; } catch { /* older iOS: ambient is the default */ }
    const wake = () => this.unlock();
    for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, { capture: true, passive: true });
  }

  private open(): void {
    const C = window.AudioContext; if (!C) return;
    const ctx = (this.ctx = new C({ latencyHint: 'interactive' })), comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.18;
    this.master = ctx.createGain(); this.master.connect(comp).connect(ctx.destination);
    const bus = () => { const g = ctx.createGain(); g.connect(this.master); return g; };
    this.sfx = bus(); this.musicBus = bus(); this.voiceBus = bus(); this.room = ctx.createGain();
    const conv = ctx.createConvolver(), n = Math.floor(ctx.sampleRate * 0.55), ir = ctx.createBuffer(2, n, ctx.sampleRate), r = new Rng(8);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { lp += (r.next() * 2 - 1 - lp) * 0.45; d[i] = lp * Math.exp((-7 * i) / n) * (i < 300 ? i / 300 : 1); } }
    conv.buffer = ir; this.room.gain.value = 0.55; this.room.connect(conv).connect(this.master);
    const send = ctx.createGain(); send.gain.value = 0.1; this.voiceBus.connect(send).connect(this.room);
    this.applySettings();
  }
  /** Called on every touch. Starts, resumes, or rebuilds audio if iOS has left it dead after an interruption. */
  unlock(): void {
    if (!this.ctx) this.open(); const ctx = this.ctx; if (!ctx) return;
    this.unlocked = true;
    if (ctx.state === 'running') { this.stuck = 0; return; }
    void ctx.resume().catch(() => {});
    if (++this.stuck > 3) { this.stuck = 0; void ctx.close().catch(() => {}); this.ctx = null; this.takes.clear(); this.music.forget(); this.open(); void (this.ctx as AudioContext | null)?.resume().catch(() => {}); }
  }
  suspend(): void { this.voice.stop(); if (this.ctx?.state === 'running') void this.ctx.suspend().catch(() => {}); }
  resume(): void { if (this.unlocked && this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {}); }
  get state(): string { return this.ctx?.state ?? 'closed'; }

  applySettings(): void {
    if (!this.ctx) return; const s = this.settings(), t = this.ctx.currentTime;
    this.sfx.gain.setTargetAtTime(s.sound * 0.9, t, 0.02); this.voiceBus.gain.setTargetAtTime(s.sound * 0.75, t, 0.02); this.musicBus.gain.setTargetAtTime(s.music * 0.6, t, 0.05);
  }
  /** Add or replace a game's own sound. */
  define(name: string, layers: Layer[]): void { this.custom.set(name, layers); this.takes.delete(name); }
  /** Render ahead of time, during loading. */
  prepare(names: string[]): void { if (this.ctx) for (const n of names) this.buffers(n); }

  private buffers(name: string): AudioBuffer[] {
    let b = this.takes.get(name); if (b) return b;
    const layers = this.custom.get(name) ?? SOUNDS[name as SoundName]; if (!layers) throw new Error(`Unknown sound: ${name}`);
    b = Array.from({ length: TAKES }, (_, i) => { const s = render(layers, i + 1), a = this.ctx!.createBuffer(1, s.length, RATE); a.copyToChannel(s, 0); return a; });
    this.takes.set(name, b); return b;
  }
  play(name: SoundName | (string & {}), o: PlayOpts = {}): void {
    const ctx = this.ctx; if (!ctx || !this.unlocked || ctx.state !== 'running') return;
    const b = this.buffers(name); let i = this.rng.int(0, b.length - 1); if (i === this.last.get(name)) i = (i + 1) % b.length; this.last.set(name, i);
    const src = ctx.createBufferSource(); src.buffer = b[i]; src.playbackRate.value = (o.rate ?? 1) * this.rng.range(0.97, 1.03);
    const g = ctx.createGain(); g.gain.value = o.gain ?? 0.8; src.connect(g); let tail: AudioNode = g;
    if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); g.connect(p); tail = p; }
    tail.connect(this.sfx); const wet = o.room ?? 0.18; if (wet > 0) { const w = ctx.createGain(); w.gain.value = wet * this.settings().sound; tail.connect(w).connect(this.room); }
    src.start(ctx.currentTime + (o.delay ?? 0));
  }
  /** Continuous sound: engines, sizzling, lasers. */
  loop(kind: 'engine' | 'sizzle' | 'hum' | 'screech' | 'wind' | 'siren'): LoopHandle {
    const ctx = this.ctx; if (!ctx) return { set: () => {}, stop: () => {} };
    const out = ctx.createGain(), f = ctx.createBiquadFilter(); out.gain.value = 0; f.type = 'lowpass'; f.connect(out).connect(this.sfx); const src: Array<{ n: AudioScheduledSourceNode; p: AudioParam; base: number }> = [];
    const osc = (type: OscillatorType, hz: number, g: number): OscillatorNode => { const n = ctx.createOscillator(), a = ctx.createGain(); n.type = type; n.frequency.value = hz; a.gain.value = g; n.connect(a).connect(f); n.start(); src.push({ n, p: n.frequency, base: hz }); return n; };
    const hiss = (g: number) => { const n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0), a = ctx.createGain(); for (let i = 0; i < d.length; i++) d[i] = this.rng.next() * 2 - 1; n.buffer = b; n.loop = true; a.gain.value = g; n.connect(a).connect(f); n.start(); src.push({ n, p: n.playbackRate, base: 1 }); };
    if (kind === 'engine') { osc('sawtooth', 55, 0.5); osc('square', 27.5, 0.35); osc('triangle', 110, 0.3); hiss(0.05); f.frequency.value = 500; }
    else if (kind === 'sizzle') { hiss(0.5); f.type = 'highpass'; f.frequency.value = 3800; }
    else if (kind === 'hum') { osc('sine', 110, 0.5); osc('triangle', 220.8, 0.25); osc('sawtooth', 440, 0.04); f.frequency.value = 900; }
    else if (kind === 'screech') { hiss(0.5); osc('sawtooth', 920, 0.1); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 2.4; }
    else if (kind === 'siren') { const o = osc('triangle', 760, 0.5), l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = 0.9; d.gain.value = 190; l.connect(d).connect(o.frequency); l.start(); src.push({ n: l, p: l.frequency, base: 0.9 }); f.frequency.value = 2400; }
    else { hiss(0.4); f.type = 'bandpass'; f.frequency.value = 480; f.Q.value = 0.6; }
    let live = true;
    return {
      set: (o) => { if (!live) return; const t = ctx.currentTime; if (o.gain !== undefined) out.gain.setTargetAtTime(o.gain, t, 0.04); if (o.cutoff !== undefined) f.frequency.setTargetAtTime(o.cutoff, t, 0.05); if (o.rate !== undefined) for (const s of src) s.p.setTargetAtTime(s.base * o.rate, t, 0.05); },
      stop: () => { if (!live) return; live = false; out.gain.setTargetAtTime(0, ctx.currentTime, 0.05); setTimeout(() => { for (const s of src) try { s.n.stop(); } catch { /* ended */ } out.disconnect(); }, 350); },
    };
  }
  /** Drop a game's private sounds when it unmounts. */
  forgetCustom(): void { for (const n of this.custom.keys()) this.takes.delete(n); this.custom.clear(); }
  update(dt: number): void { this.voice.update(dt); }
}
