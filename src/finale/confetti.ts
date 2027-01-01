import * as THREE from 'three';
import { FIN, ball, cyl, join, part } from '../kit/geo';
import { P } from '../kit/palette';
import { toyMaterial } from '../kit/materials';
import { Rng } from '../core/rng';

const COLORS = [P.glaze, P.mustard, P.teal, P.sky, P.tomato, P.cream, P.lemon, P.mint].map((c) => new THREE.Color(c));
/** Paper falls fast, then floats, tumbles, lands and stays. All of it is worked out on the graphics chip. */
const FALL = /* glsl */ `
  uniform float t; attribute vec4 aFrom, aGo, aHue;
  vec3 fly(float s, float seed, out float ground){
    float k = 1.5 + seed * 0.7, e = (1.0 - exp(-k * s)) / k, sink = 0.9 + seed * 0.8; vec3 p = aFrom.xyz + aGo.xyz * e; p.y -= sink * (s - e);
    float air = smoothstep(0.02, 0.5, p.y); p.x += sin(s * (2.2 + seed * 2.0) + seed * 40.0) * 0.22 * air * min(s, 1.0); p.z += cos(s * (1.8 + seed * 2.4) + seed * 70.0) * 0.18 * air * min(s, 1.0);
    ground = 1.0 - smoothstep(0.0, 0.06, p.y); p.y = max(p.y, 0.012 + seed * 0.012); return p; }`;

export class Paper {
  readonly group = new THREE.Group(); private readonly bits: Pool; private readonly curls: Pool; private readonly rng = new Rng(99); private t = 0; private readonly v = new THREE.Vector3();
  constructor(count = 3000, curls = 70) {
    const flake = new THREE.InstancedBufferGeometry(); flake.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.32, 0.5, 0, -0.32, 0.5, 0, 0.32, -0.5, 0, 0.32], 3)); flake.setIndex([0, 2, 1, 0, 3, 2]);
    this.bits = new Pool(flake, count, FLAKE); const strip = new THREE.InstancedBufferGeometry(), pos: number[] = [], ix: number[] = [], N = 30; for (let i = 0; i <= N; i++) pos.push(-1, i / N, 0, 1, i / N, 0); for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); strip.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); strip.setIndex(ix);
    this.curls = new Pool(strip, curls, CURL); this.group.add(this.bits.mesh, this.curls.mesh);
  }
  /** Throw a cloud of it. `dir` is the mean direction; `spread` 0 to 1. */
  throw(at: THREE.Vector3, n: number, dir: THREE.Vector3, o: { speed?: [number, number]; spread?: number; size?: [number, number]; jitter?: number; colors?: THREE.Color[] } = {}): void { const r = this.rng, [a, b] = o.speed ?? [5, 14], [s0, s1] = o.size ?? [0.055, 0.1], j = o.jitter ?? 0.3; for (let i = 0; i < n; i++) { this.aim(dir, o.spread ?? 0.5).multiplyScalar(r.range(a, b)); this.bits.add(at.x + r.range(-j, j), at.y + r.range(-j, j), at.z + r.range(-j, j), this.t, this.v, r.range(s0, s1), r.pick(o.colors ?? COLORS)); } }
  /** Streamers: the long curly ones. */
  curl(at: THREE.Vector3, n: number, dir: THREE.Vector3, speed: [number, number] = [9, 17], spread = 0.5): void { for (let i = 0; i < n; i++) { this.aim(dir, spread).multiplyScalar(this.rng.range(...speed)); this.curls.add(at.x, at.y, at.z, this.t, this.v, this.rng.range(0.022, 0.034), this.rng.pick(COLORS)); } }
  /** Gentle snow of it from above. */
  snow(n: number, w: number, z0: number, z1: number, y = 9): void { const r = this.rng; for (let i = 0; i < n; i++) this.bits.add(r.range(-w, w) + 0.6, y + r.range(-1, 2), r.range(z0, z1), this.t, this.v.set(r.range(-0.6, 0.6), 0, r.range(-0.6, 0.6)), r.range(0.055, 0.1), r.pick(COLORS)); }
  private aim(dir: THREE.Vector3, spread: number): THREE.Vector3 { const r = this.rng; return this.v.set(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).multiplyScalar(spread).add(dir).normalize(); }
  update(dt: number, glow: THREE.Color, light: number): void { this.t += dt; for (const p of [this.bits, this.curls]) p.update(this.t, glow, light); }
}
class Pool {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private next = 0; private dirty: [number, number] | null = null; private full = false; private readonly at: THREE.InstancedBufferAttribute[];
  constructor(g: THREE.InstancedBufferGeometry, private readonly max: number, vertexShader: string) {
    this.at = ['aFrom', 'aGo', 'aHue'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute(n, a); return a; }); this.at[0].array.fill(-50); g.instanceCount = 1;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: 0 }, glow: { value: new THREE.Color() }, light: { value: 1 } }, vertexShader: `${FALL}\n${vertexShader}`, fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }' })); this.mesh.frustumCulled = false;
  }
  add(x: number, y: number, z: number, t: number, v: THREE.Vector3, size: number, c: THREE.Color): void { const i = this.next; this.next = (i + 1) % this.max; this.at[0].setXYZW(i, x, y, z, t); this.at[1].setXYZW(i, v.x, v.y, v.z, ((i * 0.61803) % 1)); this.at[2].setXYZW(i, c.r, c.g, c.b, size); const g = this.mesh.geometry; g.instanceCount = Math.max(g.instanceCount as number, i + 1); if (!this.dirty) this.dirty = [i, i]; else if (i < this.dirty[0]) this.full = true; else this.dirty[1] = i; }
  update(t: number, glow: THREE.Color, light: number): void { const u = this.mesh.material.uniforms; u.t.value = t; (u.glow.value as THREE.Color).copy(glow); u.light.value = light; if (!this.dirty) return; for (const a of this.at) { a.clearUpdateRanges(); if (!this.full) a.addUpdateRange(this.dirty[0] * 4, (this.dirty[1] - this.dirty[0] + 1) * 4); a.needsUpdate = true; } this.dirty = null; this.full = false; }
}
const FLAKE = /* glsl */ `
  uniform vec3 glow; uniform float light; varying vec3 c;
  void main(){ float s = t - aFrom.w, seed = aGo.w, g; if (s < 0.0 || aFrom.w < -40.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec3 p = fly(s, seed, g); float a = s * (5.0 + seed * 7.0) * (1.0 - 0.6 * smoothstep(0.5, 3.0, s)) + seed * 30.0, b = seed * 50.0; vec3 x = vec3(cos(b), 0.0, sin(b)), z = vec3(-sin(b), 0.0, cos(b)), y = vec3(0.0, 1.0, 0.0);
    float ca = mix(cos(a), 1.0, g), sa = mix(sin(a), 0.0, g); vec3 zz = z * ca + y * sa, n = y * ca - z * sa; vec3 w = p + (x * position.x + zz * position.z) * aHue.w; vec4 m = viewMatrix * vec4(w, 1.0); n *= sign(dot(n, cameraPosition - w));
    c = aHue.rgb * (0.34 + 0.75 * max(0.0, dot(n, normalize(vec3(0.3, 0.8, 0.6))))) * light + aHue.rgb * glow * 1.4 + pow(max(0.0, dot(n, normalize(normalize(cameraPosition - w) + vec3(0.2, 0.8, 0.3)))), 24.0) * 0.5 * light * (1.0 - g); gl_Position = projectionMatrix * m; }`;
const CURL = /* glsl */ `
  uniform vec3 glow; uniform float light; varying vec3 c;
  void main(){ float s = t - aFrom.w, seed = aGo.w, g; if (s < 0.0 || aFrom.w < -40.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    float lag = position.y * 0.42 * (0.35 + 0.65 * smoothstep(0.0, 0.9, s)); vec3 p = fly(max(0.0, s - lag * min(1.0, s)), seed, g); float w = position.y * 26.0 + seed * 20.0 - s * 3.0, r = 0.05 + 0.13 * smoothstep(0.1, 1.2, s); p += vec3(cos(w), position.y * 1.1 * smoothstep(0.5, 2.0, s) * (1.0 - g), sin(w)) * vec3(r, 1.0, r);
    vec3 n = normalize(vec3(cos(w), 0.3, sin(w))); p.y += position.x * aHue.w * (1.0 - g * 0.9); p.xz += n.xz * position.x * aHue.w * g; c = aHue.rgb * (0.45 + 0.6 * max(0.0, dot(n, normalize(vec3(0.4, 0.5, 0.8))))) * light + aHue.rgb * glow * 1.4; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;

interface Loon { p: THREE.Vector3; v: THREE.Vector3; home: THREE.Vector3; size: number; seed: number; born: number }
/** Balloons squeeze out of the safe, find a spot and bob there. */
export class Balloons {
  readonly mesh: THREE.InstancedMesh; private readonly list: Loon[] = []; private readonly rng = new Rng(12); private t = 0; private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly s = new THREE.Vector3(); private readonly e = new THREE.Euler();
  constructor(private readonly max = 34) {
    const g = join([part(ball(0.5, 12), '#ffffff', FIN.gloss, { scale: [0.9, 1.12, 0.9] }), part(cyl(0.02, 0.09, 0.1, 7), '#ffffff', FIN.gloss, { at: [0, -0.59, 0] }), part(cyl(0.008, 0.008, 1.5, 4), P.cream, FIN.cloth, { at: [0, -1.36, 0] })]);
    this.mesh = new THREE.InstancedMesh(g, toyMaterial(), max); this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); this.mesh.frustumCulled = false; this.mesh.count = 1; this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(0, this.m);
  }
  release(at: THREE.Vector3, n: number): void { const r = this.rng; for (let i = 0; i < n && this.list.length < this.max; i++) { const k = this.list.length, side = k % 2 ? 1 : -1; this.list.push({ p: at.clone().add(new THREE.Vector3(r.range(-0.5, 0.5), r.range(-0.4, 0.6), 0.2)), v: new THREE.Vector3(r.range(-2, 2), r.range(0.5, 2.5), r.range(3, 7)), home: new THREE.Vector3(0.6 + side * r.range(3.6, 8.5), r.range(2.2, 5.2), r.range(-3.5, 2.6)), size: r.range(0.42, 0.68), seed: r.range(0, 9), born: this.t + i * 0.05 }); this.mesh.setColorAt(k, COLORS[k % 5]); this.mesh.instanceColor!.needsUpdate = true; } this.mesh.count = Math.max(1, this.list.length); }
  update(dt: number): void { this.t += dt; this.list.forEach((b, i) => { const age = this.t - b.born, pull = Math.min(1, Math.max(0, age - 0.5) * 0.5); if (age > 0) { b.v.multiplyScalar(Math.exp(-1.5 * dt)); b.v.x += (b.home.x - b.p.x) * 1.1 * pull * dt; b.v.y += ((b.home.y + Math.sin(this.t * 0.9 + b.seed) * 0.25 - b.p.y) * 1.1 * pull + 0.25) * dt; b.v.z += (b.home.z - b.p.z) * 1.1 * pull * dt; b.p.addScaledVector(b.v, dt); } const k = b.size * Math.min(1, Math.max(0, age) * 3); this.m.compose(b.p, this.q.setFromEuler(this.e.set(b.v.z * 0.07 + Math.sin(this.t + b.seed) * 0.06, 0, -b.v.x * 0.07 + Math.cos(this.t * 0.8 + b.seed) * 0.07)), this.s.setScalar(Math.max(k, 1e-4))); this.mesh.setMatrixAt(i, this.m); }); if (this.list.length) this.mesh.instanceMatrix.needsUpdate = true; }
}
