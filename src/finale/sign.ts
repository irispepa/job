import * as THREE from 'three';
import { FIN, cyl, join, part, rbox } from '../kit/geo';
import { P } from '../kit/palette';
import { toyMaterial } from '../kit/materials';
import { Spring } from '../core/math';

type Pt = [number, number];
const arc = (cx: number, cy: number, rx: number, ry: number, a: number, b: number, n = 7): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const t = ((a + ((b - a) * i) / n) * Math.PI) / 180; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry] as Pt; });
/** Letters as strokes on a grid 1 wide and 1.5 high, so bulbs can follow them. */
const GLYPH: Record<string, Pt[][]> = {
  H: [[[0, 0], [0, 1.5]], [[1, 0], [1, 1.5]], [[0, 0.75], [1, 0.75]]], A: [[[0, 0], [0.5, 1.5], [1, 0]], [[0.22, 0.5], [0.78, 0.5]]],
  P: [[[0, 0], [0, 1.5], [0.55, 1.5], ...arc(0.55, 1.1, 0.45, 0.4, 90, -90), [0, 0.7]]], Y: [[[0, 1.5], [0.5, 0.75], [1, 1.5]], [[0.5, 0.75], [0.5, 0]]],
  N: [[[0, 0], [0, 1.5], [1, 0], [1, 1.5]]], E: [[[1, 1.5], [0, 1.5], [0, 0], [1, 0]], [[0, 0.75], [0.8, 0.75]]],
  W: [[[0, 1.5], [0.27, 0], [0.62, 1.1], [0.97, 0], [1.24, 1.5]]], R: [[[0, 0], [0, 1.5], [0.55, 1.5], ...arc(0.55, 1.1, 0.45, 0.4, 90, -90), [0, 0.7]], [[0.5, 0.7], [1, 0]]],
};
const TINT = [P.glaze, P.mustard, '#2fb8ae', P.tomato, '#4f7bea'];
interface Letter { g: THREE.Group; spring: Spring; seed: number }

/** HAPPY NEW YEAR, three metres of it, with a bulb every hand's width. */
export class Sign {
  readonly group = new THREE.Group(); readonly bulbs: THREE.InstancedMesh; private readonly letters: Letter[] = []; private readonly spots: Array<{ l: number; p: THREE.Vector3; d: number }> = []; private t = 0; private lit = -1; private readonly m = new THREE.Matrix4(); private readonly c = new THREE.Color();
  constructor() {
    const words = ['HAPPY', 'NEW', 'YEAR'], S = 1.5, step = 1.5 * S, gapW = 1.15 * S, toy = toyMaterial(), text = words.join(' '); let x = 0; const at: number[] = []; for (const ch of text) { at.push(x); x += ch === ' ' ? gapW : ch === 'W' ? step * 1.16 : step; } const mid = (x - (step - S)) / 2; let n = 0, dist = 0;
    [...text].forEach((ch, i) => {
      if (ch === ' ') return; const parts: THREE.BufferGeometry[] = [], w = ch === 'W' ? 1.24 : 1, L = this.letters.length;
      const bar = (a: Pt, b: Pt, wide: number, deep: number, z: number, color: string, fin: [number, number, number]): void => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); parts.push(part(rbox(len + wide, wide, deep, Math.min(wide, deep) * 0.4, 1), color, fin, { at: [(a[0] + b[0]) / 2 - w / 2, (a[1] + b[1]) / 2, z], rot: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])] })); };
      for (const line of GLYPH[ch]) for (let k = 0; k < line.length - 1; k++) { bar(line[k], line[k + 1], 0.37, 0.26, -0.06, P.cream, [0.4, 0, 0.12]); bar(line[k], line[k + 1], 0.25, 0.12, 0.08, TINT[n % 5], [0.3, 0, 0.3]); }
      for (const line of GLYPH[ch]) { let left = 0; for (let k = 0; k < line.length - 1; k++) { const [a, b] = [line[k], line[k + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let q = left; q <= len + 1e-3; q += 0.25) { const f = q / len; this.spots.push({ l: L, p: new THREE.Vector3(a[0] + (b[0] - a[0]) * f - w / 2, a[1] + (b[1] - a[1]) * f, 0.17), d: dist++ }); left = q + 0.25 - len; } } }
      const g = new THREE.Group(), mesh = new THREE.Mesh(join(parts), toy), cx = at[i] + (w * S) / 2 - mid, k = cx / mid; g.add(mesh); g.scale.setScalar(S); g.position.set(cx, 1.25 * (1 - k * k), -2.0 * (k * k) * -1); g.rotation.z = -k * 0.17; g.rotation.y = -k * 0.2; const pole = new THREE.Mesh(part(cyl(0.035, 0.035, 5, 6).translate(0, -2.5, -0.1), P.plum, FIN.steel), toy); g.add(pole); this.group.add(g); this.letters.push({ g, spring: new Spring(-9, -9, 130, 11), seed: n * 1.3 }); g.userData.y = g.position.y; g.userData.z = g.rotation.z; g.visible = false; n++;
    });
    this.bulbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.062, 0), new THREE.MeshBasicMaterial(), this.spots.length); this.bulbs.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.spots.length * 3), 3); this.bulbs.frustumCulled = false; this.group.add(this.bulbs); this.place();
  }
  get count(): number { return this.letters.length; }
  /** Pop one letter up from behind the wall. */
  raise(i: number): void { const l = this.letters[i]; if (!l) return; l.g.visible = true; l.spring.target = 0; l.spring.v = 9; }
  light(): void { this.lit = 0; }
  get on(): boolean { return this.lit >= 0; }
  /** Everything jumps a little on the beat. */
  thump(v = 1.6): void { for (const l of this.letters) if (l.spring.target === 0) l.spring.kick(v); }
  private place(): void { this.spots.forEach((s, i) => { const l = this.letters[s.l]; if (!l.g.visible) this.m.makeScale(0, 0, 0); else { l.g.updateMatrix(); this.m.makeTranslation(s.p.x, s.p.y, s.p.z).premultiply(l.g.matrix); } this.bulbs.setMatrixAt(i, this.m); }); this.bulbs.instanceMatrix.needsUpdate = true; }
  update(dt: number, beat: number): void {
    this.t += dt; if (this.lit >= 0) this.lit += dt; let moved = false; for (const l of this.letters) { if (!l.g.visible) continue; const a = l.spring.x; l.spring.step(dt); if (Math.abs(a - l.spring.x) > 1e-5 || Math.abs(l.spring.v) > 1e-3) moved = true; l.g.position.y = (l.g.userData.y as number) + l.spring.x; l.g.rotation.z = (l.g.userData.z as number) + Math.sin(l.seed * 9) * l.spring.v * 0.006; } if (moved) this.place();
    const arr = this.bulbs.instanceColor!, bar = Math.floor(beat / 8) % 4, k = Math.floor(beat * 2); for (let i = 0; i < this.spots.length; i++) { const s = this.spots[i]; let p = 0.12; if (this.lit >= 0 && this.lit * 16 > s.l + 1) { const on = bar === 0 ? 1 : bar === 1 ? ((s.d + k) % 3 === 0 ? 1.25 : 0.4) : bar === 2 ? ((s.l + k) % 2 ? 1.25 : 0.4) : 0.55 + 0.75 * Math.max(0, Math.sin(s.p.y * 3 + s.l * 0.5 - this.t * 7)); p = on * 2.6; } this.c.setRGB(1, 0.78, 0.42).multiplyScalar(p); arr.setXYZ(i, this.c.r, this.c.g, this.c.b); } arr.needsUpdate = true;
  }
}
