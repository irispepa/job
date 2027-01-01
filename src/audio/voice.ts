import type { CrewId } from '../core/types';
import { Rng } from '../core/rng';

interface VoiceSpec { pitch: number; range: number; rate: number; formant: number; wave: OscillatorType; gain: number; breath: number; fall: number }
/** Five voices you can tell apart with your eyes shut. */
const VOICES: Record<CrewId | 'robot', VoiceSpec> = {
  muscle: { pitch: 158, range: 0.14, rate: 6.1, formant: 0.95, wave: 'triangle', gain: 1.0, breath: 0.12, fall: -0.14 },
  safecracker: { pitch: 205, range: 0.42, rate: 7.6, formant: 1.12, wave: 'sawtooth', gain: 1.0, breath: 0.16, fall: 0.25 },
  lookout: { pitch: 232, range: 0.05, rate: 4.9, formant: 1.25, wave: 'triangle', gain: 0.95, breath: 0.22, fall: -0.2 },
  insideman: { pitch: 128, range: 0.3, rate: 7.0, formant: 0.88, wave: 'sawtooth', gain: 0.7, breath: 0.08, fall: 0.06 },
  driver: { pitch: 176, range: 0.24, rate: 9.2, formant: 1.06, wave: 'square', gain: 0.55, breath: 0.1, fall: 0.3 },
  robot: { pitch: 262, range: 0.1, rate: 6.4, formant: 1.4, wave: 'square', gain: 0.45, breath: 0, fall: 0.12 },
};
export type Speaker = keyof typeof VOICES;
const VOWELS: Record<string, [number, number]> = { a: [760, 1250], e: [500, 1850], i: [310, 2250], o: [470, 850], u: [330, 760], y: [320, 2100] };

interface Syllable { t: number; dur: number; vowel: string; stress: number; hard: boolean; end: boolean }
/** Turns real text into nonsense with the same rhythm, so lines still feel like themselves. */
export function syllables(text: string, rate: number): Syllable[] {
  const out: Syllable[] = []; let t = 0.02;
  for (const word of text.split(/\s+/)) {
    const clean = word.toLowerCase().replace(/[^a-z]/g, ''), groups = clean.match(/[^aeiouy]*[aeiouy]+/g) ?? (clean ? [`${clean}u`] : []), loud = /[A-Z]{2}/.test(word), stop = /[.!?]/.test(word), comma = /[,;:]/.test(word);
    groups.forEach((g, i) => { const dur = ((i === groups.length - 1 ? 1.25 : 0.9) * (loud ? 1.1 : 1)) / rate; out.push({ t, dur, vowel: g.match(/[aeiouy]/)![0], stress: i === 0 ? 1 : 0.7, hard: /[bcdgkpqtxz]/.test(g), end: stop && i === groups.length - 1 }); t += dur; });
    t += stop ? 0.2 : comma ? 0.12 : 0.03;
  }
  return out;
}

/** Speech bookkeeping runs on game time, so mouths move in tests and on mute too. */
export class Voice {
  private speaking: { who: Speaker; t: number; syl: Syllable[]; end: number } | null = null;
  private nodes: AudioScheduledSourceNode[] = [];
  private readonly rng = new Rng(404);
  constructor(private readonly get: () => { ctx: AudioContext; out: AudioNode } | null) {}

  /** Returns how long the line lasts, in seconds. */
  speak(who: Speaker, text: string): number {
    this.stop();
    const v = VOICES[who], syl = syllables(text, v.rate), end = (syl.at(-1)?.t ?? 0) + (syl.at(-1)?.dur ?? 0);
    this.speaking = { who, t: 0, syl, end };
    const a = this.get(); if (!a) return end;
    const { ctx, out } = a, t0 = ctx.currentTime + 0.03;
    const osc = ctx.createOscillator(); osc.type = v.wave; const amp = ctx.createGain(); amp.gain.value = 0;
    const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), body = ctx.createBiquadFilter(), mix = ctx.createGain();
    f1.type = f2.type = 'bandpass'; f1.Q.value = 5; f2.Q.value = 8; body.type = 'lowpass'; body.frequency.value = 420 * v.formant;
    const g1 = ctx.createGain(), g2 = ctx.createGain(), g0 = ctx.createGain(); g1.gain.value = 1.5; g2.gain.value = 1.0; g0.gain.value = 0.3; mix.gain.value = 0.55 * v.gain;
    osc.connect(amp); amp.connect(f1).connect(g1).connect(mix); amp.connect(f2).connect(g2).connect(mix); amp.connect(body).connect(g0).connect(mix); mix.connect(out);
    syl.forEach((s, i) => {
      const at = t0 + s.t, rise = s.end ? v.fall : 0, p = v.pitch * (1 + this.rng.range(-v.range, v.range) * 0.6 + v.range * s.stress * 0.4) * (1 - 0.1 * (i / syl.length)), [a1, a2] = VOWELS[s.vowel];
      osc.frequency.setTargetAtTime(p, at, 0.012); osc.frequency.setTargetAtTime(p * (1 + rise), at + s.dur * 0.45, 0.06);
      f1.frequency.setTargetAtTime(a1 * v.formant, at, 0.018); f2.frequency.setTargetAtTime(a2 * v.formant, at, 0.022);
      amp.gain.setTargetAtTime(0.5 + s.stress * 0.4, at, s.hard ? 0.006 : 0.018); amp.gain.setTargetAtTime(0.02, at + s.dur * 0.68, 0.022);
      if (s.hard || v.breath > 0.15) {
        const n = ctx.createBufferSource(), ng = ctx.createGain(), nf = ctx.createBiquadFilter(), len = Math.floor(ctx.sampleRate * 0.04), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
        for (let k = 0; k < len; k++) d[k] = (this.rng.next() * 2 - 1) * (1 - k / len) ** 2;
        n.buffer = b; nf.type = 'bandpass'; nf.frequency.value = 2400 * v.formant; ng.gain.value = s.hard ? 0.3 * v.gain : v.breath * 0.6; n.connect(nf).connect(ng).connect(out); n.start(at - 0.012); this.nodes.push(n);
      }
    });
    osc.start(t0); osc.stop(t0 + end + 0.15); this.nodes.push(osc);
    return end;
  }
  stop(): void { for (const n of this.nodes) try { n.stop(); } catch { /* already ended */ } this.nodes = []; this.speaking = null; }
  update(dt: number): void { if (this.speaking && (this.speaking.t += dt) > this.speaking.end + 0.1) { this.speaking = null; this.nodes = []; } }
  /** Mouth openness for a speaker, 0 to 1. */
  level(who: Speaker): number {
    const s = this.speaking; if (!s || s.who !== who) return 0;
    for (const y of s.syl) if (s.t >= y.t && s.t < y.t + y.dur) return Math.sin(((s.t - y.t) / y.dur) * Math.PI) * (0.6 + 0.4 * y.stress);
    return 0;
  }
  get who(): Speaker | null { return this.speaking?.who ?? null; }
}
