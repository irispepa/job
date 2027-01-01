import type { Audio } from '../../audio/audio';
import type { Layer } from '../../audio/synth';

/** One bleep. The phone's speaker is the size of a lentil: no low end, a little rattle. */
const bip = (f: number, delay = 0, decay = 0.09, gain = 0.3, o: Partial<Layer> = {}): Layer => ({ kind: 'tone', wave: 'square', f, decay, gain, delay, attack: 0.002, ...o });
const fizz = (f: number, delay = 0, decay = 0.05, gain = 0.3, o: Partial<Layer> = {}): Layer => ({ kind: 'noise', f, decay, gain, delay, q: 1.2, ...o });
/** A tune as [semitones above A4, start in beats, length in beats]. */
const tune = (notes: Array<[number, number, number?]>, beat: number, gain = 0.26, o: Partial<Layer> = {}): Layer[] => notes.map(([n, at, len = 0.9]) => bip(440 * 2 ** (n / 12), at * beat, len * beat * 1.5, gain, o));

export const SOUNDBOX: Record<string, Layer[]> = {
  chipTap: [bip(1180, 0, 0.035, 0.28), fizz(4200, 0, 0.012, 0.25)], chipNo: [bip(210, 0, 0.09, 0.32), bip(170, 0.1, 0.13, 0.32)], chipStep: [fizz(2600, 0, 0.018, 0.35), bip(420, 0, 0.016, 0.12)], chipTile: [bip(980, 0, 0.03, 0.25, { to: 1500 })],
  chipWipe: [fizz(1800, 0, 0.3, 0.4, { to: 5200, attack: 0.05, slide: 0.25 }), fizz(900, 0.3, 0.05, 0.3)], chipStart: tune([[3, 0], [7, 1], [10, 2], [15, 3, 2.4]], 0.075), chipTalk: [bip(520, 0, 0.05, 0.25), bip(620, 0.07, 0.05, 0.25), bip(470, 0.14, 0.05, 0.25), bip(700, 0.21, 0.07, 0.25)],
  chipAlert: [bip(880, 0, 0.06, 0.34), bip(1320, 0.07, 0.16, 0.34, { to: 1400 }), fizz(5000, 0, 0.02, 0.3)], chipMeet: tune([[0, 0], [3, 0.5], [0, 1], [7, 1.5], [6, 2.5, 1.6]], 0.085), chipRival: [...tune([[-9, 0], [-9, 1], [-5, 2], [-2, 3], [-3, 4, 2.6]], 0.095, 0.3), ...tune([[3, 2], [7, 3], [6, 4, 2.6]], 0.095, 0.18)],
  chipHop: [bip(360, 0, 0.12, 0.3, { to: 860, slide: 0.09 })], chipWind: [bip(300, 0, 0.2, 0.25, { to: 180, slide: 0.1, vib: [30, 0.06] })],
  chipHit: [fizz(2400, 0, 0.07, 0.8), bip(240, 0, 0.1, 0.5, { to: 90, slide: 0.06 }), fizz(1200, 0.02, 0.09, 0.45)], chipBig: [fizz(3200, 0, 0.1, 1), bip(420, 0, 0.18, 0.55, { to: 70, slide: 0.1 }), fizz(900, 0.03, 0.2, 0.7, { to: 300 }), bip(1560, 0.05, 0.12, 0.25, { repeat: [3, 0.045, 1.2] })],
  chipHeal: tune([[3, 0], [7, 1], [10, 2], [15, 3], [19, 4, 2]], 0.06, 0.2, { wave: 'tri' }), chipGloom: [bip(392, 0, 0.3, 0.28, { to: 262, slide: 0.25, vib: [7, 0.03] })], chipFaint: [bip(620, 0, 0.42, 0.34, { to: 110, slide: 0.36, vib: [14, 0.04] }), fizz(700, 0.34, 0.08, 0.5)], chipXp: [bip(700, 0, 0.18, 0.22, { to: 1400, slide: 0.16 })],
  chipLevel: tune([[3, 0], [3, 1], [3, 2], [10, 3, 2.6]], 0.07), chipWin: tune([[3, 0], [7, 1], [10, 2], [8, 3], [10, 4], [15, 5, 3]], 0.085), chipLose: tune([[3, 0], [2, 1.5], [0, 3], [-5, 4.5, 3]], 0.11, 0.28, { vib: [6, 0.02] }),
  chipPaper: [fizz(3600, 0, 0.09, 0.5, { to: 2000 }), fizz(4600, 0.09, 0.05, 0.35)], chipShut: [fizz(2200, 0, 0.05, 0.9), bip(300, 0, 0.1, 0.5, { to: 130 }), fizz(1400, 0.05, 0.06, 0.5)], chipStamp: [fizz(1500, 0, 0.06, 1), bip(150, 0, 0.16, 0.7, { to: 70 }), bip(900, 0.01, 0.05, 0.2)], chipWobble: [bip(330, 0, 0.07, 0.35, { to: 440 }), bip(300, 0.12, 0.07, 0.3, { to: 400 }), bip(330, 0.24, 0.07, 0.24, { to: 420 })],
  chipRip: [fizz(3000, 0, 0.05, 0.9, { repeat: [5, 0.035, 0.88] }), bip(520, 0.05, 0.3, 0.35, { to: 160, slide: 0.24 })],
  chipCaught: [fizz(5200, 0, 0.25, 0.7), ...tune([[3, 0], [7, 0.5], [10, 1], [15, 1.5], [10, 2.25], [15, 2.75], [19, 3.25, 1.4], [17, 4.5], [19, 5], [22, 5.5, 3.4]], 0.115, 0.3), ...tune([[-9, 0], [-2, 1], [-9, 2], [-2, 3], [-7, 4], [0, 5], [3, 5.5, 3.2]], 0.115, 0.2, { wave: 'tri' }), bip(2640, 0.64, 0.5, 0.1, { repeat: [6, 0.07, 1.08] })],
  chipBuzz: [bip(96, 0, 0.16, 0.5, { vib: [44, 0.1] }), bip(96, 0.2, 0.12, 0.45, { vib: [44, 0.1] }), bip(1320, 0.02, 0.07, 0.28), bip(990, 0.1, 0.12, 0.28)],
  // the world behind, through a cheap monitor speaker
  farMarch: [fizz(700, 0, 0.06, 0.5, { repeat: [12, 0.42], mode: 'low' }), bip(180, 0.02, 0.05, 0.12, { repeat: [12, 0.42], wave: 'tri' })], farFire: [fizz(1200, 0, 0.05, 0.3, { repeat: [26, 0.17, 1] }), fizz(500, 0, 2.4, 0.3, { attack: 0.6 }), bip(1480, 1.4, 0.16, 0.14, { repeat: [6, 0.4] })], farHonk: [{ kind: 'tone', wave: 'saw', f: 330, to: 262, decay: 0.34, attack: 0.02, gain: 0.5, drive: 3 }, { kind: 'tone', wave: 'saw', f: 350, to: 240, decay: 0.5, attack: 0.02, delay: 0.42, gain: 0.55, drive: 3 }],
  farRumble: [{ kind: 'noise', f: 180, to: 260, decay: 2.8, attack: 0.9, gain: 0.9, mode: 'low', vib: [5, 0.3] }, bip(740, 0.5, 0.1, 0.14, { repeat: [7, 0.3, 1.04], wave: 'tri' })], farDing: [{ kind: 'tone', f: 1568, decay: 0.7, gain: 0.3, partials: [1, 2.7, 5.2], repeat: [2, 0.25] }], farSkid: [{ kind: 'noise', f: 1600, to: 1000, decay: 0.7, attack: 0.05, gain: 0.5, q: 5, repeat: [4, 2.3, 0.94] }], farBeep: [bip(1046, 0, 0.1, 0.25, { wave: 'sine', repeat: [2, 0.16] })],
};
export function defineSounds(a: Audio): void { for (const [k, v] of Object.entries(SOUNDBOX)) a.define(k, v); }
/** The ones most likely to be wanted in the first ten seconds. */
export const EARLY = ['chipTap', 'chipStep', 'chipWipe', 'chipStart', 'chipAlert', 'chipHop', 'chipHit', 'chipBig', 'chipWind', 'chipMeet', 'chipCaught', 'chipStamp', 'chipShut'];
