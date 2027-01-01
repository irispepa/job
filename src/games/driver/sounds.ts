import type { Audio } from '../../audio/audio';

/** Road noises. Click, body, low end. */
export function defineSounds(a: Audio): void {
  a.define('boostOn', [{ kind: 'noise', f: 500, to: 3200, attack: 0.02, decay: 0.5, gain: 0.5, q: 0.9, slide: 0.3 }, { kind: 'tone', f: 120, to: 330, decay: 0.45, gain: 0.5, wave: 'saw', drive: 2, slide: 0.3 }, { kind: 'tone', f: 60, to: 45, decay: 0.3, gain: 0.7 }]);
  a.define('standHit', [{ kind: 'noise', f: 2600, decay: 0.02, gain: 1 }, { kind: 'tone', f: 150, to: 30, decay: 0.7, gain: 1.3, slide: 0.12 }, { kind: 'noise', f: 1500, to: 300, decay: 0.34, gain: 1, q: 0.45 }, { kind: 'noise', f: 2400, decay: 0.05, gain: 0.5, delay: 0.05, repeat: [9, 0.045, 0.93] }, { kind: 'tone', f: 700, decay: 0.4, gain: 0.25, delay: 0.03, partials: [1, 2.4, 4.1], repeat: [3, 0.07, 1.2] }, { kind: 'noise', f: 380, decay: 0.05, gain: 0.5, mode: 'low', delay: 0.5, repeat: [7, 0.09, 0.97] }]);
  a.define('plop', [{ kind: 'tone', f: 260, to: 120, decay: 0.1, gain: 0.7 }, { kind: 'noise', f: 700, decay: 0.06, gain: 0.5 }]);
  a.define('bump', [{ kind: 'noise', f: 1100, decay: 0.03, gain: 0.8 }, { kind: 'tone', f: 140, to: 50, decay: 0.2, gain: 1 }, { kind: 'noise', f: 420, decay: 0.12, gain: 0.7, mode: 'low' }, { kind: 'tone', f: 330, decay: 0.16, gain: 0.25, partials: [1, 2.3, 3.7] }]);
  a.define('knock', [{ kind: 'noise', f: 2000, decay: 0.018, gain: 0.7 }, { kind: 'tone', f: 300, to: 180, decay: 0.09, gain: 0.5, wave: 'tri' }, { kind: 'noise', f: 900, decay: 0.07, gain: 0.5, q: 0.7 }]);
  a.define('wood', [{ kind: 'noise', f: 1700, decay: 0.02, gain: 0.8 }, { kind: 'tone', f: 210, to: 130, decay: 0.12, gain: 0.6, partials: [1, 1.9, 3.2] }, { kind: 'noise', f: 1300, decay: 0.03, gain: 0.5, delay: 0.05, repeat: [4, 0.05, 0.9] }]);
  a.define('doorOff', [{ kind: 'noise', f: 3000, decay: 0.03, gain: 1 }, { kind: 'tone', f: 290, decay: 0.5, gain: 0.5, partials: [1, 2.3, 3.9, 5.6] }, { kind: 'tone', f: 120, to: 50, decay: 0.2, gain: 0.8 }, { kind: 'tone', f: 260, decay: 0.3, gain: 0.35, partials: [1, 2.3, 3.9], delay: 0.34, repeat: [4, 0.14, 1.05] }]);
  a.define('gateUp', [{ kind: 'noise', f: 1900, decay: 0.03, gain: 0.6, repeat: [22, 0.05, 1.02] }, { kind: 'tone', f: 90, to: 170, attack: 0.1, decay: 1.1, gain: 0.4, wave: 'saw', slide: 1, drive: 2 }, { kind: 'tone', f: 110, to: 45, decay: 0.3, gain: 0.9, delay: 1.1 }]);
  a.define('splash', [{ kind: 'noise', f: 900, to: 300, decay: 0.9, gain: 1, q: 0.4, attack: 0.02 }, { kind: 'tone', f: 110, to: 34, decay: 0.5, gain: 1 }, { kind: 'noise', f: 2400, decay: 0.05, gain: 0.35, delay: 0.3, repeat: [14, 0.05, 0.96] }]);
  a.define('ufo', [{ kind: 'tone', f: 500, to: 1500, decay: 1.6, attack: 0.1, gain: 0.3, vib: [9, 0.05], slide: 1.5 }]);
  a.define('cardUp', [{ kind: 'noise', f: 2600, decay: 0.05, gain: 0.5 }, { kind: 'tone', f: 523, decay: 0.2, gain: 0.35, wave: 'tri' }]);
  a.define('hailer', [{ kind: 'tone', f: 880, decay: 0.07, gain: 0.22, wave: 'square' }, { kind: 'noise', f: 2600, decay: 0.1, gain: 0.3, q: 3 }]);
  a.define('squeal', [{ kind: 'noise', f: 1800, to: 1300, attack: 0.03, decay: 0.8, gain: 0.7, q: 5, vib: [11, 0.05] }, { kind: 'tone', f: 980, to: 760, attack: 0.04, decay: 0.7, gain: 0.16, wave: 'saw', vib: [13, 0.03], slide: 0.6 }]);
  a.define('fall', [{ kind: 'tone', f: 1500, to: 260, decay: 1.1, attack: 0.05, gain: 0.3, slide: 1, vib: [7, 0.02] }]);
}
