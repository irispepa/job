import type { Layer } from '../../audio/synth';

/** Kitchen noises. Click, body, low end. */
export const SOUNDS: Record<string, Layer[]> = {
  lob: [{ kind: 'noise', f: 700, to: 2100, attack: 0.05, decay: 0.12, gain: 0.5, q: 1.2, slide: 0.1 }, { kind: 'tone', f: 190, to: 90, decay: 0.1, gain: 0.6, delay: 0.1 }, { kind: 'noise', f: 620, to: 260, decay: 0.09, gain: 0.7, q: 0.7, delay: 0.12 }, { kind: 'tone', f: 2400, decay: 0.12, gain: 0.08, partials: [1, 2.6], delay: 0.11 }],
  heave: [{ kind: 'noise', f: 300, to: 1500, attack: 0.15, decay: 0.16, gain: 0.7, q: 0.9, slide: 0.22 }, { kind: 'tone', f: 90, to: 150, attack: 0.1, decay: 0.16, gain: 0.35 }],
  bong: [{ kind: 'noise', f: 3400, decay: 0.02, gain: 0.9, q: 0.6 }, { kind: 'tone', f: 196, decay: 1.1, gain: 0.55, partials: [1, 2.13, 3.02, 4.37, 6.1] }, { kind: 'tone', f: 110, to: 46, decay: 0.3, gain: 1, slide: 0.1 }, { kind: 'noise', f: 900, to: 300, decay: 0.12, gain: 0.5, q: 0.5 }],
  pastry: [{ kind: 'noise', f: 2400, decay: 0.014, gain: 0.5, q: 0.7 }, { kind: 'tone', f: 420, to: 120, decay: 0.11, gain: 0.6, slide: 0.06 }, { kind: 'noise', f: 700, to: 300, decay: 0.08, gain: 0.5, q: 0.6 }],
};
