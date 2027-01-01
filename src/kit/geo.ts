import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from '../core/rng';
import { P, col } from './palette';

export type V3 = [number, number, number];
/** Finish of a toy part: roughness, metalness, glow. */
export type Finish = V3;
export const FIN = {
  vinyl: [0.42, 0, 0] as Finish, matte: [0.85, 0, 0] as Finish, skin: [0.6, 0, 0] as Finish, cloth: [0.95, 0, 0] as Finish,
  gloss: [0.15, 0, 0] as Finish, steel: [0.32, 0.9, 0] as Finish, brass: [0.28, 1, 0] as Finish, rubber: [0.9, 0, 0] as Finish,
  glow: [0.6, 0, 2.2] as Finish, softGlow: [0.6, 0, 0.9] as Finish,
};

export const rbox = (w: number, h: number, d: number, r = 0.05, seg = 2): THREE.BufferGeometry => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const ball = (r: number, seg = 16): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7)));
export const pill = (r: number, len: number, seg = 12): THREE.BufferGeometry => new THREE.CapsuleGeometry(r, len, 4, seg);
export const cyl = (rTop: number, rBot: number, h: number, seg = 16): THREE.BufferGeometry => new THREE.CylinderGeometry(rTop, rBot, h, seg);
export const ring = (r: number, tube: number, seg = 20, tseg = 8, arc = Math.PI * 2): THREE.BufferGeometry => new THREE.TorusGeometry(r, tube, tseg, seg, arc);
/** Round a profile by cutting its corners. Never overshoots, so caps stay shut. */
const soften = (pts: Array<[number, number]>, times: number): Array<[number, number]> => {
  for (let n = 0; n < times; n++) { const out: Array<[number, number]> = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1]; if (i > 0) out.push([a * 0.75 + c * 0.25, b * 0.75 + d * 0.25]); if (i < pts.length - 2) out.push([a * 0.25 + c * 0.75, b * 0.25 + d * 0.75]); } out.push(pts[pts.length - 1]); pts = out; }
  return pts;
};
/** Spun profile. Points are [radius, height], bottom to top. `soft` rounds the corners. */
export const lathe = (pts: Array<[number, number]>, seg = 20, soft = 2): THREE.BufferGeometry => new THREE.LatheGeometry(soften(pts, soft).map(([x, y]) => new THREE.Vector2(x, y)), seg);
/** Cylinder with softened rims. */
export const drum = (r: number, h: number, bevel = 0.04, seg = 20): THREE.BufferGeometry =>
  lathe([[0, -h / 2], [r - bevel, -h / 2], [r - bevel * 0.3, -h / 2 + bevel * 0.3], [r, -h / 2 + bevel], [r, h / 2 - bevel], [r - bevel * 0.3, h / 2 - bevel * 0.3], [r - bevel, h / 2], [0, h / 2]], seg, 0);
export const tube = (pts: V3[], r: number, seg = 16, rs = 8, closed = false): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), seg, r, rs, closed);
/** Flat outline pushed into a bevelled slab, centred on z. */
export const slab = (pts: Array<[number, number]>, depth: number, bevel = 0.02): THREE.BufferGeometry => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8 });
  return g.translate(0, 0, -depth / 2 + bevel);
};

export interface Place { at?: V3; rot?: V3; scale?: number | V3 }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
export function placeMatrix({ at = [0, 0, 0], rot = [0, 0, 0], scale = 1 }: Place): THREE.Matrix4 {
  const s = typeof scale === 'number' ? ([scale, scale, scale] as V3) : scale;
  return new THREE.Matrix4().compose(new THREE.Vector3(...at), Q.setFromEuler(E.set(rot[0], rot[1], rot[2])).clone(), new THREE.Vector3(...s));
}

/** Give a geometry one colour and finish, and only the attributes the toy material needs. */
export function part(geo: THREE.BufferGeometry, color: string | THREE.Color, finish: Finish = FIN.vinyl, place?: Place): THREE.BufferGeometry {
  const g = clean(geo); if (place) { M.copy(placeMatrix(place)); g.applyMatrix4(M); if (M.determinant() < 0) flip(g); }
  const n = g.attributes.position.count, c = col(color), C = new Float32Array(n * 3), S = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b; S.set(finish, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('surf', new THREE.BufferAttribute(S, 3));
  return g;
}
export function clean(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.attributes.position.clone()); if (!geo.attributes.normal) geo.computeVertexNormals();
  g.setAttribute('normal', geo.attributes.normal.clone());
  const n = geo.attributes.position.count;
  if (geo.index) g.setIndex([...geo.index.array]); else g.setIndex(Array.from({ length: n }, (_, i) => i));
  return g;
}
const flip = (g: THREE.BufferGeometry): void => { const a = g.index!.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 2]; a[i + 2] = t; } };
export const join = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts, false)!;

/** Fade vertex colour by height so the bottom of a thing sits in its own shade. */
export function groundShade(g: THREE.BufferGeometry, amount = 0.35): THREE.BufferGeometry {
  g.computeBoundingBox(); const b = g.boundingBox!, p = g.attributes.position, c = g.attributes.color, h = Math.max(1e-3, b.max.y - b.min.y);
  for (let i = 0; i < p.count; i++) { const k = 1 - amount * (1 - Math.min(1, ((p.getY(i) - b.min.y) / h) * 1.8)) ** 2; c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
  return g;
}

/** The signature prop. Dough, dripping glaze and sprinkles. Lies flat, hole up. */
export function doughnut(r = 0.5, glaze: string = P.glaze, seed = 1, sprinkles = 26): THREE.BufferGeometry {
  const rng = new Rng(seed), t = r * 0.42, parts: THREE.BufferGeometry[] = [];
  parts.push(part(ring(r * 0.62, t, 28, 12).rotateX(Math.PI / 2), P.dough, FIN.matte, { scale: [1, 0.82, 1] }));
  const g = ring(r * 0.62, t * 1.07, 40, 14).rotateX(Math.PI / 2), p = g.attributes.position, a = rng.range(0, 6);
  for (let i = 0; i < p.count; i++) { // pull the lower half up into an uneven drip line
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), th = Math.atan2(z, x), edge = -t * (0.1 + 0.16 * Math.sin(th * 5 + a) + 0.1 * Math.sin(th * 9 + a * 2));
    if (y < edge) { const d = Math.hypot(x, z), c = r * 0.62, k = 0.8; p.setXYZ(i, (x / d) * (c + (d - c) * k), edge * 0.9, (z / d) * (c + (d - c) * k)); }
  }
  g.computeVertexNormals(); parts.push(part(g, glaze, FIN.gloss, { scale: [1, 0.86, 1], at: [0, t * 0.05, 0] }));
  const bits = [P.cream, P.mustard, P.teal, P.sky, P.tomato];
  for (let i = 0; i < sprinkles; i++) {
    const th = rng.range(0, Math.PI * 2), ph = rng.range(0.55, 2.6), rr = t * 1.08, d = r * 0.62 + Math.cos(ph) * rr;
    parts.push(part(pill(r * 0.03, r * 0.09, 5), rng.pick(bits), FIN.vinyl, { at: [Math.cos(th) * d, Math.sin(ph) * rr * 0.86 + t * 0.06, Math.sin(th) * d], rot: [Math.PI / 2 - (ph - Math.PI / 2) * Math.sin(th), rng.range(0, 6), (ph - Math.PI / 2) * Math.cos(th)] }));
  }
  return join(parts);
}
