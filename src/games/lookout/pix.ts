import { P } from '../../kit/palette';

/** Everything on the phone is painted from this box: the house palette, plus a few colours mixed from it. */
export const C = {
  ink: P.ink, plum: P.plum, night: P.night, dusk: P.dusk, lilac: '#8d86c9', cream: P.cream, paper: P.paper, sand: '#e6c58f', dough: P.dough, crust: P.crust, cocoa: P.cocoa,
  rose: P.rose, glaze: P.glaze, blush: P.blush, rust: P.rust, tomato: P.tomato, coral: '#ff8f6b', mustard: P.mustard, lemon: P.lemon, pine: P.pine, moss: '#15766a', teal: P.teal, leaf: '#4fbd9f', mint: P.mint, sky: P.sky, ice: '#c6ecff',
  slate: P.slate, steel: P.steel, fog: '#cdd2de', white: P.white, skin: P.skinE, skinLit: P.skinB, tan: P.skinA, tanLow: P.skinC, pale: '#ecd3bd', paleLow: '#c99f86', suit: '#8d96ab', suitLow: '#6c758d',
} as const;
export type Ink = keyof typeof C;
const NAMES = Object.keys(C) as Ink[], INDEX = Object.fromEntries(NAMES.map((n, i) => [n, i + 1])) as Record<Ink, number>;
const RGB = NAMES.map((n) => { const v = parseInt(C[n].slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; });
/** Dark, middle, light, shine. */
export type Ramp = readonly [Ink, Ink, Ink, Ink];
export const R = {
  gum: ['rose', 'glaze', 'blush', 'white'], jam: ['rust', 'tomato', 'coral', 'cream'], water: ['night', 'dusk', 'sky', 'ice'], damp: ['dusk', 'lilac', 'fog', 'white'], leaf: ['pine', 'teal', 'mint', 'cream'], hedge: ['pine', 'moss', 'leaf', 'mint'],
  toast: ['cocoa', 'crust', 'dough', 'sand'], bread: ['crust', 'dough', 'sand', 'cream'], butter: ['dough', 'mustard', 'lemon', 'cream'], paper: ['dough', 'sand', 'cream', 'white'], tea: ['cocoa', 'crust', 'dough', 'sand'], steel: ['slate', 'steel', 'fog', 'white'], hair: ['ink', 'plum', 'dusk', 'lilac'], dark: ['ink', 'ink', 'plum', 'dusk'], stone: ['slate', 'lilac', 'fog', 'white'], milk: ['sand', 'cream', 'white', 'white'], blue: ['night', 'dusk', 'lilac', 'fog'], skin: ['cocoa', 'skin', 'skinLit', 'dough'], tan: ['crust', 'tanLow', 'tan', 'cream'], pale: ['paleLow', 'pale', 'pale', 'white'], suit: ['slate', 'suitLow', 'suit', 'fog'], hat: ['ink', 'slate', 'suitLow', 'suit'],
} satisfies Record<string, Ramp>;

/** How a figure is being pulled about. Applied to every shape as it is drawn. */
export interface Bend { /** Ground point everything squashes towards. */ cx: number; gy: number; sx: number; sy: number; lean: number; dx: number; dy: number; flip: boolean }
const STILL: Bend = { cx: 0, gy: 0, sx: 1, sy: 1, lean: 0, dx: 0, dy: 0, flip: false };
type XY = [number, number];

/** A small painted picture, one palette number per pixel. Knows nothing about the page it ends up on. */
export class Pix {
  readonly d: Uint8Array; bend: Bend = STILL; private mask: Uint8Array | null = null;
  constructor(readonly w: number, readonly h: number) { this.d = new Uint8Array(w * h); }
  private at(x: number, y: number): XY { const b = this.bend; let X = b.cx + (x - b.cx) * b.sx + b.lean * (b.gy - y) + b.dx; const Y = b.gy - (b.gy - y) * b.sy + b.dy; if (b.flip) X = this.w - 1 - X; return [X, Y]; }
  /** Where a point ends up once bent. */
  spot(x: number, y: number): XY { const [X, Y] = this.at(x, y); return [Math.round(X), Math.round(Y)]; }
  private put(x: number, y: number, c: number): void { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; (this.mask ?? this.d)[y * this.w + x] = c; }
  get(x: number, y: number): number { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]; }
  name(x: number, y: number): Ink | null { const c = this.get(x, y); return c ? NAMES[c - 1] : null; }
  /** One pixel, moved with the figure but never stretched. */
  dot(x: number, y: number, c: Ink | null): this { const [X, Y] = this.at(x, y); this.put(Math.round(X), Math.round(Y), c ? INDEX[c] : 0); return this; }
  px(x: number, y: number, c: Ink): this { this.put(x | 0, y | 0, INDEX[c]); return this; }
  /** Rub one pixel out. */
  rub(x: number, y: number): void { this.put(x | 0, y | 0, 0); }
  /** Plain rectangle, ignoring the bend. */
  box(x: number, y: number, w: number, h: number, c: Ink | null): this { const k = c ? INDEX[c] : 0; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.put(i | 0, j | 0, k); return this; }
  oval(cx: number, cy: number, rx: number, ry: number, c: Ink = 'ink'): this {
    const [X, Y] = this.at(cx, cy), a = Math.max(0.5, rx * this.bend.sx), b = Math.max(0.5, ry * this.bend.sy), k = INDEX[c];
    for (let y = Math.floor(Y - b); y <= Math.ceil(Y + b); y++) for (let x = Math.floor(X - a); x <= Math.ceil(X + a); x++) { const u = (x - X) / a, v = (y - Y) / b; if (u * u + v * v <= 1) this.put(x, y, k); } return this;
  }
  poly(pts: XY[], c: Ink = 'ink'): this {
    const q = pts.map(([x, y]) => this.at(x, y)), k = INDEX[c], y0 = Math.floor(Math.min(...q.map((p) => p[1]))), y1 = Math.ceil(Math.max(...q.map((p) => p[1])));
    for (let y = y0; y <= y1; y++) { const xs: number[] = []; for (let i = 0; i < q.length; i++) { const [ax, ay] = q[i], [bx, by] = q[(i + 1) % q.length]; if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax)); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) this.put(x, y, k); } return this;
  }
  /** A line with a round brush, through any number of points. */
  line(pts: XY[], r: number, c: Ink = 'ink'): this {
    const k = INDEX[c], q = pts.map(([x, y]) => this.at(x, y)); for (let i = 0; i + 1 < q.length; i++) { const [ax, ay] = q[i], [bx, by] = q[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 1.5)); for (let s = 0; s <= n; s++) { const x = ax + ((bx - ax) * s) / n, y = ay + ((by - ay) * s) / n; if (r < 0.8) { this.put(Math.round(x), Math.round(y), k); continue; } for (let j = Math.ceil(y - r); j <= y + r; j++) for (let h = Math.ceil(x - r); h <= x + r; h++) if ((h - x) ** 2 + (j - y) ** 2 <= r * r) this.put(h, j, k); } } return this;
  }
  /** Draw shapes, then light them as one solid lump from the top left, with a dark edge. */
  part(ramp: Ramp, draw: (p: Pix) => void, o: { deep?: number; edge?: Ink | null; shine?: boolean } = {}): this {
    const m = (this.mask = new Uint8Array(this.w * this.h)); draw(this); this.mask = null; const { w, h } = this, deep = o.deep ?? 3, on = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] > 0, edge = o.edge === undefined ? ramp[0] : o.edge;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!on(x, y)) continue; let dark = deep + 1, lit = deep + 1; for (let s = 1; s <= deep; s++) { if (dark > deep && (!on(x + (s >> 1), y + s) || !on(x + s, y + (s >> 1)))) dark = s; if (lit > deep && !on(x - s, y - s)) lit = s; }
      let c: Ink = ramp[1]; if (dark <= deep) c = ramp[0]; else if (lit <= Math.max(1, deep - 1)) c = ramp[2]; if (o.shine !== false && lit === 2 && dark > deep && !on(x - 2, y - 3) && on(x - 1, y - 1)) c = ramp[3];
      if (edge && (!on(x + 1, y) || !on(x, y + 1) || !on(x - 1, y) || !on(x, y - 1))) c = edge; this.d[y * w + x] = INDEX[c];
    } return this;
  }
  /** Ink line round everything drawn so far. */
  outline(c: Ink = 'ink'): this { const s = this.d.slice(), { w, h } = this, k = INDEX[c]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!s[y * w + x] && ((x > 0 && s[y * w + x - 1]) || (x < w - 1 && s[y * w + x + 1]) || (y > 0 && s[(y - 1) * w + x]) || (y < h - 1 && s[(y + 1) * w + x]))) this.d[y * w + x] = k; return this; }
  /** Picture from text: one letter per pixel, looked up in `key`. */
  rows(x: number, y: number, rows: string[], key: Record<string, Ink>): this { rows.forEach((r, j) => [...r].forEach((ch, i) => { const c = key[ch]; if (c) this.put(x + i, y + j, INDEX[c]); })); return this; }
  /** Copy another picture in. */
  stamp(o: Pix, x: number, y: number, flip = false): this { for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) { const c = o.d[j * o.w + (flip ? o.w - 1 - i : i)]; if (c) this.put(x + i, y + j, c); } return this; }
  /** Swap colours, for flashes and shadows. */
  recolor(f: (c: Ink, x: number, y: number) => Ink | null): Pix { const q = new Pix(this.w, this.h); this.d.forEach((c, i) => { if (c) { const n = f(NAMES[c - 1], i % this.w, (i / this.w) | 0); q.d[i] = n ? INDEX[n] : 0; } }); return q; }
  /** Straight onto a page, holes and all. */
  onto(g: CanvasRenderingContext2D, x: number, y: number): void { const img = g.createImageData(this.w, this.h); this.d.forEach((v, i) => { const q = v ? RGB[v - 1] : RGB[0]; img.data[i * 4] = q[0]; img.data[i * 4 + 1] = q[1]; img.data[i * 4 + 2] = q[2]; img.data[i * 4 + 3] = 255; }); g.putImageData(img, x, y); }
  /** Onto a real canvas, at one pixel each. */
  canvas(): HTMLCanvasElement { const c = document.createElement('canvas'); c.width = this.w; c.height = this.h; const g = c.getContext('2d')!, img = g.createImageData(this.w, this.h); this.d.forEach((v, i) => { if (!v) return; const [r, b, l] = RGB[v - 1]; img.data[i * 4] = r; img.data[i * 4 + 1] = b; img.data[i * 4 + 2] = l; img.data[i * 4 + 3] = 255; }); g.putImageData(img, 0, 0); return c; }
}
/** Steady scatter for texture. */
export const grain = (x: number, y: number, s = 0): number => { let n = Math.imul(x + 11, 374761393) + Math.imul(y + 7, 668265263) + Math.imul(s + 3, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
