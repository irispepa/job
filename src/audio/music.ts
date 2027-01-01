import { render, type Layer } from './synth';

/**
 * One heist theme, many arrangements. Patterns are 16 steps a bar. Bass and tune are written as
 * "note:length" tokens with "." for rests, so they stay readable and editable.
 */
interface Arrangement { bpm: number; swing: number; key: number; bass: string[]; tune: string[]; chords: string[]; drums: { kick: string; snap: string; hat: string }; voices: { tune: 'vibes' | 'brass' | 'whistle' | 'chip'; stab: 'brass' | 'vibes' | 'organ' | 'chip' }; level?: number }

// Theme in D minor: a sneaking bass, a question, and a smug answer.
const SNEAK = ['d2:3 . . d2 . f2 . . g2:3 . . g#2 . a2 . .', 'd2:3 . . c3 . a2 . . g2:3 . . f2 . e2 . .', 'g2:3 . . g2 . a#2 . . c3:3 . . c#3 . d3 . .', 'a2:3 . . a2 . g2 . . f2:3 . . e2 . c#2 . .'];
const THEME = ['. . d4:2 . f4 . g#4:5 . . . . g4 . f4 . .', 'd4:4 . . . . . a3 . c4 . d4:5 . . . . .', '. . g4:2 . a#4 . c5:5 . . . . a#4 . a4 . .', 'e4:3 . . g4 . . c#5:3 . . a4:5 . . . . .'];
const CH = ['d3 f3 a3', 'd3 f3 c4', 'a#3 d4 g3', 'c#4 e4 a3'];

export const ARRANGEMENTS = {
  hideout: { bpm: 92, swing: 0.3, key: 0, bass: SNEAK, tune: THEME, chords: CH, drums: { kick: 'x.......x.......', snap: '....x.......x...', hat: 'x..xx..xx..xx..x' }, voices: { tune: 'vibes', stab: 'vibes' }, level: 0.8 },
  muscle: { bpm: 126, swing: 0.1, key: 0, bass: SNEAK.map((b) => b.replace(/:3 \. \./g, ' . d2').replace('d2 . d2 d2', 'd2 . d2 d2')), tune: THEME, chords: CH, drums: { kick: 'x..x..x.x..x..x.', snap: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.' }, voices: { tune: 'brass', stab: 'brass' } },
  safecracker: { bpm: 84, swing: 0.25, key: 5, bass: ['d2:6 . . . . . . . a2:4 . . . . . . .', 'c2:6 . . . . . . . g2:4 . . . . . . .', 'a#1:6 . . . . . . . f2:4 . . . . . . .', 'a1:6 . . . . . . . e2:4 . . c#2 . . . .'], tune: ['. . . . d5 . a4 . f4:4 . . . . . . .', '. . . . c5 . g4 . e4:4 . . . . . . .', '. . . . a#4 . f4 . d4:4 . . . . . . .', '. . . . a4 . c#5 . e5:6 . . . . . . .'], chords: CH, drums: { kick: 'x...............', snap: '............x...', hat: '..x...x...x...x.' }, voices: { tune: 'vibes', stab: 'vibes' }, level: 0.7 },
  lookout: { bpm: 138, swing: 0, key: 3, bass: ['d2 . d3 . d2 . d3 . f2 . f3 . g2 . g3 .', 'd2 . d3 . d2 . d3 . c2 . c3 . a1 . a2 .', 'g2 . g3 . g2 . g3 . a#2 . a#3 . c3 . c2 .', 'a2 . a3 . a2 . g2 . f2 . e2 . c#2 . e2 .'], tune: ['d5:2 . f5 . a5:2 . g5 f5 g5:3 . . . d5 . . .', 'd5:2 . f5 . a5:2 . c6 a5 g5:4 . . . . . f5 .', 'g5:2 . a#5 . c6:2 . a#5 a5 g5:3 . . . f5 . g5 .', 'a5:2 . e5 . c#5:2 . e5 a5 a5:5 . . . . . . .'], chords: CH, drums: { kick: 'x...x...x...x...', snap: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx' }, voices: { tune: 'chip', stab: 'chip' }, level: 0.6 },
  insideman: { bpm: 148, swing: 0.28, key: -2, bass: ['d2:2 . a2 . d3:2 . a2 . d2:2 . f2 . g2 . g#2 .', 'a2:2 . e2 . c3:2 . a2 . d2:2 . c3 . a2 . f2 .', 'g2:2 . d2 . a#2:2 . g2 . c3:2 . g2 . e2 . c2 .', 'a2:2 . e2 . c#3:2 . a2 . a2 . g2 . f2 . e2 .'], tune: THEME, chords: CH, drums: { kick: 'x...x...x...x...', snap: '..x...x...x...x.', hat: 'x.xxx.xxx.xxx.xx' }, voices: { tune: 'whistle', stab: 'organ' } },
  driver: { bpm: 164, swing: 0, key: 2, bass: ['d2 d2 . d2 d2 . d2 . f2 f2 . g2 g2 . g#2 .', 'd2 d2 . d2 d2 . d2 . c3 c3 . a2 a2 . g2 .', 'g2 g2 . g2 g2 . g2 . a#2 a#2 . c3 c3 . c#3 .', 'a2 a2 . a2 a2 . g2 . f2 f2 . e2 e2 . c#2 .'], tune: THEME, chords: CH, drums: { kick: 'x..x..x.x..x..x.', snap: '....x..x....x...', hat: 'xxxxxxxxxxxxxxxx' }, voices: { tune: 'brass', stab: 'organ' } },
  finale: { bpm: 76, swing: 0.3, key: 0, bass: ['d2:6 . . . . . . . . . . . d2 . . .', 'd2:6 . . . . . . . . . . . c#2 . . .', 'g1:6 . . . . . . . . . . . g#1 . . .', 'a1:6 . . . . . . . . . . . a1 . c#2 .'], tune: ['. . . . . . . . . . . . . . . .', '. . . . d4 . f4 . g#4:6 . . . . . . .', '. . . . . . . . . . . . . . . .', '. . . . e4 . g4 . c#5:6 . . . . . . .'], chords: CH, drums: { kick: 'x...............', snap: '................', hat: 'x...x...x...x...' }, voices: { tune: 'vibes', stab: 'vibes' }, level: 0.8 },
  // Auld Lang Syne, traditional, played by people who have been at the sherry.
  party: { bpm: 132, swing: 0.2, key: 0,
    bass: ['f2:3 . . . c3:3 . . . f2:3 . . . c3:3 . . .', 'c3:3 . . . g2:3 . . . c3:3 . . . e2:3 . . .', 'f2:3 . . . c3:3 . . . f2:3 . . . a2:3 . . .', 'a#2:3 . . . f2:3 . . . a#2:3 . . . c3:3 . . .', 'f2:3 . . . c3:3 . . . f2:3 . . . c3:3 . . .', 'c3:3 . . . g2:3 . . . c3:3 . . . e2:3 . . .', 'd2:3 . . . a2:3 . . . g2:3 . . . c3:3 . . .', 'f2:3 . . . c3:3 . . . f2:3 . . . c3:3 . . .'],
    tune: ['f4:5 . . . . . f4:2 . f4:4 . . . a4:4 . . .', 'g4:5 . . . . . f4:2 . g4:4 . . . a4:4 . . .', 'f4:5 . . . . . f4:2 . a4:4 . . . c5:4 . . .', 'd5:10 . . . . . . . . . . . d5:4 . . .', 'c5:5 . . . . . a4:2 . a4:4 . . . f4:4 . . .', 'g4:5 . . . . . f4:2 . g4:4 . . . a4:4 . . .', 'f4:5 . . . . . d4:2 . d4:4 . . . c4:4 . . .', 'f4:10 . . . . . . . . . . . c4:4 . . .'],
    chords: ['f3 a3 c4', 'e3 g3 c4', 'f3 a3 c4', 'f3 a#3 d4', 'f3 a3 c4', 'e3 g3 c4', 'd3 g3 a#3', 'f3 a3 c4'], drums: { kick: 'x...x...x...x...', snap: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.' }, voices: { tune: 'brass', stab: 'organ' }, level: 1 },
} satisfies Record<string, Arrangement>;
export type TrackName = keyof typeof ARRANGEMENTS;

const NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
const freq = (n: string, key: number): number => { const m = /^([a-g]#?)(\d)$/.exec(n)!; return 440 * 2 ** ((NAMES.indexOf(m[1]) + (Number(m[2]) + 1) * 12 - 69 + key) / 12); };
const bar = (s: string): Array<{ n: string; len: number } | null> => { const t = s.split(/\s+/).map((x) => { if (x === '.') return null; const [n, l] = x.split(':'); return { n, len: Number(l ?? 1) }; }); while (t.length < 16) t.push(null); return t.slice(0, 16); };
const DRUMS: Record<'kick' | 'snap' | 'hat', Layer[]> = {
  kick: [{ kind: 'tone', f: 130, to: 44, decay: 0.22, gain: 0.9, slide: 0.06 }, { kind: 'noise', f: 1800, decay: 0.01, gain: 0.3 }],
  snap: [{ kind: 'noise', f: 1900, decay: 0.09, gain: 0.5, q: 1.3 }, { kind: 'noise', f: 2500, decay: 0.03, gain: 0.5, delay: 0.011 }, { kind: 'tone', f: 220, to: 170, decay: 0.07, gain: 0.3 }],
  hat: [{ kind: 'noise', f: 9000, decay: 0.045, gain: 0.3, mode: 'high' }],
};

export class Music {
  private track: TrackName | null = null; private step = 0; private nextAt = 0; private timer: ReturnType<typeof setInterval> | null = null;
  private bus: GainNode | null = null; private drums = new Map<string, AudioBuffer>(); private bars: { bass: ReturnType<typeof bar>[]; tune: ReturnType<typeof bar>[] } = { bass: [], tune: [] };
  /** 0 strips it to bass and hats; 1 is the full band. */
  intensity = 1;
  constructor(private readonly get: () => { ctx: AudioContext; out: AudioNode } | null) {}
  get current(): TrackName | null { return this.track; }

  play(name: TrackName | null): void {
    if (name === this.track) return;
    this.fade(); this.track = name; this.intensity = 1; this.step = 0; this.nextAt = 0;
    if (name) { const a: Arrangement = ARRANGEMENTS[name]; this.bars = { bass: a.bass.map(bar), tune: a.tune.map(bar) }; this.timer ??= setInterval(() => this.pump(), 60); } else if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }
  private fade(): void {
    const a = this.get(); if (!a || !this.bus) { this.bus = null; return; }
    const b = this.bus; b.gain.cancelScheduledValues(a.ctx.currentTime); b.gain.setTargetAtTime(0, a.ctx.currentTime, 0.12); setTimeout(() => b.disconnect(), 900); this.bus = null;
  }
  /** After a context rebuild nothing old is usable. */
  forget(): void { this.bus = null; this.drums.clear(); this.nextAt = 0; }
  private pump(): void {
    const a = this.get(); if (!a || !this.track || a.ctx.state !== 'running') return;
    const { ctx, out } = a, arr: Arrangement = ARRANGEMENTS[this.track], len = 60 / arr.bpm / 4;
    if (!this.bus) { this.bus = ctx.createGain(); this.bus.gain.value = arr.level ?? 0.85; this.bus.connect(out); }
    if (this.nextAt < ctx.currentTime) this.nextAt = ctx.currentTime + 0.06;
    while (this.nextAt < ctx.currentTime + 0.22) { this.play16(ctx, arr, this.nextAt + (this.step % 2 ? arr.swing * len : 0), len); this.nextAt += len; this.step++; }
  }
  private play16(ctx: AudioContext, a: Arrangement, t: number, len: number): void {
    const n = this.bars.bass.length, b = Math.floor(this.step / 16) % n, s = this.step % 16, loop = Math.floor(this.step / (16 * n)), full = this.intensity;
    const bass = this.bars.bass[b][s]; if (bass) this.bass(ctx, freq(bass.n, a.key), t, bass.len * len);
    if (full > 0.35 && (loop % 3 !== 1 || a.voices.tune === 'chip')) { const m = this.bars.tune[b][s]; if (m) this.tone(ctx, a.voices.tune, freq(m.n, a.key), t, m.len * len * 0.95, 0.15); }
    if (full > 0.2 && (s === 6 || (s === 14 && full > 0.7))) for (const c of a.chords[b % a.chords.length].split(' ')) this.tone(ctx, a.voices.stab, freq(c, a.key), t, len * 1.4, 0.045);
    for (const d of ['kick', 'snap', 'hat'] as const) if (a.drums[d][s] === 'x' && (d === 'hat' || full > 0.5)) this.drum(ctx, d, t, (s % 4 === 0 ? 1 : 0.65) * (d === 'hat' ? 0.3 : 0.55));
  }
  private env(ctx: AudioContext, t: number, peak: number, attack: number, hold: number, release: number): GainNode { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.setTargetAtTime(peak * 0.7, t + attack, hold * 0.5 + 0.02); g.gain.setTargetAtTime(0, t + hold, release); g.connect(this.bus!); return g; }
  private osc(ctx: AudioContext, type: OscillatorType, f: number, t: number, end: number, to: AudioNode, gain = 1): OscillatorNode { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; if (gain === 1) o.connect(to); else { const g = ctx.createGain(); g.gain.value = gain; o.connect(g).connect(to); } o.start(t); o.stop(end); return o; }
  private bass(ctx: AudioContext, f: number, t: number, len: number): void { const e = this.env(ctx, t, 0.34, 0.008, len * 0.85, 0.05), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.setTargetAtTime(260, t, 0.09); lp.connect(e); this.osc(ctx, 'triangle', f, t, t + len + 0.4, lp); this.osc(ctx, 'sawtooth', f, t, t + len + 0.4, lp, 0.35); }
  private tone(ctx: AudioContext, v: string, f: number, t: number, len: number, g: number): void {
    const end = t + len + 0.9;
    if (v === 'vibes') { const e = this.env(ctx, t, g * 1.3, 0.003, 0.05, 0.28); this.osc(ctx, 'sine', f, t, end + 0.6, e); this.osc(ctx, 'sine', f * 4, t, end, e, 0.22); }
    else if (v === 'chip') { const e = this.env(ctx, t, g * 0.5, 0.002, len * 0.7, 0.03); this.osc(ctx, 'square', f, t, end, e); }
    else if (v === 'organ') { const e = this.env(ctx, t, g * 0.9, 0.008, len, 0.04); this.osc(ctx, 'sine', f, t, end, e); this.osc(ctx, 'sine', f * 2, t, end, e, 0.5); this.osc(ctx, 'sine', f * 3, t, end, e, 0.3); }
    else if (v === 'whistle') { const e = this.env(ctx, t, g * 0.9, 0.03, len, 0.06), o = this.osc(ctx, 'sine', f * 2, t, end, e), l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = 5.6; d.gain.value = f * 0.018; l.connect(d).connect(o.frequency); l.start(t + 0.1); l.stop(end); }
    else { const e = this.env(ctx, t, g * 0.85, 0.022, len, 0.07), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.2; lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.linearRampToValueAtTime(f * 5, t + 0.06); lp.frequency.setTargetAtTime(f * 2.6, t + 0.08, 0.15); lp.connect(e); this.osc(ctx, 'sawtooth', f, t, end, lp); this.osc(ctx, 'sawtooth', f * 1.006, t, end, lp, 0.6); }
  }
  private drum(ctx: AudioContext, d: 'kick' | 'snap' | 'hat', t: number, gain: number): void {
    let b = this.drums.get(d); if (!b) { const s = render(DRUMS[d], 3, 0); b = ctx.createBuffer(1, s.length, 44100); b.copyToChannel(s, 0); this.drums.set(d, b); }
    const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = b; g.gain.value = gain; n.connect(g).connect(this.bus!); n.start(t);
  }
}
