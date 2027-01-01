import * as THREE from 'three';
import { P } from '../kit/palette';
import { Rng } from '../core/rng';

/** Every spark is worked out on the graphics chip from where and when it started, so hundreds of taps cost the same as one. */
const MAX = 4608;
export type Shell = 'peony' | 'willow' | 'ring' | 'doughnut' | 'crackle' | 'palm' | 'star' | 'heart' | 'year' | 'spout';
export const SHELLS: Shell[] = ['peony', 'willow', 'ring', 'doughnut', 'crackle', 'palm', 'star', 'heart'];
export interface Going { kind: Shell; at: THREE.Vector3; color: THREE.Color; size: number; near: boolean }
interface Rocket { kind: Shell; from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; size: number; hue: number; near: boolean }

const HUES: Array<[string, string]> = [[P.glaze, P.lemon], [P.mustard, P.cream], [P.sky, P.mint], [P.tomato, P.mustard], [P.mint, P.sky], ['#b58cff', P.blush], [P.lemon, P.glaze], ['#5f8dff', P.cream]];
/** Dots for the big one. */
const DIGITS: Record<string, string[]> = { '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'], '0': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'], '7': ['#####', '....#', '...#.', '...#.', '..#..', '..#..', '..#..'] };

export class Fireworks {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private readonly from: THREE.InstancedBufferAttribute; private readonly go: THREE.InstancedBufferAttribute; private readonly hue: THREE.InstancedBufferAttribute; private readonly how: THREE.InstancedBufferAttribute;
  private next = 0; private t = 0; private first = 0; private fresh = 0; private readonly rockets: Rocket[] = []; private readonly rng = new Rng(2027); private readonly a = new THREE.Color(); private readonly b = new THREE.Color(); private readonly v = new THREE.Vector3();
  /** Called the moment one goes off. */ onBurst: (g: Going) => void = () => {};
  bursts = 0;

  constructor() {
    const g = new THREE.InstancedBufferGeometry(), pos: number[] = [], ix: number[] = [], S = 2; for (let i = 0; i <= S; i++) pos.push(-1, i / S, 0, 1, i / S, 0); for (let i = 0; i < S; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
    const at = (n: string, k: number): THREE.InstancedBufferAttribute => { const x = new THREE.InstancedBufferAttribute(new Float32Array(MAX * k), k); x.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, x); return x; };
    this.from = at('aFrom', 4); this.go = at('aGo', 4); this.hue = at('aHue', 4); this.how = at('aHow', 4); this.from.array.fill(-99); g.instanceCount = 1;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, aspect: { value: 2 }, px: { value: 0.0025 } }, vertexShader: VERT, fragmentShader: FRAG })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  /** speed in m/s; drag per second; `tail` seconds of streak; `twinkle` 0 to 1 flickers out. */
  private spark(p: THREE.Vector3, v: THREE.Vector3, c: THREE.Color, o: { life: number; drag: number; fall: number; tail: number; size: number; twinkle?: number; delay?: number }): void {
    const i = this.next; this.next = (i + 1) % MAX; this.from.setXYZW(i, p.x, p.y, p.z, this.t + (o.delay ?? 0)); this.go.setXYZW(i, v.x, v.y, v.z, o.life); this.hue.setXYZW(i, c.r, c.g, c.b, o.size); this.how.setXYZW(i, o.drag, o.fall, o.tail, o.twinkle ?? 0);
    const g = this.mesh.geometry; g.instanceCount = Math.max(g.instanceCount as number, i + 1); if (!this.fresh) this.first = i; this.fresh = Math.min(MAX, this.fresh + 1);
  }
  /** Send one up from the rooftops to a point in the sky. */
  launch(to: THREE.Vector3, o: { kind?: Shell; size?: number; dur?: number; near?: boolean } = {}): void {
    const r = this.rng, from = new THREE.Vector3(to.x + r.range(-2.5, 2.5), o.near ? 0.1 : 1, to.z + (o.near ? 0 : r.range(-2, 2))); this.rockets.push({ kind: o.kind ?? r.pick(SHELLS), from, to: to.clone(), t: 0, dur: o.dur ?? r.range(0.75, 1), size: o.size ?? 1, hue: r.int(0, HUES.length - 1), near: !!o.near });
  }
  get flying(): number { return this.rockets.length; }

  burst(kind: Shell, at: THREE.Vector3, size = 1, hue = this.rng.int(0, HUES.length - 1), near = false): void {
    const r = this.rng, A = this.a.set(HUES[hue][0]), B = this.b.set(HUES[hue][1]), v = this.v, s = size * 1.7, c = new THREE.Color(), dot = near ? 0.3 : 1.75; this.bursts++;
    const sphere = (sp: number): THREE.Vector3 => { const z = r.range(-1, 1), a = r.range(0, 6.2832), q = Math.sqrt(1 - z * z); return v.set(Math.cos(a) * q, z, Math.sin(a) * q).multiplyScalar(sp); };
    if (kind === 'peony') { for (let i = 0; i < 170; i++) this.spark(at, sphere(s * r.range(17, 21)), c.copy(A), { life: r.range(1.3, 1.9), drag: 2.5, fall: 2.2, tail: 0.13, size: 0.15 * dot }); for (let i = 0; i < 60; i++) this.spark(at, sphere(s * r.range(6, 9)), c.copy(B), { life: r.range(1, 1.5), drag: 2.3, fall: 2, tail: 0.1, size: 0.17 * dot, twinkle: 0.4 }); }
    else if (kind === 'willow') { c.set('#ffb14a'); for (let i = 0; i < 120; i++) { sphere(s * r.range(10, 14)); v.y = Math.abs(v.y) * 0.9 + 2 * s; this.spark(at, v, c, { life: r.range(2.6, 3.8), drag: 1.15, fall: 3.6 * s, tail: 0.85, size: 0.095 * dot, twinkle: 0.55 }); } }
    else if (kind === 'palm') { for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.2832 + r.range(-0.2, 0.2), sp = s * r.range(13, 16), e = r.range(0.4, 0.9); for (let i = 0; i < 12; i++) { v.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(sp * (1 - i * 0.035)); this.spark(at, v, c.copy(i < 4 ? B : A), { life: r.range(1.7, 2.3), drag: 1.4, fall: 5 * s, tail: 0.3, size: (0.2 - i * 0.01) * dot, twinkle: 0.2 }); } } }
    else if (kind === 'ring') { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(0.5, 1.2), r.range(-0.5, 0.5), r.range(-0.6, 0.6))); for (const [n, sp, k] of [[64, 19, A], [40, 11.5, B]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; this.spark(at, v.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(s * sp).applyQuaternion(q), c.copy(k), { life: r.range(1.5, 1.8), drag: 2.4, fall: 1.8, tail: 0.12, size: 0.19 * dot }); } for (let i = 0; i < 26; i++) this.spark(at, sphere(s * 5), c.copy(B), { life: 1.3, drag: 2.4, fall: 2, tail: 0.08, size: 0.15 * dot, twinkle: 0.7 }); }
    else if (kind === 'doughnut') { // facing us, glazed, with sprinkles, or it does not count
      const put = (rad: number, a: number, col2: string, sz: number, tw = 0): void => { this.spark(at, v.set(Math.cos(a) * rad, Math.sin(a) * rad, r.range(-0.4, 0.4)).multiplyScalar(s), c.set(col2), { life: r.range(2.1, 2.5), drag: 2.7, fall: 1.1, tail: 0.05, size: sz * dot, twinkle: tw }); };
      for (let i = 0; i < 54; i++) { const a = (i / 54) * 6.2832; put(22, a, '#e08a3a', 0.2); if (i % 2) put(7.2, a, '#e08a3a', 0.17); } for (let k = 0; k < 3; k++) for (let i = 0; i < 46; i++) { const a = ((i + k / 3) / 46) * 6.2832; put(10.5 + k * 3.9 + Math.sin(a * 6) * (k === 2 ? 0.9 : 0), a, P.glaze, 0.2); } for (let i = 0; i < 22; i++) put(r.range(10.5, 18.5), i * 2.4, [P.cream, P.lemon, P.mint, P.sky][i % 4], 0.33, 0.3); }
    else if (kind === 'crackle') { for (let i = 0; i < 90; i++) this.spark(at, sphere(s * r.range(13, 17)), c.copy(A).multiplyScalar(0.8), { life: r.range(0.9, 1.1), drag: 2.3, fall: 2, tail: 0.14, size: 0.13 * dot }); for (let i = 0; i < 130; i++) { const p = sphere(s * r.range(3, 6.6)).add(at).clone(); this.spark(p, sphere(s * 2.5), c.set(i % 3 ? '#fff2cf' : HUES[hue][1]), { life: r.range(0.25, 0.5), drag: 3, fall: 1, tail: 0.05, size: 0.22 * dot, twinkle: 1, delay: r.range(0.85, 1.7) }); } }
    else if (kind === 'star' || kind === 'heart') { const n = 90; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; let x: number, y: number; if (kind === 'star') { const k = ((i / n) * 10) % 2, f = k < 1 ? k : 2 - k, q = 0.42 + (1 - f) * 0.58; x = Math.sin(a) * q; y = Math.cos(a) * q; } else { x = 0.85 * Math.sin(a) ** 3; y = 0.05 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + 0.1; } this.spark(at, v.set(x, y, r.range(-0.03, 0.03)).multiplyScalar(s * 20), c.copy(kind === 'heart' ? A.set(P.glaze) : A), { life: r.range(1.9, 2.3), drag: 2.5, fall: 1.2, tail: 0.06, size: 0.21 * dot }); if (i % 3 === 0) this.spark(at, v.set(x, y, 0).multiplyScalar(s * 10), c.copy(B), { life: 1.8, drag: 2.5, fall: 1.2, tail: 0.06, size: 0.16 * dot, twinkle: 0.6 }); } }
    else if (kind === 'year') { const px: Array<[number, number, number]> = []; [...'2027'].forEach((d, k) => DIGITS[d].forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') px.push([x + k * 6.4 - 11.6, 3 - y, k]); }))); for (const [x, y, k] of px) for (let i = 0; i < 4; i++) { const ox = (i % 2) * 0.5, oy = (i >> 1) * 0.5; this.spark(at, v.set((x + ox) * 2.55, (y + oy) * 2.75, 0).multiplyScalar(s), c.set([P.glaze, P.lemon, P.mint, P.mustard][k]), { life: r.range(4.6, 5.2), drag: 2.6, fall: 0.16, tail: 0.02, size: 0.44, twinkle: 0.2 }); } for (let i = 0; i < 90; i++) this.spark(at, sphere(s * r.range(18, 24)), c.set('#ffcf7a'), { life: r.range(1.4, 2.4), drag: 1.9, fall: 2.6, tail: 0.24, size: 0.12, twinkle: 0.6 }); }
    else { for (let i = 0; i < 26; i++) this.spark(at, v.set(r.range(-1.3, 1.3), r.range(7, 11), r.range(-1.3, 1.3)).multiplyScalar(s), c.copy(i % 3 ? A : B), { life: r.range(0.6, 1), drag: 0.9, fall: 11 * s, tail: 0.1, size: 0.07, twinkle: 0.4 }); }
    if (kind !== 'spout') this.onBurst({ kind, at, color: kind === 'willow' ? new THREE.Color('#ffb14a') : kind === 'doughnut' || kind === 'heart' ? new THREE.Color(P.glaze) : new THREE.Color(HUES[hue][0]), size, near });
  }
  /** A tiny glint right where the finger landed. */
  glint(at: THREE.Vector3, size = 1): void { for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; this.spark(at, this.v.set(Math.cos(a), Math.sin(a), 0).multiplyScalar(size * 16), this.a.set(P.cream), { life: 0.3, drag: 6, fall: 0, tail: 0.05, size: 0.3 * size }); } }

  update(dt: number, aspect: number): void {
    this.t += dt;
    for (let i = this.rockets.length - 1; i >= 0; i--) { const k = this.rockets[i], was = k.t; k.t += dt; const ease = (x: number): number => 1 - (1 - Math.min(1, x)) ** 2, e0 = ease(was / k.dur), e1 = ease(k.t / k.dur); if (k.t >= k.dur) { this.rockets.splice(i, 1); this.burst(k.kind, k.to, k.size, k.hue, k.near); continue; }
      const d = this.v.subVectors(k.to, k.from), p = new THREE.Vector3().copy(k.from).addScaledVector(d, e0), step = d.clone().multiplyScalar((e1 - e0) / dt), s = k.near ? 0.3 : 1; p.x += Math.sin(k.t * 21) * 0.12 * s; this.spark(p, step.clone().multiplyScalar(0.96), this.a.set('#ffe7b8'), { life: 0.07, drag: 0, fall: 0, tail: 0.05, size: 0.22 * s }); this.spark(p, step.multiplyScalar(0.12).add(new THREE.Vector3(this.rng.range(-1, 1) * s, this.rng.range(-1, 1) * s, 0)), this.a.set('#ff9d3c'), { life: this.rng.range(0.3, 0.6), drag: 1, fall: 5 * s, tail: 0.05, size: 0.09 * s, twinkle: 0.8 }); }
    if (this.fresh) { for (const a of [this.from, this.go, this.hue, this.how]) sent(a, this.first, this.fresh, MAX); this.fresh = 0; }
    const u = this.mesh.material.uniforms; u.t.value = this.t; u.aspect.value = aspect;
  }
}

/** Queue only the changed slots for upload. Several steps can pass between pictures, so earlier ranges must survive until one is drawn. */
export function sent(a: THREE.InstancedBufferAttribute, first: number, n: number, max: number): void { const k = a.itemSize, head = Math.min(n, max - first); a.addUpdateRange(first * k, head * k); if (n > head) a.addUpdateRange(0, (n - head) * k); a.needsUpdate = true; }
const VERT = /* glsl */ `
  attribute vec4 aFrom, aGo, aHue, aHow; uniform float t, aspect, px; varying vec3 c; varying vec2 q;
  vec3 at(float s){ float k = aHow.x; vec3 p = aFrom.xyz + aGo.xyz * (k > 0.001 ? (1.0 - exp(-k * s)) / k : s); p.y -= k > 0.001 ? aHow.y * (s - (1.0 - exp(-k * s)) / k) / k * 1.6 : 0.5 * aHow.y * s * s; return p; }
  void main(){
    float age = t - aFrom.w, life = aGo.w; q = vec2(position.x, position.y); if (age < 0.0 || age >= life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); c = vec3(0.0); return; }
    float x = age / life, tail = aHow.z * min(1.0, age * 6.0), s = max(0.0, age - tail * (1.0 - position.y));
    vec4 h = projectionMatrix * viewMatrix * vec4(at(s), 1.0), a = projectionMatrix * viewMatrix * vec4(at(max(0.0, age - tail)), 1.0), b = projectionMatrix * viewMatrix * vec4(at(age), 1.0);
    vec2 d = (b.xy / b.w - a.xy / a.w) * vec2(aspect, 1.0); float l = length(d); d = l > 1e-4 ? d / l : vec2(0.0, 1.0);
    float r = max(aHue.w * projectionMatrix[1][1] / h.w, px * 1.1), taper = mix(0.3, 1.0, position.y) * (1.0 - 0.35 * x); float cap = (position.y > 0.99 ? 1.0 : position.y < 0.01 ? -0.6 : 0.0) * r;
    h.xy += (vec2(-d.y, d.x) * position.x * r * taper + d * cap) * vec2(1.0 / aspect, 1.0) * h.w; gl_Position = h;
    float n = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453), fl = mix(1.0, step(0.45, fract(n * 7.0 + t * (9.0 + n * 9.0))) * 1.5, aHow.w * smoothstep(0.35, 0.7, x));
    c = mix(vec3(1.0, 0.95, 0.85), aHue.rgb, smoothstep(0.0, 0.16, age)) * mix(5.5, 2.6, smoothstep(0.0, 0.35, x)) * pow(1.0 - x, 0.75) * fl;
  }`;
const FRAG = /* glsl */ `varying vec3 c; varying vec2 q; void main(){ float e = 1.0 - q.x * q.x; gl_FragColor = vec4(c * e * e * (0.12 + 0.88 * q.y * q.y), 1.0); }`;
