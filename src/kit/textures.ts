import * as THREE from 'three';
import { clamp, smooth } from '../core/math';

/** Tileable value noise. `period` is how many cells fit across the texture. */
function hash(x: number, y: number, s: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function noise(u: number, v: number, px: number, py = px, seed = 1): number {
  const x = u * px, y = v * py, xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi);
  const w = (n: number, p: number) => ((n % p) + p) % p;
  const a = hash(w(xi, px), w(yi, py), seed), b = hash(w(xi + 1, px), w(yi, py), seed);
  const c = hash(w(xi, px), w(yi + 1, py), seed), d = hash(w(xi + 1, px), w(yi + 1, py), seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export const fbm = (u: number, v: number, p: number, oct = 4, seed = 1): number => {
  let s = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { s += a * noise(u, v, p << i, p << i, seed + i); n += a; a /= 2; } return s / n;
};

/** One texel: brightness multiplier (around 1), bump height, and roughness multiplier. */
interface Texel { l: number; h: number; r: number }
type Painter = (u: number, v: number) => Texel;
export interface Surface { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture; metres: number; bump: number }

const line = (x: number, w: number): number => smooth(Math.min(x, 1 - x) / w);

const PAINTERS = {
  plaster: { size: 256, metres: 3, bump: 0.5, paint: (u, v) => { const n = fbm(u, v, 5, 5, 3), s = noise(u, v, 60, 60, 9); return { l: 0.93 + n * 0.12, h: n * 0.7 + s * 0.15, r: 0.95 + n * 0.1 }; } },
  wood: { size: 512, metres: 2, bump: 0.8, paint: (u, v) => {
    const plank = Math.floor(v * 8), pv = v * 8 - plank, off = hash(plank, 7, 2), pu = (u + off) % 1, board = Math.floor(pu * 2), bu = pu * 2 - board;
    const tone = hash(plank, board, 5), warp = noise(pu, v, 6, 24, 4) * 0.35, grain = noise(pu, v + warp * 0.04, 10, 190, 6);
    const ring = 0.5 + 0.5 * Math.sin((pv + warp) * 16 + tone * 30), edge = Math.min(line(pv, 0.06), line(bu, 0.008));
    return { l: (0.8 + tone * 0.22 + grain * 0.14 + ring * 0.05) * (0.45 + 0.55 * edge), h: edge * 0.8 + grain * 0.2, r: 0.75 + grain * 0.35 + (1 - edge) * 0.3 };
  } },
  tile: { size: 256, metres: 2, bump: 1, paint: (u, v) => {
    const a = u * 2, b = v * 2, e = Math.min(line(a % 1, 0.03), line(b % 1, 0.03)), c = (Math.floor(a) + Math.floor(b)) % 2, n = fbm(u, v, 4, 4, 8), vein = Math.abs(Math.sin((u + v * 0.6 + n * 1.4) * 14));
    return { l: (c ? 1.0 : 0.74) * (0.94 + 0.09 * smooth(vein * 2.5)) * (0.6 + 0.4 * e), h: e, r: 0.55 + n * 0.5 + (1 - e) * 0.9 };
  } },
  carpet: { size: 256, metres: 1.6, bump: 1.4, paint: (u, v) => {
    const n = noise(u, v, 128, 128, 3), m = fbm(u, v, 6, 3, 5), x = (u * 4) % 1 - 0.5, y = (v * 4 + (Math.floor(u * 4) % 2) * 0.5) % 1 - 0.5, d = Math.hypot(x, y), ring = smooth((0.06 - Math.abs(d - 0.27)) * 24);
    return { l: 0.78 + n * 0.22 + m * 0.1 + ring * 0.2, h: n, r: 1.15 };
  } },
  metal: { size: 256, metres: 2, bump: 0.35, paint: (u, v) => { const b = noise(u, v, 3, 128, 2), s = fbm(u, v, 6, 4, 7); return { l: 0.92 + b * 0.1 + s * 0.04, h: b * 0.4, r: 0.7 + b * 0.35 + s * 0.35 }; } },
  panel: { size: 256, metres: 2, bump: 1, paint: (u, v) => {
    const a = (u * 2) % 1, b = v, e = Math.min(line(a, 0.025), line(b, 0.0125)), s = fbm(u, v, 6, 4, 7), bolt = Math.hypot((a < 0.5 ? a : 1 - a) - 0.08, ((b < 0.5 ? b : 1 - b) - 0.04) * 2);
    const k = smooth((0.03 - bolt) * 60); return { l: (0.93 + s * 0.1) * (0.5 + 0.5 * e), h: e * 0.7 + k * 0.5, r: 0.8 + s * 0.4 };
  } },
  brick: { size: 256, metres: 2, bump: 1.2, paint: (u, v) => {
    const row = Math.floor(v * 16), x = u * 5 + (row % 2) * 0.5, bx = Math.floor(x) % 5, e = Math.min(line(x % 1, 0.045), line((v * 16) % 1, 0.12)), t = hash(bx, row, 4), n = fbm(u, v, 16, 3, 2);
    return { l: e < 0.5 ? 0.66 + n * 0.1 : 0.78 + t * 0.26 + n * 0.12, h: e * 0.8 + n * 0.25, r: 1.05 };
  } },
  concrete: { size: 256, metres: 4, bump: 0.7, paint: (u, v) => { const n = fbm(u, v, 4, 6, 11), pit = noise(u, v, 90, 90, 3); return { l: 0.84 + n * 0.24 - (pit > 0.93 ? 0.12 : 0), h: n * 0.6 - (pit > 0.93 ? 0.5 : 0), r: 0.95 + n * 0.15 }; } },
  asphalt: { size: 256, metres: 4, bump: 1, paint: (u, v) => { const g = noise(u, v, 128, 128, 3), n = fbm(u, v, 3, 5, 6); return { l: 0.78 + g * 0.24 + n * 0.16, h: g, r: 0.85 + n * 0.25 }; } },
  fabric: { size: 128, metres: 0.5, bump: 1, paint: (u, v) => { const w = 0.5 + 0.25 * (Math.sin(u * 201) + Math.sin(v * 201)), n = noise(u, v, 24, 24, 2); return { l: 0.86 + w * 0.14 + n * 0.05, h: w, r: 1.1 }; } },
  smooth: { size: 64, metres: 1, bump: 0.15, paint: (u, v) => { const n = fbm(u, v, 4, 3, 4); return { l: 0.98 + n * 0.03, h: n, r: 0.95 + n * 0.1 }; } },
} satisfies Record<string, { size: number; metres: number; bump: number; paint: Painter }>;
export type SurfaceName = keyof typeof PAINTERS;

const cache = new Map<SurfaceName, Surface>();
const finish = (data: Uint8Array<ArrayBuffer>, size: number, srgb: boolean): THREE.DataTexture => {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.userData.shared = true; t.needsUpdate = true; return t;
};

/** Shared surface textures, painted once on first use. Brightness averages near 1 so vertex colour sets the hue. */
export function surface(name: SurfaceName): Surface {
  const hit = cache.get(name); if (hit) return hit;
  const { size, metres, bump, paint } = PAINTERS[name];
  const col = new Uint8Array(size * size * 4), nrm = new Uint8Array(size * size * 4), rgh = new Uint8Array(size * size * 4), H = new Float32Array(size * size);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const t = (paint as Painter)(x / size, y / size), o = i * 4, c = Math.round(clamp(t.l * 0.92) ** (1 / 1.0) * 255), r = Math.round(clamp(t.r * 0.66) * 255);
    col[o] = col[o + 1] = col[o + 2] = c; rgh[o] = rgh[o + 1] = rgh[o + 2] = r; col[o + 3] = rgh[o + 3] = 255; H[i] = t.h;
  }
  const at = (x: number, y: number) => H[((y + size) % size) * size + ((x + size) % size)], k = size / 128;
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * k, dy = (at(x, y - 1) - at(x, y + 1)) * k, l = 1 / Math.hypot(dx, dy, 1), o = i * 4;
    nrm[o] = (dx * l * 0.5 + 0.5) * 255; nrm[o + 1] = (dy * l * 0.5 + 0.5) * 255; nrm[o + 2] = (l * 0.5 + 0.5) * 255; nrm[o + 3] = 255;
  }
  const s: Surface = { map: finish(col, size, true), normalMap: finish(nrm, size, false), roughnessMap: finish(rgh, size, false), metres, bump };
  cache.set(name, s); return s;
}

/** Draw a one-off picture: signs, labels, posters, screens. Caller's scene owns and frees it. */
export function drawn(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

let blob: THREE.Texture | null = null;
/** Soft round shadow for grounding small things. */
export function blobTexture(): THREE.Texture {
  if (blob) return blob;
  blob = drawn(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,.62)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  blob.userData.shared = true; return blob;
}
