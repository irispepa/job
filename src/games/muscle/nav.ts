import { ROOMS, roomEnds, type Box, type RoomId } from './layout';

/** Flat collision for circles and sight lines against boxes. */
export const inside = (b: Box, x: number, z: number, r = 0): boolean => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r;

/** Push a circle out of every box it touches. Returns true if anything was in the way. */
export function slide(p: { x: number; z: number }, r: number, boxes: readonly Box[]): boolean {
  let hit = false;
  for (let pass = 0; pass < 2; pass++) for (const b of boxes) {
    if (!inside(b, p.x, p.z, r)) continue;
    const qx = Math.min(b.x1, Math.max(b.x0, p.x)), qz = Math.min(b.z1, Math.max(b.z0, p.z)), dx = p.x - qx, dz = p.z - qz, d = Math.hypot(dx, dz);
    if (d > 1e-6) { if (d >= r) continue; p.x = qx + (dx / d) * r; p.z = qz + (dz / d) * r; } else { // centre is inside: leave by the nearest side
      const l = p.x - b.x0, q = b.x1 - p.x, f = p.z - b.z0, n = b.z1 - p.z, m = Math.min(l, q, f, n);
      if (m === l) p.x = b.x0 - r; else if (m === q) p.x = b.x1 + r; else if (m === f) p.z = b.z0 - r; else p.z = b.z1 + r;
    }
    hit = true;
  }
  return hit;
}
/** Fraction along a flat segment where it first meets a box at least `h` tall, or 1. */
export function sweep(x0: number, z0: number, x1: number, z1: number, boxes: readonly Box[], h = 0, pad = 0): number {
  const dx = x1 - x0, dz = z1 - z0; let best = 1;
  for (const b of boxes) {
    if (b.h < h) continue; let t0 = 0, t1 = best;
    if (Math.abs(dx) < 1e-9) { if (x0 <= b.x0 - pad || x0 >= b.x1 + pad) continue; } else { let a = (b.x0 - pad - x0) / dx, c = (b.x1 + pad - x0) / dx; if (a > c) [a, c] = [c, a]; if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
    if (Math.abs(dz) < 1e-9) { if (z0 <= b.z0 - pad || z0 >= b.z1 + pad) continue; } else { let a = (b.z0 - pad - z0) / dz, c = (b.z1 + pad - z0) / dz; if (a > c) [a, c] = [c, a]; if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
    if (t0 < best) best = t0;
  }
  return best;
}
export const clear = (x0: number, z0: number, x1: number, z1: number, boxes: readonly Box[], h = 0, pad = 0): boolean => sweep(x0, z0, x1, z1, boxes, h, pad) >= 1;

const CELL = 0.5, PAD = 4;
/** Walking distances to one spot, spread across a room and the passage either side of it. */
export class Field {
  private x0 = 0; private z0 = 0; private w = 0; private d = 0; private open = new Uint8Array(0); private dist = new Uint16Array(0); private queue = new Uint32Array(0); private tx = -1; private tz = -1;
  /** Mark which cells a walker of radius `r` can stand in. */
  map(room: RoomId, boxes: readonly Box[], r: number): void {
    const R = ROOMS[room], e = roomEnds(R); this.x0 = R.cx - R.w / 2; this.z0 = e.far - PAD; this.w = Math.round(R.w / CELL); this.d = Math.round((R.d + PAD * 2) / CELL);
    const n = this.w * this.d; if (this.open.length !== n) { this.open = new Uint8Array(n); this.dist = new Uint16Array(n); this.queue = new Uint32Array(n); }
    for (let j = 0, i = 0; j < this.d; j++) for (let k = 0; k < this.w; k++, i++) { const x = this.x0 + (k + 0.5) * CELL, z = this.z0 + (j + 0.5) * CELL; this.open[i] = boxes.some((b) => inside(b, x, z, r)) ? 0 : 1; }
    this.tx = -1;
  }
  private cell(x: number, z: number): number { const k = Math.min(this.w - 1, Math.max(0, Math.floor((x - this.x0) / CELL))), j = Math.min(this.d - 1, Math.max(0, Math.floor((z - this.z0) / CELL))); return j * this.w + k; }
  private nearOpen(i: number): number {
    if (this.open[i]) return i; const k = i % this.w, j = (i / this.w) | 0; let best = i, bd = 99;
    for (let dj = -3; dj <= 3; dj++) for (let dk = -3; dk <= 3; dk++) { const a = k + dk, b = j + dj; if (a < 0 || b < 0 || a >= this.w || b >= this.d || !this.open[b * this.w + a]) continue; const d = dk * dk + dj * dj; if (d < bd) { bd = d; best = b * this.w + a; } }
    return best;
  }
  aim(x: number, z: number): void {
    const s = this.nearOpen(this.cell(x, z)); if (s === this.tx && this.tz >= 0) return; this.tx = s; this.tz = 1;
    const { dist, queue, open, w, d } = this; dist.fill(65535); dist[s] = 0; queue[0] = s; let head = 0, tail = 1;
    while (head < tail) { const i = queue[head++], k = i % w, c = dist[i] + 1; if (k > 0 && open[i - 1] && dist[i - 1] > c) { dist[i - 1] = c; queue[tail++] = i - 1; } if (k < w - 1 && open[i + 1] && dist[i + 1] > c) { dist[i + 1] = c; queue[tail++] = i + 1; } if (i >= w && open[i - w] && dist[i - w] > c) { dist[i - w] = c; queue[tail++] = i - w; } if (i < w * (d - 1) && open[i + w] && dist[i + w] > c) { dist[i + w] = c; queue[tail++] = i + w; } }
  }
  /** Downhill direction from here. */
  step(x: number, z: number, out: { x: number; z: number }): number {
    const i = this.nearOpen(this.cell(x, z)), k = i % this.w, j = (i / this.w) | 0; let best = this.dist[i], bx = k, bz = j;
    for (let dj = -1; dj <= 1; dj++) for (let dk = -1; dk <= 1; dk++) {
      const a = k + dk, b = j + dj; if ((!dk && !dj) || a < 0 || b < 0 || a >= this.w || b >= this.d) continue; const q = b * this.w + a; if (!this.open[q]) continue;
      if (dk && dj && (!this.open[j * this.w + a] || !this.open[b * this.w + k])) continue; const v = this.dist[q]; if (v < best) { best = v; bx = a; bz = b; }
    }
    const tx = this.x0 + (bx + 0.5) * CELL - x, tz = this.z0 + (bz + 0.5) * CELL - z, l = Math.hypot(tx, tz) || 1; out.x = tx / l; out.z = tz / l; return this.dist[i];
  }
}
