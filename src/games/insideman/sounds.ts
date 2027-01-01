import type { Layer } from '../../audio/synth';

/** Kitchen noises. Click, body, low end. */
const click = (f = 3200, gain = 0.5, delay = 0): Layer => ({ kind: 'noise', f, decay: 0.016, gain, q: 0.6, delay });
export const SOUNDS: Record<string, Layer[]> = {
  grab: [click(2400, 0.35), { kind: 'tone', f: 380, to: 620, decay: 0.07, gain: 0.45, wave: 'tri' }],
  toss: [{ kind: 'noise', f: 600, to: 1900, attack: 0.03, decay: 0.12, gain: 0.35, q: 1.3, slide: 0.1 }],
  plop: [{ kind: 'noise', f: 800, to: 300, decay: 0.06, gain: 0.5, q: 0.6 }, { kind: 'tone', f: 210, to: 95, decay: 0.1, gain: 0.6 }],
  chop: [click(4200, 0.9), { kind: 'tone', f: 330, to: 210, decay: 0.05, gain: 0.7 }, { kind: 'noise', f: 1100, decay: 0.05, gain: 0.7, q: 0.7 }, { kind: 'tone', f: 110, to: 70, decay: 0.09, gain: 0.6 }],
  oilDrop: [{ kind: 'noise', f: 5200, attack: 0.01, decay: 0.5, gain: 0.55, mode: 'high' }, { kind: 'tone', f: 240, to: 90, decay: 0.12, gain: 0.6 }, { kind: 'noise', f: 2600, decay: 0.03, gain: 0.5, delay: 0.05, repeat: [7, 0.05, 1.05] }],
  potDrop: [{ kind: 'tone', f: 180, to: 420, decay: 0.12, gain: 0.5, slide: 0.08 }, { kind: 'noise', f: 900, to: 400, decay: 0.13, gain: 0.6, q: 0.5 }, { kind: 'tone', f: 250, to: 560, decay: 0.09, gain: 0.35, delay: 0.09, slide: 0.06 }],
  ovenIn: [click(1500, 0.5), { kind: 'tone', f: 150, to: 80, decay: 0.16, gain: 0.7 }, { kind: 'noise', f: 400, to: 1200, attack: 0.05, decay: 0.3, gain: 0.4, q: 0.6 }],
  pour: [{ kind: 'tone', f: 210, to: 330, decay: 0.1, gain: 0.5, repeat: [4, 0.075, 1.13], slide: 0.07 }, { kind: 'noise', f: 700, to: 380, attack: 0.04, decay: 0.28, gain: 0.5, q: 0.7 }],
  slap: [click(1900, 0.5), { kind: 'noise', f: 620, to: 260, decay: 0.08, gain: 0.8, q: 0.6 }, { kind: 'tone', f: 140, to: 70, decay: 0.1, gain: 0.7 }],
  flip: [{ kind: 'noise', f: 500, to: 2400, attack: 0.04, decay: 0.1, gain: 0.5, q: 1.2, slide: 0.1 }, { kind: 'tone', f: 120, to: 62, decay: 0.16, gain: 0.8, delay: 0.1 }, { kind: 'noise', f: 500, decay: 0.07, gain: 0.5, delay: 0.1, q: 0.5 }],
  whoomp: [{ kind: 'noise', f: 180, to: 1100, attack: 0.05, decay: 0.45, gain: 0.9, q: 0.5, slide: 0.16 }, { kind: 'tone', f: 70, to: 110, attack: 0.04, decay: 0.3, gain: 0.7 }],
  ready: [{ kind: 'tone', f: 1318, decay: 0.22, gain: 0.3, partials: [1, 2.01] }, { kind: 'tone', f: 1760, decay: 0.3, gain: 0.3, delay: 0.07, partials: [1, 2.01] }],
  warn: [{ kind: 'tone', f: 880, to: 700, decay: 0.1, gain: 0.3, wave: 'square', repeat: [2, 0.12] }],
  // porcelain, marble, cutlery, and the bell in the same breath
  slam: [click(5600, 1), click(1900, 0.9), { kind: 'tone', f: 150, to: 36, decay: 0.5, gain: 1.3, slide: 0.1 }, { kind: 'tone', f: 1180, decay: 0.5, gain: 0.34, partials: [1, 2.41, 3.9, 5.3] }, { kind: 'noise', f: 950, to: 260, decay: 0.16, gain: 1, q: 0.5 }, { kind: 'tone', f: 3100, decay: 0.09, gain: 0.14, delay: 0.11, partials: [1, 1.62], repeat: [6, 0.055, 1.07] }],
  place: [click(3600, 0.6), { kind: 'tone', f: 980, decay: 0.22, gain: 0.3, partials: [1, 2.41, 3.9] }, { kind: 'tone', f: 130, to: 62, decay: 0.16, gain: 0.7 }],
  spear: [{ kind: 'noise', f: 3800, decay: 0.06, gain: 0.7, q: 0.9 }, { kind: 'tone', f: 2400, decay: 0.16, gain: 0.16, partials: [1, 2.7] }],
  paper: [{ kind: 'noise', f: 3000, to: 4600, decay: 0.07, gain: 0.45, q: 0.8 }, { kind: 'tone', f: 1560, decay: 0.16, gain: 0.25, delay: 0.05, partials: [1, 2.7] }],
  munch: [{ kind: 'noise', f: 1500, decay: 0.05, gain: 0.5, q: 0.6, repeat: [3, 0.13, 0.9] }],
  scrub: [{ kind: 'noise', f: 2400, to: 3600, attack: 0.03, decay: 0.07, gain: 0.5, q: 1.2, repeat: [3, 0.1, 1.06] }, { kind: 'tone', f: 1900, to: 2700, decay: 0.1, gain: 0.14, delay: 0.24 }],
  squeak: [{ kind: 'tone', f: 1900, to: 2900, decay: 0.08, gain: 0.35, slide: 0.05, repeat: [2, 0.09, 1.12] }],
  foam: [{ kind: 'noise', f: 2600, to: 1400, attack: 0.02, decay: 0.5, gain: 0.8, q: 0.5 }],
  clunk: [click(1600, 0.8), { kind: 'tone', f: 190, to: 80, decay: 0.2, gain: 0.9, partials: [1, 2.3] }],
  outage: [{ kind: 'tone', f: 220, to: 38, decay: 0.9, gain: 0.55, wave: 'saw', slide: 0.8, drive: 2 }, click(1200, 0.7)],
  shutter: [click(5200, 0.9), click(3400, 0.8, 0.07), { kind: 'tone', f: 2600, to: 4200, attack: 0.05, decay: 0.4, gain: 0.05, delay: 0.1 }],
  mutter: [{ kind: 'tone', f: 128, to: 104, decay: 0.13, attack: 0.02, gain: 0.35, wave: 'saw', drive: 2, repeat: [5, 0.14, 0.97] }],
  boast: [{ kind: 'tone', f: 190, to: 260, decay: 0.15, attack: 0.02, gain: 0.4, wave: 'saw', drive: 2, repeat: [5, 0.13, 1.03] }],
  bleep: [{ kind: 'tone', f: 660, to: 880, decay: 0.08, gain: 0.25, wave: 'square', repeat: [3, 0.1, 1.12] }],
  wretch: [{ kind: 'tone', f: 990, decay: 0.06, gain: 0.16, wave: 'square', repeat: [4, 0.07, 1.19] }],
};
