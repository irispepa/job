import type { Kind } from './cast';
import { LINE, text, wrap } from './font';
import { C, Pix, R, type Ink } from './pix';

/** The phone's own screen size, in its own pixels. */
export const SW = 256, SH = 160;
export interface Hit { id: string; x: number; y: number; w: number; h: number; tap: () => void }
/** What the phone asks of the hands, the van and the speakers around it. */
export interface Host {
  play(name: string, o?: { gain?: number; rate?: number; delay?: number }): void;
  /** Shake the phone in the hands. */ jolt(size: number, side?: number): void;
  freeze(frames: number): void;
  /** The hiring, beat by beat. */ moment(k: 'offer' | 'shut' | 'stamp' | 'wobble' | 'breath' | 'caught' | 'refused'): void;
  /** Touched the edge of the signal. */ signal(): void;
  lost(): void; won(): void; save(): void;
  say(key: 'caught' | 'lostFight' | 'kiosk' | 'wifi'): void;
  /** Clear the air: the top of the phone is about to matter. */ hush(): void;
  hint(text: string | null): void; seen(key: string): boolean; mark(key: string): void;
}
const icons = new Map<string, HTMLCanvasElement>();
const icon = (key: string, w: number, h: number, draw: (p: Pix) => void): HTMLCanvasElement => { let c = icons.get(key); if (!c) { const p = new Pix(w, h); draw(p); icons.set(key, (c = p.canvas())); } return c; };
/** Drop, crisp, splat. Each says what it is without a word. */
export const kindIcon = (k: Kind | null): HTMLCanvasElement => icon(`k${k}`, 13, 13, (p) => {
  if (k === 'soggy') p.part(R.water, (q) => { q.oval(6, 8, 4, 4); q.poly([[6, 1], [9, 6], [3, 6]]); }, { deep: 2 }); else if (k === 'crispy') p.part(R.butter, (q) => q.poly([[1, 7], [3, 2], [5, 5], [7, 1], [9, 5], [11, 3], [11, 9], [8, 11], [5, 10], [2, 11]]), { deep: 2 }); else if (k === 'sticky') p.part(R.gum, (q) => { q.oval(6, 5, 4.6, 3.6); q.line([[3, 6], [3, 10]], 1); q.line([[6, 6], [6, 8]], 1); q.line([[9, 6], [9, 11]], 1); }, { deep: 2 }); else p.part(R.steel, (q) => { q.oval(6, 6, 4.4, 4.4); }, { deep: 2 }); p.outline();
});
export const kindColor: Record<Kind, [Ink, Ink]> = { soggy: ['sky', 'dusk'], crispy: ['lemon', 'crust'], sticky: ['blush', 'rose'] };
export const biscuit = (): HTMLCanvasElement => icon('biscuit', 13, 13, (p) => { p.part(R.bread, (q) => q.oval(6, 6, 4.8, 4.8), { deep: 2 }); for (const [x, y] of [[4, 4], [8, 4], [6, 6], [4, 8], [8, 8]]) p.px(x, y, 'crust'); p.outline(); });
export const starIcon = (on: boolean): HTMLCanvasElement => icon(`star${on}`, 11, 11, (p) => { p.part(on ? R.butter : R.steel, (q) => q.poly([[5, 0], [6.6, 3.4], [10, 3.8], [7.4, 6.2], [8.2, 10], [5, 8], [1.8, 10], [2.6, 6.2], [0, 3.8], [3.4, 3.4]]), { deep: 1 }); });

/** Canvas, buttons and paper. Views draw on it; it knows where the thumb landed. */
export class Pad {
  readonly canvas = document.createElement('canvas'); readonly g: CanvasRenderingContext2D; hits: Hit[] = []; held: string | null = null; tick = 0;
  constructor() { this.canvas.width = SW; this.canvas.height = SH; this.g = this.canvas.getContext('2d', { alpha: false })!; this.g.imageSmoothingEnabled = false; }
  fill(c: Ink, x = 0, y = 0, w = SW, h = SH): void { this.g.fillStyle = C[c]; this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  veil(c: Ink, a: number, y = 0, h = SH): void { this.g.globalAlpha = a; this.fill(c, 0, y, SW, h); this.g.globalAlpha = 1; }
  /** Cut paper: cream sheet, ink edge, hard shade underneath, corners nipped. */
  paper(x: number, y: number, w: number, h: number, c: Ink = 'cream', low: Ink = 'sand', down = false): void {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); if (down) { y++; h--; } this.fill('ink', x + 1, y, w - 2, h); this.fill('ink', x, y + 1, w, h - 2); this.fill(c, x + 2, y + 1, w - 4, h - 3 - (down ? 0 : 1)); this.fill(c, x + 1, y + 2, w - 2, h - 5 - (down ? 0 : 1)); this.fill('white', x + 2, y + 1, w - 4, 1); this.fill(low, x + 2, y + h - 3, w - 4, 2); if (!down) this.fill(low, x + 1, y + h - 4, w - 2, 2);
  }
  /** Invisible target. */
  area(id: string, x: number, y: number, w: number, h: number, tap: () => void): void { this.hits.push({ id, x, y, w, h, tap }); }
  button(id: string, label: string, x: number, y: number, w: number, h: number, tap: (() => void) | null, o: { color?: Ink; low?: Ink; icon?: HTMLCanvasElement; note?: string; ink?: Ink; mark?: 1 | -1 | 0 } = {}): void {
    const down = this.held === id && !!tap; this.paper(x, y, w, h, tap ? o.color ?? 'cream' : 'fog', tap ? o.low ?? 'sand' : 'steel', down); if (tap) this.area(id, x, y, w, h, tap); const dy = down ? 1 : 0, mid = y + Math.floor(h / 2) - 5 + dy, ink = o.ink ?? 'ink', left = o.icon ? 17 : 0; if (o.icon) this.g.drawImage(o.icon, Math.round(x + 5), mid - 2);
    const cx = x + left + (w - left - (o.mark ? 7 : 0)) / 2; text(this.g, label, cx, o.note ? mid - 5 : mid, ink, { align: 'c' }); if (o.note) text(this.g, o.note, cx, mid + 5, 'rose', { align: 'c' });
    if (o.mark) { const ax = Math.round(x + w - 10), ay = mid + 1, up = o.mark > 0; for (let i = 0; i < 4; i++) this.fill(up ? 'teal' : 'tomato', ax + 3 - i, up ? ay + i : ay + 6 - i, 1 + i * 2, 1); this.fill(up ? 'teal' : 'tomato', ax + 2, up ? ay + 4 : ay, 3, 3); }
  }
  words(s: string, x: number, y: number, max: number, color: Ink = 'ink', align: 'l' | 'c' = 'l'): number { const ls = wrap(s, max); ls.forEach((l, i) => text(this.g, l, x, y + i * LINE, color, { align })); return ls.length; }
  /** Hire-keenness style bar made of paper. */
  bar(x: number, y: number, w: number, k: number, c: Ink, back: Ink = 'plum', h = 5): void { this.fill('ink', x - 1, y - 1, w + 2, h + 2); this.fill(back, x, y, w, h); const n = Math.max(k > 0 ? 1 : 0, Math.round(w * Math.min(1, k))); this.fill(c, x, y, n, h); this.g.globalAlpha = 0.45; this.fill('white', x, y, n, 1); this.g.globalAlpha = 1; }
  at(x: number, y: number): Hit | null { for (let i = this.hits.length - 1; i >= 0; i--) { const b = this.hits[i]; if (x >= b.x - 1 && x < b.x + b.w + 1 && y >= b.y - 1 && y < b.y + b.h + 1) return b; } return null; }
}
export const clearIcons = (): void => icons.clear();
