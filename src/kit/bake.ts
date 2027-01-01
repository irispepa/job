import * as THREE from 'three';
import { Rng } from '../core/rng';
import { col } from './palette';
import type { V3 } from './geo';

/** A lamp for the baker. `size` softens its shadows. */
export interface BakeLight { at: V3; color: string; power: number; range: number; size?: number; dir?: V3; cone?: number }
export interface Ambient { sky: string; ground: string; power: number; /** How much nearby surfaces bounce. */ bounce?: number; bounceColor?: string; reach?: number }

/** Axis-aligned blockers, binned so each ray only tests its neighbourhood. */
export class Occluders {
  private readonly b: number[] = [];
  private cells = new Map<string, number[]>();
  private static readonly CELL = 3;
  add(box: THREE.Box3): void {
    const i = this.b.length / 6; this.b.push(box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z);
    const C = Occluders.CELL;
    for (let x = Math.floor(box.min.x / C); x <= Math.floor(box.max.x / C); x++) for (let z = Math.floor(box.min.z / C); z <= Math.floor(box.max.z / C); z++) {
      const k = `${x},${z}`; const l = this.cells.get(k); if (l) l.push(i); else this.cells.set(k, [i]);
    }
  }
  near(x0: number, z0: number, x1: number, z1: number): number[] {
    const C = Occluders.CELL, out = new Set<number>();
    for (let x = Math.floor(Math.min(x0, x1) / C); x <= Math.floor(Math.max(x0, x1) / C); x++) for (let z = Math.floor(Math.min(z0, z1) / C); z <= Math.floor(Math.max(z0, z1) / C); z++)
      for (const i of this.cells.get(`${x},${z}`) ?? []) out.add(i);
    return [...out];
  }
  /** Distance to the first blocker along a unit ray, or Infinity. */
  cast(list: number[], ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): number {
    const b = this.b, ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9); let best = Infinity;
    for (const i of list) {
      const o = i * 6;
      let t0 = (b[o] - ox) * ix, t1 = (b[o + 3] - ox) * ix; if (t0 > t1) { const t = t0; t0 = t1; t1 = t; }
      let a = (b[o + 1] - oy) * iy, c = (b[o + 4] - oy) * iy; if (a > c) { const t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue;
      a = (b[o + 2] - oz) * iz; c = (b[o + 5] - oz) * iz; if (a > c) { const t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c;
      if (t0 > t1 || t1 < 0 || t0 > max) continue;
      if (t0 < 0) continue; // started inside: it is our own surface
      if (t0 < best) best = t0;
    }
    return best;
  }
}

const RAYS: V3[] = (() => { const r = new Rng(11), out: V3[] = [], n = 20; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, a = i * 2.39996 + r.next() * 0.3, s = Math.sqrt(u); out.push([Math.cos(a) * s, Math.sin(a) * s, Math.sqrt(1 - u)]); } return out; })();

/** Irradiance at a point: soft-shadowed lamps, sky, and a warm guess at bounce. */
export class Baker {
  private readonly L; private readonly sky; private readonly ground; private readonly bounce; private readonly reach;
  private readonly rng = new Rng(5);
  constructor(lights: BakeLight[], private readonly amb: Ambient, private readonly occ: Occluders) {
    this.L = lights.map((l) => { const d = l.dir ? new THREE.Vector3(...l.dir).normalize() : null; return { ...l, c: col(l.color), d, cos: Math.cos(((l.cone ?? 180) * Math.PI) / 180) }; });
    this.sky = col(amb.sky); this.ground = col(amb.ground); this.bounce = col(amb.bounceColor ?? amb.ground).clone().multiplyScalar(amb.bounce ?? 0.5); this.reach = amb.reach ?? 2.6;
  }
  at(px: number, py: number, pz: number, nx: number, ny: number, nz: number, out: THREE.Color): THREE.Color {
    const e = 0.02, x = px + nx * e, y = py + ny * e, z = pz + nz * e; let r = 0, g = 0, b = 0;
    for (const l of this.L) {
      let dx = l.at[0] - x, dy = l.at[1] - y, dz = l.at[2] - z; const d = Math.hypot(dx, dy, dz); if (d > l.range) continue;
      dx /= d; dy /= d; dz /= d; const wrap = 0.12, nl = (nx * dx + ny * dy + nz * dz + wrap) / (1 + wrap); if (nl <= 0) continue;
      let spot = 1; if (l.d) { const c = -(dx * l.d.x + dy * l.d.y + dz * l.d.z); spot = Math.min(1, Math.max(0, (c - l.cos) / (1 - l.cos)) * 1.6); if (spot <= 0) continue; }
      const list = this.occ.near(x, z, l.at[0], l.at[2]), s = l.size ?? 0.35, n = 5; let vis = 0;
      for (let i = 0; i < n; i++) {
        const jx = l.at[0] + this.rng.range(-s, s) - x, jy = l.at[1] + this.rng.range(-s, s) * 0.4 - y, jz = l.at[2] + this.rng.range(-s, s) - z, jd = Math.hypot(jx, jy, jz);
        if (this.occ.cast(list, x, y, z, jx / jd, jy / jd, jz / jd, jd - 0.05) === Infinity) vis++;
      }
      if (!vis) continue;
      const fall = (1 - d / l.range) ** 2, k = (l.power * nl * spot * fall * vis) / n / (1 + d * d * 0.12);
      r += l.c.r * k; g += l.c.g * k; b += l.c.b * k;
    }
    // tangent frame for the hemisphere
    const up = Math.abs(ny) < 0.9 ? 0 : 1; let tx = up ? 0 : nz, ty = up ? -nz : 0, tz = up ? ny : -nx; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx, list = this.occ.near(x - this.reach, z - this.reach, x + this.reach, z + this.reach), A = this.amb.power / RAYS.length;
    for (const q of RAYS) {
      const dx = tx * q[0] + bx * q[1] + nx * q[2], dy = ty * q[0] + by * q[1] + ny * q[2], dz = tz * q[0] + bz * q[1] + nz * q[2];
      const h = this.occ.cast(list, x, y, z, dx, dy, dz, this.reach), open = h === Infinity ? 1 : (h / this.reach) ** 1.2, t = dy * 0.5 + 0.5;
      r += A * (open * (this.ground.r + (this.sky.r - this.ground.r) * t) + (1 - open) * this.bounce.r * 0.5);
      g += A * (open * (this.ground.g + (this.sky.g - this.ground.g) * t) + (1 - open) * this.bounce.g * 0.5);
      b += A * (open * (this.ground.b + (this.sky.b - this.ground.b) * t) + (1 - open) * this.bounce.b * 0.5);
    }
    return out.setRGB(r, g, b);
  }
  bake(g: THREE.BufferGeometry): void {
    const p = g.attributes.position, n = g.attributes.normal, B = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { this.at(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), c); B[i * 3] = c.r; B[i * 3 + 1] = c.g; B[i * 3 + 2] = c.b; }
    g.setAttribute('bake', new THREE.BufferAttribute(B, 3));
  }
}
