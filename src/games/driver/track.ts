import { clamp, lerp } from '../../core/math';

/**
 * Roads, without any drawing. A road is a line sampled every metre, and everything in the game lives beside it:
 * `s` is metres along, `d` is metres to the right of the middle. Forward is (cos h, -sin h) in x and z, so a model facing +x needs rotation.y = h.
 */
export interface Seg {
  /** Metres of straight, or leave out and give a turn. */
  len?: number;
  /** Degrees, right positive, at radius `r`. */
  turn?: number; r?: number;
  /** Half-width between the buildings, and half-width of the tarmac. Carry on from the last segment if left out. */
  w?: number; road?: number;
  /** Metres climbed over the segment. */
  rise?: number;
  /** A name, so dressing can find the place. */
  tag?: string;
}
export interface Frame { x: number; y: number; z: number; h: number; /** Curvature, right positive. */ k: number; w: number; road: number }
export interface Zone { tag: string; from: number; to: number }

const blur = (a: Float32Array, half: number): Float32Array => {
  const n = a.length, out = new Float32Array(n), sum = new Float64Array(n + 1); for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + a[i];
  for (let i = 0; i < n; i++) { const q = Math.min(half, i, n - 1 - i); out[i] = (sum[i + q + 1] - sum[i - q]) / (q * 2 + 1); } return out;
};

export class Path {
  readonly n: number; readonly length: number; readonly zones: Zone[] = [];
  readonly x: Float32Array; readonly y: Float32Array; readonly z: Float32Array; readonly h: Float32Array; readonly k: Float32Array; readonly w: Float32Array; readonly road: Float32Array;

  constructor(segs: Seg[], start = { x: 0, y: 0, z: 0, h: 0 }, soft = 7) {
    const k: number[] = [], w: number[] = [], road: number[] = [], dy: number[] = []; let W = 11, R = 7;
    for (const g of segs) {
      const arc = g.turn ? Math.abs(g.turn) * (Math.PI / 180) * g.r! : 0, len = Math.round(g.len ?? arc), from = k.length; W = g.w ?? W; R = g.road ?? R;
      // the whole-metre rounding goes into the curvature, so corners always turn exactly as far as they say
      for (let i = 0; i < len; i++) { k.push(g.turn ? (g.turn * (Math.PI / 180)) / len : 0); w.push(W); road.push(R); dy.push((g.rise ?? 0) / len); }
      if (g.tag) this.zones.push({ tag: g.tag, from, to: k.length });
    }
    const n = (this.n = k.length + 1); this.length = n - 1; k.push(k[n - 2]); w.push(w[n - 2]); road.push(road[n - 2]); dy.push(0);
    this.k = blur(blur(Float32Array.from(k), soft), soft); this.w = blur(blur(Float32Array.from(w), 7), 5); this.road = blur(blur(Float32Array.from(road), 7), 5); const rise = blur(blur(Float32Array.from(dy), 14), 10);
    this.x = new Float32Array(n); this.y = new Float32Array(n); this.z = new Float32Array(n); this.h = new Float32Array(n);
    let { x, y, z, h } = start; for (let i = 0; i < n; i++) { this.x[i] = x; this.y[i] = y; this.z[i] = z; this.h[i] = h; const m = h - this.k[i] / 2; x += Math.cos(m); z -= Math.sin(m); y += rise[i]; h -= this.k[i]; }
  }
  at(s: number, out: Frame = { x: 0, y: 0, z: 0, h: 0, k: 0, w: 0, road: 0 }): Frame {
    const q = clamp(s, 0, this.length), i = Math.min(this.n - 2, Math.floor(q)), t = q - i, j = i + 1, over = s - q;
    out.x = lerp(this.x[i], this.x[j], t); out.y = lerp(this.y[i], this.y[j], t); out.z = lerp(this.z[i], this.z[j], t); out.h = lerp(this.h[i], this.h[j], t); out.k = lerp(this.k[i], this.k[j], t); out.w = lerp(this.w[i], this.w[j], t); out.road = lerp(this.road[i], this.road[j], t);
    if (over) { out.x += Math.cos(out.h) * over; out.z -= Math.sin(out.h) * over; } return out;
  }
  /** World position of a spot beside the road. */
  spot(s: number, d: number, f: Frame = this.at(s)): { x: number; y: number; z: number; h: number } { this.at(s, f); return { x: f.x + Math.sin(f.h) * d, y: f.y, z: f.z + Math.cos(f.h) * d, h: f.h }; }
  /** Nearest place on the road to a world position, searching around a guess. */
  project(x: number, z: number, near: number, reach = 40): { s: number; d: number } {
    let best = Infinity, bi = 0; for (let i = Math.max(0, Math.floor(near - reach)), e = Math.min(this.n - 1, Math.ceil(near + reach)); i <= e; i++) { const q = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (q < best) { best = q; bi = i; } }
    const h = this.h[bi], dx = x - this.x[bi], dz = z - this.z[bi]; return { s: bi + dx * Math.cos(h) - dz * Math.sin(h), d: dx * Math.sin(h) + dz * Math.cos(h) };
  }
  zone(tag: string): Zone { const z = this.zones.find((q) => q.tag === tag); if (!z) throw new Error(`No zone ${tag}`); return z; }
  mid(tag: string, k = 0.5): number { const z = this.zone(tag); return lerp(z.from, z.to, k); }
}

/** Metres a cut shares with the main road at each end. */
export const LAP = 30;
/** A straight way through a block that the main road goes round. */
export interface Cut {
  id: string; path: Path; /** Where it leaves and rejoins the main road. */ a: number; b: number; /** Needs the garage remote. */ gate: boolean; w: number;
}
/** Which way the main road bends away at the mouth of a cut: -1 left, 1 right. */
export const bendAt = (main: Path, c: Cut): number => Math.sign(main.k[Math.floor(c.a + 20)]) || 1;
export function makeCut(main: Path, id: string, from: string, to: string, gate: boolean, w: number): Cut {
  const a = main.zone(from).from, b = main.zone(to).to, A = main.at(a), B = main.at(b), gap = Math.hypot(B.x - A.x, B.z - A.z), h = Math.atan2(A.z - B.z, B.x - A.x), start = { x: A.x - Math.cos(h) * LAP, y: A.y, z: A.z + Math.sin(h) * LAP, h }, wide = A.w;
  const path = new Path([{ len: LAP + 2, w: wide, road: A.road }, { len: 12, w, road: w }, { len: Math.round(gap) - 28, w, road: w, tag: 'inside', rise: B.y - A.y }, { len: 14, w: w + 1, road: w }, { len: LAP, w: B.w, road: B.road }], start); return { id, path, a, b, gate, w };
}
/** How far along the main road a spot inside a cut counts as. */
export function cutProgress(c: Cut, s: number): number { const L = c.path.length; return s < LAP ? c.a - LAP + s : s > L - LAP ? c.b + s - (L - LAP) : lerp(c.a, c.b, (s - LAP) / (L - 2 * LAP)); }
