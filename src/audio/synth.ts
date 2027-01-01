import { Rng } from '../core/rng';

/** One layer of a sound. Good hits stack a click, a body and a low end. */
export interface Layer {
  /** tone: pitched body. noise: clicks, air, debris. */
  kind: 'tone' | 'noise';
  wave?: 'sine' | 'tri' | 'saw' | 'square';
  /** Pitch in Hz, sliding from `f` to `to`. For noise this is the filter centre. */
  f: number; to?: number; slide?: number;
  /** Seconds to fade by about 60 dB, and an optional swell in. */
  decay: number; attack?: number; gain?: number; delay?: number;
  /** Noise filter width: 0.3 is broad, 8 is whistly. */
  q?: number; mode?: 'band' | 'low' | 'high';
  /** Pitch wobble: rate in Hz and depth as a fraction. */
  vib?: [number, number];
  /** Metal and bell partials as ratios of f. */
  partials?: number[]; drive?: number;
  /** Repeats: count and gap in seconds, with pitch step. */
  repeat?: [number, number, number?];
}
export const RATE = 44100;
const TAU = Math.PI * 2;
const waves = {
  sine: (p: number) => Math.sin(p * TAU), tri: (p: number) => 1 - 4 * Math.abs(((p + 0.25) % 1) - 0.5),
  saw: (p: number) => 2 * (p % 1) - 1, square: (p: number) => (p % 1 < 0.5 ? 0.8 : -0.8),
};

/** Render layers to samples. `vary` shifts pitch, length and level a little so repeats stay alive. */
export function render(layers: readonly Layer[], seed: number, vary = 1): Float32Array<ArrayBuffer> {
  const rng = new Rng(seed * 7919 + 13), j = (a: number) => 1 + rng.range(-a, a) * vary, pitch = j(0.06), flat: Layer[] = [];
  for (const l of layers) { const [n, gap, step = 1] = l.repeat ?? [1, 0]; for (let i = 0; i < n; i++) flat.push({ ...l, delay: (l.delay ?? 0) + i * gap * j(0.08), f: l.f * step ** i, to: l.to === undefined ? undefined : l.to * step ** i }); }
  const end = Math.max(...flat.map((l) => (l.delay ?? 0) + (l.attack ?? 0) + l.decay * 1.15)) + 0.02, out = new Float32Array(Math.ceil(end * RATE));
  for (const l of flat) {
    const p = pitch * j(0.025), dec = l.decay * j(0.1), g = (l.gain ?? 0.5) * j(0.12), att = l.attack ?? 0.0012, start = Math.floor((l.delay ?? 0) * RATE), n = Math.floor((att + dec * 1.15) * RATE), f0 = l.f * p, f1 = (l.to ?? l.f) * p, sl = l.slide ?? dec * 0.5;
    const env = (t: number) => (t < att ? t / att : Math.exp((-6.9 * (t - att)) / dec));
    if (l.kind === 'tone') {
      const w = waves[l.wave ?? 'sine'], parts = l.partials ?? [1], ph = parts.map(() => 0);
      for (let i = 0; i < n && start + i < out.length; i++) {
        const t = i / RATE, k = Math.min(1, t / sl); let f = f0 * (f1 / f0) ** k; if (l.vib) f *= 1 + Math.sin(t * l.vib[0] * TAU) * l.vib[1];
        let s = 0; for (let h = 0; h < parts.length; h++) { ph[h] += (f * parts[h]) / RATE; s += (w(ph[h]) * Math.exp(-h * t * 5)) / (1 + h * 0.7); }
        s *= env(t) * g; if (l.drive) s = Math.tanh(s * l.drive) / Math.tanh(l.drive) * Math.max(g, 0.3); out[start + i] += s;
      }
    } else {
      let lo = 0, bp = 0; const q = 1 / (l.q ?? 0.8);
      for (let i = 0; i < n && start + i < out.length; i++) {
        const t = i / RATE, k = Math.min(1, t / sl); let f = f0 * (f1 / f0) ** k; if (l.vib) f *= 1 + Math.sin(t * l.vib[0] * TAU) * l.vib[1];
        const c = 2 * Math.sin(Math.PI * Math.min(0.24, f / RATE)), x = rng.next() * 2 - 1; lo += c * bp; const hi = x - lo - q * bp; bp += c * hi;
        const s = l.mode === 'low' ? lo : l.mode === 'high' ? hi * 0.6 : bp; out[start + i] += s * env(t) * g * 1.3;
      }
    }
  }
  let peak = 0; for (const s of out) peak = Math.max(peak, Math.abs(s)); if (peak > 0.98) for (let i = 0; i < out.length; i++) out[i] = Math.tanh((out[i] / peak) * 1.4) / Math.tanh(1.4) * 0.98;
  return out;
}
