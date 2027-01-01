import type { Layer } from './synth';

const click = (f = 3200, gain = 0.5): Layer => ({ kind: 'noise', f, decay: 0.018, gain, q: 0.6 });
const low = (f = 110, to = 42, decay = 0.28, gain = 0.9): Layer => ({ kind: 'tone', f, to, decay, gain, slide: 0.09 });

/** Shared sound recipes. Games may add their own with `audio.define`. Rendered on first use, four takes each. */
export const SOUNDS = {
  // interface
  tap: [click(2600, 0.35), { kind: 'tone', f: 620, to: 880, decay: 0.07, gain: 0.35, wave: 'tri' }],
  back: [click(2000, 0.3), { kind: 'tone', f: 700, to: 420, decay: 0.09, gain: 0.35, wave: 'tri' }],
  deny: [{ kind: 'tone', f: 190, to: 150, decay: 0.14, gain: 0.5, wave: 'square', repeat: [2, 0.11] }],
  cash: [click(5200, 0.4), { kind: 'tone', f: 1560, decay: 0.3, gain: 0.3, partials: [1, 2.76, 5.4] }, { kind: 'tone', f: 2340, decay: 0.5, gain: 0.3, delay: 0.07, partials: [1, 2.76, 5.4] }, { kind: 'noise', f: 6000, decay: 0.12, gain: 0.2, delay: 0.05 }],
  whoosh: [{ kind: 'noise', f: 500, to: 2600, attack: 0.09, decay: 0.2, gain: 0.5, q: 1.4, slide: 0.16 }],
  radioOn: [{ kind: 'noise', f: 2300, decay: 0.13, gain: 0.45, q: 0.8 }, { kind: 'tone', f: 1250, decay: 0.06, gain: 0.22, wave: 'square', delay: 0.06 }],
  radioOff: [{ kind: 'tone', f: 900, decay: 0.05, gain: 0.2, wave: 'square' }, { kind: 'noise', f: 2100, decay: 0.1, gain: 0.4, delay: 0.04 }],
  stamp: [click(1800, 0.7), low(150, 55, 0.2, 1), { kind: 'noise', f: 700, decay: 0.09, gain: 0.6, mode: 'low' }],
  star: [{ kind: 'tone', f: 1046, decay: 0.45, gain: 0.35, partials: [1, 2, 3.01] }, { kind: 'tone', f: 1568, decay: 0.55, gain: 0.3, delay: 0.06, partials: [1, 2, 3.01] }, click(4200, 0.3)],
  pop: [click(3000, 0.3), { kind: 'tone', f: 300, to: 900, decay: 0.09, gain: 0.6, slide: 0.05 }],
  // impacts
  thud: [click(1400, 0.5), low(), { kind: 'noise', f: 320, decay: 0.12, gain: 0.7, mode: 'low' }],
  crunch: [click(2600, 0.8), { kind: 'noise', f: 1300, to: 400, decay: 0.16, gain: 0.8, q: 0.5 }, { kind: 'noise', f: 2400, decay: 0.05, gain: 0.5, repeat: [4, 0.035, 0.86] }, low(130, 48, 0.24, 0.8)],
  clang: [click(5000, 0.7), { kind: 'tone', f: 410, decay: 0.55, gain: 0.45, partials: [1, 2.32, 3.9, 5.7, 7.1] }, low(160, 70, 0.14, 0.6)],
  smash: [click(6000, 0.9), { kind: 'noise', f: 5200, decay: 0.28, gain: 0.6, mode: 'high' }, { kind: 'tone', f: 2600, decay: 0.2, gain: 0.16, partials: [1, 1.7, 2.9], repeat: [7, 0.045, 1.09] }, low(120, 60, 0.12, 0.5)],
  splat: [{ kind: 'noise', f: 900, to: 240, decay: 0.14, gain: 0.9, q: 0.5 }, { kind: 'tone', f: 260, to: 70, decay: 0.16, gain: 0.7 }, { kind: 'noise', f: 1500, decay: 0.04, gain: 0.35, delay: 0.07, repeat: [3, 0.05, 0.8] }],
  squash: [click(2200, 0.9), low(170, 34, 0.5, 1.2), { kind: 'noise', f: 1700, to: 260, decay: 0.3, gain: 0.9, q: 0.45 }, { kind: 'tone', f: 330, decay: 0.5, gain: 0.3, partials: [1, 2.4, 4.1, 6.3], delay: 0.01 }, { kind: 'noise', f: 3100, decay: 0.05, gain: 0.35, delay: 0.12, repeat: [5, 0.06, 0.9] }],
  boing: [{ kind: 'tone', f: 190, to: 420, decay: 0.5, gain: 0.6, wave: 'tri', vib: [17, 0.16], slide: 0.3 }, click(1500, 0.3)],
  ping: [click(5200, 0.3), { kind: 'tone', f: 1320, decay: 0.5, gain: 0.4, partials: [1, 2.01, 3.98] }],
  ding: [click(4600, 0.4), { kind: 'tone', f: 2093, decay: 0.9, gain: 0.45, partials: [1, 2.7, 5.2] }],
  zap: [{ kind: 'tone', f: 1400, to: 220, decay: 0.16, gain: 0.45, wave: 'saw' }, click(4000, 0.5), { kind: 'noise', f: 3000, to: 900, decay: 0.09, gain: 0.35 }],
  servo: [{ kind: 'tone', f: 240, to: 380, decay: 0.22, gain: 0.25, wave: 'saw', attack: 0.03, vib: [40, 0.03] }],
  step: [{ kind: 'noise', f: 420, decay: 0.06, gain: 0.5, mode: 'low' }, { kind: 'noise', f: 1800, decay: 0.02, gain: 0.15 }],
  click: [click(3600, 0.7), { kind: 'tone', f: 1700, decay: 0.03, gain: 0.25, partials: [1, 2.3] }],
  lock: [click(2800, 0.9), { kind: 'tone', f: 240, decay: 0.16, gain: 0.5, partials: [1, 2.7, 4.4] }, low(120, 55, 0.18, 0.8), { ...click(3600, 0.5), delay: 0.07 }],
  tick: [click(4200, 0.5), { kind: 'tone', f: 2100, decay: 0.02, gain: 0.2 }],
  alarm: [{ kind: 'tone', f: 620, to: 880, decay: 0.5, gain: 0.4, wave: 'square', slide: 0.25, attack: 0.02, repeat: [3, 0.42] }],
  honk: [{ kind: 'tone', f: 311, decay: 0.34, gain: 0.35, wave: 'saw', attack: 0.015, drive: 3 }, { kind: 'tone', f: 392, decay: 0.34, gain: 0.35, wave: 'saw', attack: 0.015, drive: 3 }],
  launch: [{ kind: 'tone', f: 500, to: 1900, decay: 0.9, attack: 0.05, gain: 0.25, slide: 0.8, vib: [22, 0.02] }, { kind: 'noise', f: 1800, to: 4000, decay: 0.8, attack: 0.05, gain: 0.25, q: 2 }],
  boom: [click(1900, 0.8), low(95, 28, 0.8, 1.2), { kind: 'noise', f: 900, to: 160, decay: 0.7, gain: 0.8, mode: 'low' }, { kind: 'noise', f: 5200, decay: 0.03, gain: 0.25, delay: 0.25, repeat: [14, 0.045, 0.99] }],
  cheer: [{ kind: 'noise', f: 1100, decay: 1.6, attack: 0.25, gain: 0.5, q: 1.1, vib: [6, 0.16] }, { kind: 'noise', f: 2100, decay: 1.4, attack: 0.3, gain: 0.3, q: 1.6, vib: [7.3, 0.2] }],
  snore: [{ kind: 'noise', f: 240, to: 330, attack: 0.5, decay: 0.7, gain: 0.9, q: 2.5, vib: [26, 0.3], slide: 0.9 }, { kind: 'noise', f: 1500, to: 900, attack: 0.2, decay: 0.7, gain: 0.16, delay: 1.25, q: 1.2 }],
  fanfare: [{ kind: 'tone', f: 392, decay: 0.3, attack: 0.02, gain: 0.3, wave: 'saw', drive: 2, repeat: [3, 0.13] }, { kind: 'tone', f: 523, decay: 1.1, attack: 0.02, gain: 0.35, wave: 'saw', drive: 2, delay: 0.42 }, { kind: 'tone', f: 659, decay: 1.1, attack: 0.02, gain: 0.3, wave: 'saw', drive: 2, delay: 0.42 }, { kind: 'tone', f: 784, decay: 1.1, attack: 0.02, gain: 0.3, wave: 'saw', drive: 2, delay: 0.42 }, { kind: 'noise', f: 7000, decay: 0.9, gain: 0.25, mode: 'high', delay: 0.42 }],
  womp: [{ kind: 'tone', f: 311, decay: 0.3, attack: 0.03, gain: 0.4, wave: 'saw', drive: 2, vib: [6, 0.015], repeat: [3, 0.3, 0.944] }, { kind: 'tone', f: 262, to: 196, decay: 1, attack: 0.03, gain: 0.45, wave: 'saw', drive: 2, vib: [6, 0.035], delay: 0.9, slide: 0.9 }],
} satisfies Record<string, Layer[]>;
export type SoundName = keyof typeof SOUNDS;
