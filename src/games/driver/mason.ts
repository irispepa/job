import * as THREE from 'three';
import { col } from '../../kit/palette';
import { FIN, type Finish, type V3 } from '../../kit/geo';
import { toyMaterial, worldMaterial, type WorldMat } from '../../kit/materials';
import { surface } from '../../kit/textures';

/**
 * Lays a whole city quickly. The kit's shapes are lovely but slow to merge by the thousand, so bulk scenery is written
 * straight into buffers here, in the same two materials, with light painted into the corners instead of traced.
 */
export interface Glow { x: number; y: number; z: number; color: THREE.Color; power: number; range: number }
export interface Air { sky: string; ground: string; power: number; /** How much lamps show on painted things. */ lamp: number }
type Stamp = { p: Float32Array; n: Float32Array; c: Float32Array; s: Float32Array; i: ArrayLike<number>; count: number };

class Bin {
  p = new Float32Array(6000); n = new Int8Array(8000); c = new Float32Array(6000); s = new Float32Array(6000); uv = new Float32Array(4000); ao = new Float32Array(2000); i = new Uint32Array(6000); v = 0; t = 0;
  constructor(readonly textured: boolean, readonly toy: boolean) {}
  room(v: number, t: number): void {
    const grow = <T extends Float32Array | Int8Array | Uint32Array>(a: T, need: number): T => { if (need <= a.length) return a; const b = new (a.constructor as new (n: number) => T)(Math.max(need, a.length * 2)); b.set(a as never); return b; };
    const n = this.v + v; this.p = grow(this.p, n * 3); this.n = grow(this.n, n * 4); this.c = grow(this.c, n * 3); this.ao = grow(this.ao, n); if (this.toy) this.s = grow(this.s, n * 3); if (this.textured) this.uv = grow(this.uv, n * 2); this.i = grow(this.i, this.t + t);
  }
}
const BOX_F: Array<[V3, V3, V3]> = [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]];

export class Mason {
  private bins = new Map<string, Bin>(); readonly lamps: Glow[] = []; private readonly stack: THREE.Matrix4[] = []; private M = new THREE.Matrix4(); private readonly K = new THREE.Color(); private cache = new Map<string, THREE.Color>(); private static stamps = new WeakMap<THREE.BufferGeometry, Stamp>();
  /** Quads from the sign sheet: positions, uvs, brightness. */
  readonly signs = { p: [] as number[], uv: [] as number[], c: [] as number[], i: [] as number[] };
  /** Shade at a height above the local floor. */
  ao = (y: number): number => 0.52 + 0.48 * Math.min(1, Math.max(0, y) / 7) ** 0.7;

  // ---- where we are working ----
  push(x: number, y: number, z: number, yaw = 0): this { this.stack.push(this.M); this.M = new THREE.Matrix4().multiplyMatrices(this.M, T1.makeRotationY(yaw).setPosition(x, y, z)); return this; }
  tilt(rx: number, rz = 0): this { this.M.multiply(T1.makeRotationFromEuler(E.set(rx, 0, rz))); return this; }
  pop(): this { this.M = this.stack.pop()!; return this; }
  spot(x: number, y: number, z: number): THREE.Vector3 { return new THREE.Vector3(x, y, z).applyMatrix4(this.M); }
  private color(c: string): THREE.Color { let k = this.cache.get(c); if (!k) this.cache.set(c, (k = col(c).clone())); return k; }
  private bin(mat: WorldMat | 'toy'): Bin { let b = this.bins.get(mat); if (!b) this.bins.set(mat, (b = new Bin(mat !== 'toy', mat === 'toy'))); return b; }

  // ---- shapes ----
  /** Four corners, anticlockwise from the front. Split into rows for shading if tall. */
  quad(mat: WorldMat | 'toy', a: V3, b: V3, c: V3, d: V3, color: string, fin: Finish = FIN.matte, rows = 1, shade = 1): this {
    const B = this.bin(mat), k = this.color(color), m = this.M.elements; B.room((rows + 1) * 2, rows * 6); const nx0 = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), ny0 = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), nz0 = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    const nx = m[0] * nx0 + m[4] * ny0 + m[8] * nz0, ny = m[1] * nx0 + m[5] * ny0 + m[9] * nz0, nz = m[2] * nx0 + m[6] * ny0 + m[10] * nz0, l = Math.hypot(nx, ny, nz) || 1, first = B.v;
    for (let r = 0; r <= rows; r++) for (let q = 0; q < 2; q++) { const t = r / rows, lo = q ? b : a, hi = q ? c : d, x = lo[0] + (hi[0] - lo[0]) * t, y = lo[1] + (hi[1] - lo[1]) * t, z = lo[2] + (hi[2] - lo[2]) * t; this.vert(B, mat, x, y, z, nx / l, ny / l, nz / l, k, fin, shade * this.ao(y)); }
    for (let r = 0; r < rows; r++) { const o = first + r * 2; B.i.set([o, o + 1, o + 3, o, o + 3, o + 2], B.t); B.t += 6; } return this;
  }
  /** Local position, world normal. */
  private vert(B: Bin, mat: WorldMat | 'toy', x: number, y: number, z: number, nx: number, ny: number, nz: number, k: THREE.Color, fin: Finish, ao: number): void {
    const m = this.M.elements, X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14], v = B.v++; B.p[v * 3] = X; B.p[v * 3 + 1] = Y; B.p[v * 3 + 2] = Z; B.n[v * 4] = nx * 127; B.n[v * 4 + 1] = ny * 127; B.n[v * 4 + 2] = nz * 127; B.c[v * 3] = k.r; B.c[v * 3 + 1] = k.g; B.c[v * 3 + 2] = k.b; B.ao[v] = ao;
    if (B.toy) { B.s[v * 3] = fin[0]; B.s[v * 3 + 1] = fin[1]; B.s[v * 3 + 2] = fin[2]; }
    else { const s = 1 / METRES(mat as WorldMat), ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz); if (ay >= ax && ay >= az) { B.uv[v * 2] = X * s; B.uv[v * 2 + 1] = Z * s; } else { B.uv[v * 2] = (ax > az ? Z : X) * s; B.uv[v * 2 + 1] = Y * s; } }
  }
  /** Box centred on x and z, standing on y. `cut` softens every edge. Faces: f front, k back, r right, l left, t top, b bottom. */
  box(mat: WorldMat | 'toy', w: number, h: number, d: number, at: V3, color: string, fin: Finish = FIN.matte, o: { cut?: number; skip?: string; rows?: number; shade?: number } = {}): this {
    const x = w / 2, y = h / 2, z = d / 2, [X, Y0, Z] = at, Y = Y0 + y, c = Math.min(o.cut ?? 0, x * 0.9, y * 0.9, z * 0.9), skip = o.skip ?? '', rows = o.rows ?? 1, sh = o.shade ?? 1, H: V3 = [x, y, z];
    BOX_F.forEach(([n, u, v], i) => {
      if (skip.includes('fkrltb'[i])) return; const at3 = (su: number, sv: number): V3 => { const q: V3 = [X, Y, Z]; for (let a = 0; a < 3; a++) q[a] += n[a] * H[a] + u[a] * su * (H[a] - c) + v[a] * sv * (H[a] - c); return q; };
      this.quad(mat, at3(-1, -1), at3(1, -1), at3(1, 1), at3(-1, 1), color, fin, i < 4 ? rows : 1, sh);
    });
    if (c > 0) { // bevels along the twelve edges; the tiny corner gaps are closed with triangles drawn as thin quads
      const P = (sx: number, sy: number, sz: number, k: 0 | 1 | 2): V3 => [X + sx * (k === 0 ? x : x - c), Y + sy * (k === 1 ? y : y - c), Z + sz * (k === 2 ? z : z - c)];
      for (const s of [1, -1]) for (const t of [1, -1]) {
        const e = (a: V3, b: V3, cc: V3, dd: V3, flip: boolean) => (flip ? this.quad(mat, b, a, dd, cc, color, fin, 1, sh * 1.06) : this.quad(mat, a, b, cc, dd, color, fin, 1, sh * 1.06));
        e(P(s, -1, t, 2), P(s, -1, t, 0), P(s, 1, t, 0), P(s, 1, t, 2), s * t < 0); // upright edges
        if (t > 0 || !skip.includes('b')) { e(P(-1, t, s, 2), P(1, t, s, 2), P(1, t, s, 1), P(-1, t, s, 1), s * t < 0); e(P(s, t, 1, 0), P(s, t, -1, 0), P(s, t, -1, 1), P(s, t, 1, 1), s * t < 0); for (const q of [1, -1]) { const a = P(s, t, q, 0), b = P(s, t, q, 1), g = P(s, t, q, 2); if (s * t * q > 0) this.tri(mat, a, b, g, color, fin, sh); else this.tri(mat, b, a, g, color, fin, sh); } }
      }
    } return this;
  }
  tri(mat: WorldMat | 'toy', a: V3, b: V3, c: V3, color: string, fin: Finish = FIN.matte, shade = 1): this { const B = this.bin(mat), k = this.color(color), m = this.M.elements; B.room(3, 3); const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, nx = m[0] * x + m[4] * y + m[8] * z, ny = m[1] * x + m[5] * y + m[9] * z, nz = m[2] * x + m[6] * y + m[10] * z, l = Math.hypot(nx, ny, nz) || 1, o = B.v; for (const q of [a, b, c]) this.vert(B, mat, q[0], q[1], q[2], nx / l, ny / l, nz / l, k, fin, shade * this.ao(q[1])); B.i.set([o, o + 1, o + 2], B.t); B.t += 3; return this; }
  /** Post, pipe, tank or cone. */
  post(mat: WorldMat | 'toy', rTop: number, rBot: number, h: number, at: V3, color: string, fin: Finish = FIN.matte, seg = 8, cap = true): this {
    const B = this.bin(mat), k = this.color(color), m = this.M.elements; B.room(seg * 2 + 2 + (cap ? seg + 1 : 0), seg * 9); const o = B.v, lean = (rBot - rTop) / h, q = 1 / Math.hypot(1, lean);
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = c * q, y = lean * q, z = s * q, nx = m[0] * x + m[4] * y + m[8] * z, ny = m[1] * x + m[5] * y + m[9] * z, nz = m[2] * x + m[6] * y + m[10] * z; this.vert(B, mat, at[0] + c * rBot, at[1], at[2] + s * rBot, nx, ny, nz, k, fin, this.ao(at[1])); this.vert(B, mat, at[0] + c * rTop, at[1] + h, at[2] + s * rTop, nx, ny, nz, k, fin, this.ao(at[1] + h)); }
    for (let i = 0; i < seg; i++) { const a = o + i * 2; B.i.set([a, a + 1, a + 3, a, a + 3, a + 2], B.t); B.t += 6; }
    if (cap && rTop > 0.01) { const c0 = B.v; this.vert(B, mat, at[0], at[1] + h, at[2], m[4], m[5], m[6], k, fin, 1); for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; this.vert(B, mat, at[0] + Math.cos(a) * rTop, at[1] + h, at[2] + Math.sin(a) * rTop, m[4], m[5], m[6], k, fin, 1); } for (let i = 0; i < seg; i++) { B.i.set([c0, c0 + 1 + ((i + 1) % seg), c0 + 1 + i], B.t); B.t += 3; } } return this;
  }
  /** Copy in a ready-made toy shape. `tint` multiplies its colours. */
  stamp(geo: THREE.BufferGeometry, at: V3 = [0, 0, 0], scale: number | V3 = 1, yaw = 0, tint?: string, glow = 0): this {
    let S = Mason.stamps.get(geo); if (!S) { S = { p: geo.attributes.position.array as Float32Array, n: geo.attributes.normal.array as Float32Array, c: geo.attributes.color.array as Float32Array, s: geo.attributes.surf.array as Float32Array, i: geo.index!.array, count: geo.attributes.position.count }; Mason.stamps.set(geo, S); }
    const B = this.bin('toy'), sc = typeof scale === 'number' ? [scale, scale, scale] : scale, c = Math.cos(yaw), s = Math.sin(yaw), m = this.M.elements, t = tint ? this.color(tint) : null; B.room(S.count, S.i.length); const o = B.v;
    for (let i = 0; i < S.count; i++) { const px = S.p[i * 3] * sc[0], py = S.p[i * 3 + 1] * sc[1], pz = S.p[i * 3 + 2] * sc[2], a = S.n[i * 3], b = S.n[i * 3 + 1], d = S.n[i * 3 + 2], rx = a * c + d * s, rz = -a * s + d * c, y = at[1] + py; this.K.setRGB(S.c[i * 3], S.c[i * 3 + 1], S.c[i * 3 + 2]); if (t) this.K.multiply(t); this.vert(B, 'toy', at[0] + px * c + pz * s, y, at[2] - px * s + pz * c, m[0] * rx + m[4] * b + m[8] * rz, m[1] * rx + m[5] * b + m[9] * rz, m[2] * rx + m[6] * b + m[10] * rz, this.K, [S.s[i * 3], S.s[i * 3 + 1], S.s[i * 3 + 2] + glow], this.ao(y)); }
    for (let i = 0; i < S.i.length; i++) B.i[B.t + i] = o + S.i[i]; B.t += S.i.length; return this;
  }
  /** A picture from the sign sheet. uv is [u0, v0, u1, v1]. */
  sign(w: number, h: number, at: V3, uv: [number, number, number, number], light = 1, yaw = 0, double = false): this {
    const S = this.signs, c = Math.cos(yaw), s = Math.sin(yaw); for (const side of double ? [1, -1] : [1]) { const o = S.p.length / 3; for (const [u, v] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { const x = u * w * side, z = 0.012 * side, q = this.spot(at[0] + x * c + z * s, at[1] + v * h, at[2] - x * s + z * c); S.p.push(q.x, q.y, q.z); S.uv.push(u < 0 ? uv[0] : uv[2], v < 0 ? uv[1] : uv[3]); S.c.push(light, light, light); } S.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } return this;
  }
  lamp(at: V3, color: string, power: number, range: number): this { const p = this.spot(...at); this.lamps.push({ x: p.x, y: p.y, z: p.z, color: this.color(color), power, range }); return this; }

  /** A strip of ground: rows of points across the road, each column with its own colour and shade. Normals point up. */
  sheet(mat: WorldMat, rows: V3[][], colors: string[], shades: number[]): this {
    const B = this.bin(mat), n = rows[0].length, ks = colors.map((c) => this.color(c)); B.room(rows.length * n, (rows.length - 1) * (n - 1) * 6); const o = B.v; for (const r of rows) r.forEach((p, j) => this.vert(B, mat, p[0], p[1], p[2], 0, 1, 0, ks[j], FIN.matte, shades[j]));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = o + i * n + j, b = a + 1, c = a + n, d = c + 1; B.i.set([a, b, d, a, d, c], B.t); B.t += 6; } return this;
  }
  /** Thin bar between two points. */
  rod(mat: WorldMat | 'toy', a: V3, b: V3, r: number, color: string, fin: Finish = FIN.matte, seg = 5): this {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); this.stack.push(this.M); this.M = new THREE.Matrix4().multiplyMatrices(this.M, T1.compose(A, new THREE.Quaternion().setFromUnitVectors(UP, d.divideScalar(l || 1)), new THREE.Vector3(1, 1, 1))); const ao = this.ao; this.ao = () => 1; this.post(mat, r, r, l, [0, 0, 0], color, fin, seg, false); this.ao = ao; this.M = this.stack.pop()!; return this;
  }

  // ---- finish ----
  /** Paint the light in and hand over meshes. `lamps` may include the neighbours' so pools cross chunk edges. */
  build(air: Air, lamps: Glow[], signMat: THREE.Material | null): THREE.Group {
    const g = new THREE.Group(), sky = col(air.sky), low = col(air.ground);
    for (const [mat, B] of this.bins) {
      if (!B.v) continue; const n = B.v, geo = new THREE.BufferGeometry(), bake = B.toy ? null : new Uint8Array(n * 4); let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < n; i++) { const x = B.p[i * 3], z = B.p[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } const near = lamps.filter((l) => l.x > x0 - l.range && l.x < x1 + l.range && l.z > z0 - l.range && l.z < z1 + l.range);
      for (let i = 0; i < n; i++) {
        const x = B.p[i * 3], y = B.p[i * 3 + 1], z = B.p[i * 3 + 2], nx = B.n[i * 4] / 127, ny = B.n[i * 4 + 1] / 127, nz = B.n[i * 4 + 2] / 127, t = ny * 0.5 + 0.5, a = B.ao[i]; let r = 0, gg = 0, b = 0;
        for (const l of near) { const dx = l.x - x, dz = l.z - z; if (dx > l.range || dx < -l.range || dz > l.range || dz < -l.range) continue; const dy = l.y - y, q = Math.sqrt(dx * dx + dy * dy + dz * dz); if (q > l.range) continue; const nl = ((nx * dx + ny * dy + nz * dz) / (q || 1) + 0.25) / 1.25; if (nl <= 0) continue; const k = (l.power * nl * (1 - q / l.range) ** 2) / (1 + q * q * 0.05); r += l.color.r * k; gg += l.color.g * k; b += l.color.b * k; }
        if (bake) { const A = air.power * a; bake[i * 4] = Math.min(255, (A * (low.r + (sky.r - low.r) * t) + r) * 255); bake[i * 4 + 1] = Math.min(255, (A * (low.g + (sky.g - low.g) * t) + gg) * 255); bake[i * 4 + 2] = Math.min(255, (A * (low.b + (sky.b - low.b) * t) + b) * 255); }
        else { const dim = 0.72 + 0.28 * a; B.c[i * 3] *= dim; B.c[i * 3 + 1] *= dim; B.c[i * 3 + 2] *= dim; if (B.s[i * 3 + 2] < 0.3) { B.s[i * 3 + 2] += Math.min(1.1, (r * 0.3 + gg * 0.5 + b * 0.2) * air.lamp); const m = Math.max(r, gg, b), w = Math.min(0.55, m * 0.8); if (m > 0.02) { B.c[i * 3] *= 1 - w + (w * r) / m; B.c[i * 3 + 1] *= 1 - w + (w * gg) / m; B.c[i * 3 + 2] *= 1 - w + (w * b) / m; } } }
      }
      geo.setAttribute('position', new THREE.BufferAttribute(B.p.slice(0, n * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(B.n.slice(0, n * 4), 4, true)); geo.setAttribute('color', new THREE.BufferAttribute(B.c.slice(0, n * 3), 3)); if (bake) { geo.setAttribute('bake', new THREE.BufferAttribute(bake, 4, true)); geo.setAttribute('uv', new THREE.BufferAttribute(B.uv.slice(0, n * 2), 2)); } else geo.setAttribute('surf', new THREE.BufferAttribute(B.s.slice(0, n * 3), 3)); geo.setIndex(new THREE.BufferAttribute(n > 65535 ? B.i.slice(0, B.t) : Uint16Array.from(B.i.subarray(0, B.t)), 1));
      const mesh = new THREE.Mesh(geo, mat === 'toy' ? toyMaterial() : worldMaterial(mat as WorldMat)); mesh.name = mat; mesh.castShadow = mat !== 'toy' && mat !== 'asphalt' && mat !== 'concrete'; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; g.add(mesh);
    }
    if (signMat && this.signs.p.length) { const S = this.signs, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(S.uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(S.c, 3)); geo.setIndex(S.i); const m = new THREE.Mesh(geo, signMat); m.name = 'signs'; m.matrixAutoUpdate = false; g.add(m); }
    this.bins.clear(); return g;
  }
}
const UP = new THREE.Vector3(0, 1, 0), T1 = new THREE.Matrix4(), E = new THREE.Euler(), metres = new Map<WorldMat, number>();
const TEX: Partial<Record<WorldMat, Parameters<typeof surface>[0]>> = { paint: 'smooth', glazed: 'smooth', gold: 'metal' };
const METRES = (m: WorldMat): number => { let v = metres.get(m); if (!v) metres.set(m, (v = surface(TEX[m] ?? (m as Parameters<typeof surface>[0])).metres)); return v; };
