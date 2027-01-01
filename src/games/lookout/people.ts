import type { RivalId } from './cast';
import { Pix, R, type Ink, type Ramp } from './pix';

/** Everyone on the street, from the knees of the app's single artist. */
export type Who = RivalId | 'you' | 'beach' | 'kiosk';
interface Look { skin: Ramp; top: Ramp; low: Ramp; head: (p: Pix, d: number) => void; extra?: (p: Pix, d: number, s: number) => void; thin?: number }
const LOOKS: Record<Who, Look> = {
  you: { skin: R.skin, top: R.leaf, low: R.blue, head: (p, d) => { p.part(R.leaf, (q) => q.oval(10, 8, 6.4, 6), { deep: 2 }); if (d !== 2) { const o = d === 1 ? 2 : 0; p.box(6 + o, 7, 8 - o, 5, 'skin').box(6 + o, 6, 8 - o, 1, 'moss'); eyes(p, d, 9); } p.part(R.gum, (q) => q.oval(d === 1 ? 9 : 3, 9, 1.8, 2.6), { deep: 1 }); if (d !== 1) p.part(R.gum, (q) => q.oval(17, 9, 1.8, 2.6), { deep: 1 }); } },
  beach: { skin: R.skin, top: R.jam, low: R.jam, head: (p, d) => { p.part(R.skin, (q) => q.oval(10, 8, 6, 5.8), { deep: 2 }); p.part(R.leaf, (q) => q.poly([[4, 2], [15, 1], [17, 7], [d === 2 ? 15 : 11, d === 2 ? 11 : 6], [4, 8]]), { deep: 1 }); if (d !== 2) eyes(p, d, 9); }, extra: (p) => { p.part(R.milk, (q) => q.oval(10, 18, 7.5, 2.8), { deep: 1 }); for (const x of [4, 9, 14]) p.box(x, 17, 2, 3, 'tomato'); } },
  bus: { skin: R.tan, top: R.butter, low: R.toast, head: (p, d) => { p.part(R.tan, (q) => q.oval(10, 8, 5.6, 6), { deep: 2 }); p.part(R.steel, (q) => { q.oval(10, 4, 6.4, 3.2); if (d !== 2) q.box(d === 1 ? 11 : 5, 5, d === 1 ? 7 : 10, 2, 'ink'); }, { deep: 1 }); if (d !== 2) { eyes(p, d, 8); p.box(d === 1 ? 11 : 6, 11, d === 1 ? 6 : 8, 2, 'slate'); } }, extra: (p, _d, s) => p.part(R.jam, (q) => { q.box(5, 14, 10, 2, 'ink'); q.box(5, 15, 3, 5 + (s ? 1 : 0), 'ink'); }, { deep: 1 }) },
  nan: { skin: R.tan, top: R.gum, low: R.hair, head: (p, d) => { p.part(R.damp, (q) => { q.oval(10, 6, 7.4, 5.6); q.oval(4, 9, 3, 3.4); q.oval(16, 9, 3, 3.4); }, { deep: 2 }); if (d !== 2) { p.part(R.tan, (q) => q.oval(d === 1 ? 11 : 10, 9, 4.6, 4.2), { deep: 1 }); for (const x of d === 1 ? [11, 15] : [7, 12]) { p.box(x - 1, 7, 4, 4, 'ink').box(x, 8, 2, 2, 'ice'); } } }, extra: (p, d) => p.part(R.toast, (q) => q.box(d === 1 ? 11 : 14, 17, 5, 5, 'ink'), { deep: 1 }) },
  inspector: { skin: R.tan, top: R.steel, low: R.steel, thin: 1, head: (p, d) => { p.part(R.tan, (q) => q.poly([[6, 2], [14, 2], [15, 9], [12, 14], [8, 14], [5, 9]]), { deep: 2 }); p.part(R.dark, (q) => { q.poly([[5, 1], [15, 1], [15, 4], [5, 4]]); if (d === 2) q.box(5, 3, 10, 7, 'ink'); }, { deep: 1 }); if (d !== 2) { eyes(p, d, 7); p.box(d === 1 ? 10 : 6, 6, 8, 1, 'ink').box(d === 1 ? 12 : 8, 11, 4, 1, 'cocoa'); } }, extra: (p, d) => { if (d !== 2) { p.box(9, 15, 2, 5, 'ink'); p.box(5, 16, 3, 2, 'cream'); } p.part(R.toast, (q) => q.box(d === 1 ? 13 : 13, 16, 5, 6, 'ink'), { deep: 1 }); p.box(14, 17, 3, 4, 'white'); } },
  kiosk: { skin: R.tan, top: R.milk, low: R.leaf, head: (p, d) => { p.part(R.tan, (q) => q.oval(10, 8, 5.8, 6), { deep: 2 }); p.part(R.milk, (q) => q.poly([[4, 5], [5, 0], [15, 0], [16, 5]]), { deep: 1 }); eyes(p, d, 8); } },
};
function eyes(p: Pix, d: number, y: number): void { for (const x of d === 1 ? [12, 15] : [7, 12]) p.box(x, y, 1, 2, 'ink'); }
/** A person one tile wide. `d`: 0 towards us, 1 right, 2 away, 3 left. `f`: 0 and 2 stand, 1 and 3 step. */
function person(who: Who, d: number, f: number): Pix {
  const L = LOOKS[who], p = new Pix(20, 28), k = d === 3 ? 1 : d, step = f === 1 ? 1 : f === 3 ? -1 : 0, up = step ? 1 : 0, w = L.thin ? 3.6 : 5, tall = L.thin ? 1 : 0, b = new Pix(20, 28);
  for (const s of [-1, 1]) { const lift = step === s ? 2 : 0, x = k === 1 ? 10 + s * step * 2.5 : 10 + s * 2.4; p.part(L.low, (q) => q.line([[10 + s * 1.5, 21], [x, 25 - lift]], 1.6), { deep: 1 }); p.part(R.dark, (q) => q.oval(x + (k === 1 ? 1 : 0), 26 - lift, 2.2, 1.2), { deep: 1 }); }
  b.part(L.top, (q) => { q.oval(10, 17, w, 5); q.box(Math.round(10 - w + 0.5), 17, Math.round(w * 2), 5, 'ink'); }, { deep: 2 }); for (const s of k === 1 ? [0] : [-1, 1]) b.part(L.top, (q) => q.line([[10 + s * w, 15], [10 + s * (w + 1.4) + (k === 1 ? step * 2 : 0), 20 - (k === 1 ? 0 : s * step)]], 1.4), { deep: 1 }); for (const s of k === 1 ? [0] : [-1, 1]) b.part(L.skin, (q) => q.oval(10 + s * (w + 1.4) + (k === 1 ? step * 2 : 0), 21 - (k === 1 ? 0 : s * step), 1.3, 1.3), { deep: 1 });
  L.extra?.(b, k, step); L.head(b, k); p.stamp(b, 0, -up - tall); const o = p.outline(); if (d !== 3) return o; const m = new Pix(20, 28); return m.stamp(o, 0, 0, true);
}
const shelf = new Map<string, HTMLCanvasElement>();
export function walker(who: Who, d: number, f: number): HTMLCanvasElement { const k = `${who}${d}${f}`; let c = shelf.get(k); if (!c) shelf.set(k, (c = person(who, d, f).canvas())); return c; }

/** Head and shoulders for talking and losing badly. */
export type Look2 = 'calm' | 'smug' | 'cross' | 'weep';
export function bust(who: RivalId, mood: Look2, f = 0): HTMLCanvasElement {
  const key = `b${who}${mood}${f}`; let c = shelf.get(key); if (c) return c; const p = new Pix(72, 72), dy = f ? 1 : 0, wet = mood === 'weep';
  const eyeAt = (x: number, y: number, r: number, lid: Ink) => { if (wet) { p.line([[x - r, y], [x, y + 2], [x + r, y]], 0.9); return; } p.oval(x, y, r + 1, r + 1, 'ink'); p.oval(x, y, r, r, 'white'); p.box(x, y - 1 + (mood === 'smug' ? 1 : 0), 2, 3, 'ink'); for (let i = -r; i <= r; i++) for (let j = -r; j < (mood === 'smug' ? 0 : -1); j++) if (Math.hypot(i, j) <= r + 0.4) p.px(x + i, y + j, lid); };
  const tears = (xs: number[], y: number) => { if (!wet) return; for (const x of xs) for (let i = 0; i < 4; i++) { const yy = y + ((i * 9 + f * 5) % 34); p.oval(x + (i % 2), yy, 1.6, 2.4, 'sky'); p.px(x, yy - 1, 'white'); } };
  if (who === 'bus') {
    p.part(R.butter, (q) => q.poly([[8, 72], [12, 54], [28, 46], [46, 46], [60, 54], [64, 72]]), { deep: 4 }); p.part(R.jam, (q) => { q.oval(36, 48, 15, 5); q.poly([[24, 50], [33, 50], [32, 70], [23, 70]]); }, { deep: 2 }); for (const y of [56, 61, 66]) p.box(24, y, 9, 2, 'cream');
    p.bend = { ...p.bend, dy }; p.part(R.tan, (q) => { q.oval(36, 30, 15, 18); q.oval(21, 32, 3, 4); q.oval(51, 32, 3, 4); }, { deep: 3 }); p.part(R.steel, (q) => { q.oval(36, 15, 18, 8); q.poly([[17, 17], [55, 17], [58, 22], [20, 22]]); }, { deep: 2 }); eyeAt(30, 28 + dy, 4, 'tan'); eyeAt(43, 28 + dy, 4, 'tan');
    p.part(R.tan, (q) => q.oval(37, 34, 4, 5), { deep: 2 }); p.part(R.steel, (q) => { q.oval(30, 41, 7, 3.4); q.oval(43, 41, 7, 3.4); }, { deep: 2 }); tears([26, 47], 32); p.part(R.milk, (q) => q.poly([[46, 52], [66, 50], [68, 68], [48, 70]]), { deep: 1 }); p.box(50, 55, 13, 2, 'tomato'); for (const y of [59, 62, 65]) p.box(50, y, 14, 1, 'steel');
  } else if (who === 'nan') {
    p.part(R.gum, (q) => q.poly([[8, 72], [13, 56], [28, 49], [45, 49], [60, 56], [65, 72]]), { deep: 4 }); p.part(R.milk, (q) => { for (let i = 0; i < 7; i++) q.oval(25 + i * 4, 51 + Math.abs(i - 3) * -0.6 + 2, 2.4, 2.4); }, { deep: 1 });
    p.bend = { ...p.bend, dy }; p.part(R.damp, (q) => { for (const [x, y, r] of [[36, 14, 12], [22, 18, 9], [50, 18, 9], [17, 29, 8], [55, 29, 8], [20, 39, 6], [52, 39, 6], [29, 10, 8], [44, 10, 8]]) q.oval(x, y, r, r); }, { deep: 3 }); p.part(R.tan, (q) => q.oval(36, 32, 14, 16), { deep: 3 }); for (const [x, y, r] of [[27, 16, 5], [36, 14, 6], [45, 16, 5]]) p.part(R.damp, (q) => q.oval(x, y, r, r), { deep: 2 });
    for (const x of [28, 45]) { p.part(R.hair, (q) => q.oval(x, 30, 8, 7), { deep: 1 }); p.oval(x, 30 + dy, 6, 5, 'ice'); } p.box(35, 29 + dy, 4, 2, 'plum'); for (const x of [28, 45]) { if (wet) p.line([[x - 3, 30], [x, 32], [x + 3, 30]], 0.9); else { p.oval(x, 30, 3.4, 3.4, 'white'); p.box(x, 29 + dy, 2, 3, 'ink'); if (mood === 'cross' || mood === 'smug') p.box(x - 5, 25 + dy, 11, 3, 'tan'); } }
    p.part(R.tan, (q) => q.oval(36, 37, 3, 2.6), { deep: 1 }); if (wet) p.oval(36, 44, 4, 2.5, 'ink'); else p.line([[30, 42], [33, 44], [40, 44], [43, 41]], 0.9, 'rust'); tears([26, 47], 36);
  } else {
    p.part(R.steel, (q) => q.poly([[14, 72], [17, 58], [29, 51], [43, 51], [55, 58], [58, 72]]), { deep: 3 }); p.part(R.milk, (q) => q.poly([[29, 50], [43, 50], [36, 64]]), { deep: 1 }); p.part(R.dark, (q) => q.poly([[34, 53], [38, 53], [39, 68], [36, 72], [33, 68]]), { deep: 1 });
    p.bend = { ...p.bend, dy }; p.part(R.tan, (q) => { q.poly([[25, 8], [47, 8], [49, 30], [44, 44], [38, 51], [34, 51], [28, 44], [23, 30]]); q.oval(22, 28, 2.6, 5); q.oval(50, 28, 2.6, 5); }, { deep: 3 }); p.part(R.dark, (q) => q.poly([[23, 20], [24, 6], [36, 3], [48, 6], [49, 20], [46, 12], [26, 12]]), { deep: 2 });
    p.line([[26, 21 + (mood === 'cross' ? -1 : 1)], [33, 22]], 1.1, 'ink').line([[46, 21 + (mood === 'cross' ? -1 : 1)], [39, 22]], 1.1, 'ink'); eyeAt(30, 26 + dy, 3, 'tan'); eyeAt(42, 26 + dy, 3, 'tan'); p.part(R.tan, (q) => q.poly([[35, 24], [38, 24], [40, 36], [33, 36]]), { deep: 2 }); for (const x of [26, 45]) p.line([[x, 32], [x + (x < 36 ? 1 : -1), 38]], 0.6, 'tanLow');
    if (wet) p.oval(36, 43, 4, 3, 'ink'); else p.line(mood === 'smug' ? [[31, 42], [37, 43], [41, 41]] : [[31, 43], [36, 42], [41, 43]], 0.8, 'cocoa'); tears([27, 44], 30);
    p.bend = { ...p.bend, dy: 0 }; p.box(18, 60, 17, 8, 'ink').box(19, 61, 15, 6, 'cream').box(20, 63, 13, 1, 'tomato').box(20, 65, 9, 1, 'slate'); p.part(R.dark, (q) => q.box(44, 60, 8, 12, 'ink'), { deep: 1 }); p.box(45, 62, 6, 8, mood === 'calm' ? 'mint' : 'lemon'); p.part(R.toast, (q) => q.poly([[56, 50], [70, 52], [68, 72], [54, 70]]), { deep: 1 }); p.part(R.milk, (q) => q.poly([[58, 54], [68, 55], [66, 71], [56, 69]]), { deep: 1 }); for (const y of [58, 61, 64]) p.box(59, y, 7, 1, 'slate');
  }
  p.outline(); shelf.set(key, (c = p.canvas())); return c;
}
export const sendHome = (): void => shelf.clear();
