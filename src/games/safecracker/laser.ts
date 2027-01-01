import * as THREE from 'three';
import { P } from '../../kit/palette';
import { clamp } from '../../core/math';
import { toyMaterialOwn, worldMaterial, type WorldMat } from '../../kit/materials';
import type { Trace } from './sim';
import { BEAM_Z, cx, cy } from './space';

const MAX = 64, FAR = 1e6;
/** Cells per second. Quick enough to feel instant, slow enough to see it run. */
export const LIGHT_SPEED = 34;
interface Ray { key: string; ax: number; ay: number; bx: number; by: number; len: number; from: number; power: number; born: number; dies: number; ghost: number; bad: number }

const VERT = /* glsl */ `
  attribute vec3 aA; attribute vec3 aB; attribute vec4 aInfo; attribute vec2 aKind; uniform float uWide;
  varying vec2 vP; varying float vLen; varying vec4 vInfo; varying vec2 vKind;
  void main(){
    vec3 a = (modelMatrix * vec4(aA, 1.0)).xyz, b = (modelMatrix * vec4(aB, 1.0)).xyz; vec3 d = b - a; float len = max(length(d), 1e-4); d /= len; float sc = length(modelMatrix[0].xyz);
    float w = uWide * sc; vec3 mid = mix(a, b, 0.5), side = normalize(cross(d, cameraPosition - mid));
    float s = mix(-w, len + w, position.x); vec3 p = a + d * s + side * position.y * w;
    vP = vec2(s / sc, position.y * uWide); vLen = len / sc; vInfo = aInfo; vKind = aKind;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const FRAG = /* glsl */ `
  uniform float uTime, uWide, uBoost; uniform vec3 uGlow, uBad; varying vec2 vP; varying float vLen; varying vec4 vInfo; varying vec2 vKind;
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main(){
    float from = vInfo.x, power = vInfo.y, head = (uTime - vInfo.z) * ${LIGHT_SPEED.toFixed(1)}, ghost = vKind.x; if (head < 0.0) discard;
    float tip = min(head, vLen), s = vP.x, over = max(max(-s, s - tip), 0.0), r = length(vec2(over, vP.y)), fade = clamp((vInfo.w - uTime) * 9.0, 0.0, 1.0);
    float travel = s + from - uTime * 5.5, pulse = exp(-pow((fract(travel / 2.6) - 0.5) * 7.0, 2.0)), flick = 0.94 + 0.06 * sin(uTime * 71.0 + from * 3.0);
    float core = smoothstep(0.046 + 0.026 * pulse + 0.05 * uBoost, 0.012, r), inner = exp(-r * r * 120.0), outer = max(exp(-r * 8.0) - exp(-uWide * 8.0), 0.0);
    // motes of dust that only show where the light is
    vec2 cell = floor(vec2(s * 9.0 + from * 9.0 - uTime * 0.35, vP.y * 9.0)), f = fract(vec2(s * 9.0 + from * 9.0 - uTime * 0.35, vP.y * 9.0)) - 0.5; float h = hash(cell);
    float mote = step(0.86, h) * smoothstep(0.2, 0.0, length(f + (vec2(hash(cell + 7.0), hash(cell + 3.0)) - 0.5) * 0.6)) * (0.5 + 0.5 * sin(uTime * (2.0 + h * 5.0) + h * 40.0)) * exp(-r * 5.0) * step(s, tip) * step(0.0, s);
    vec3 tint = mix(uGlow, uBad, vKind.y);
    vec3 c = vec3(1.0) * core * (2.2 + 1.6 * pulse + 3.0 * uBoost) + tint * (inner * (2.1 + 1.5 * pulse + 2.0 * uBoost) + outer * (0.44 + 0.5 * uBoost)) + tint * mote * 3.4;
    c += tint * exp(-pow(length(vec2(s - tip, vP.y)), 2.0) * 60.0) * step(head, vLen) * 6.0;
    float dash = mix(1.0, smoothstep(0.35, 0.5, abs(fract(s * 3.0 - uTime * 2.2) - 0.5) + 0.22) * 0.5, ghost);
    gl_FragColor = vec4(c * power * flick * fade * dash, 1.0);
  }`;
const GLINT_V = /* glsl */ `
  attribute vec3 aA; attribute vec4 aInfo; varying vec2 vP; varying vec4 vInfo;
  void main(){ float sc = length(modelMatrix[0].xyz); vec4 c = viewMatrix * modelMatrix * vec4(aA, 1.0); c.xyz += normalize(-c.xyz) * 0.55 * sc; c.xy += position.xy * aInfo.x * sc; vP = position.xy; vInfo = aInfo; gl_Position = projectionMatrix * c; }`;
const GLINT_F = /* glsl */ `
  uniform float uTime, uBoost; uniform vec3 uGlow, uBad; varying vec2 vP; varying vec4 vInfo;
  void main(){ float t = uTime - vInfo.y; if (t < 0.0) discard; float a = 0.35 * sin(uTime * 1.7 + vInfo.z), c = cos(a), s = sin(a); vec2 p = mat2(c, -s, s, c) * vP; float r = length(p);
    float star = exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 3.4) + exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 3.4); float k = (0.72 + 0.28 * sin(uTime * 9.0 + vInfo.z * 5.0)) * (1.0 + 2.2 * exp(-t * 9.0)) + uBoost;
    float edge = smoothstep(1.0, 0.55, r); gl_FragColor = vec4((vec3(1.0) * (star * 1.3 + exp(-r * r * 60.0) * 2.0) + mix(uGlow, uBad, vInfo.w) * exp(-r * 4.5) * 0.9) * k * edge, 1.0); }`;

const MW = 72, MH = 56, SPAN_X = 9, SPAN_Y = 7;
/** Shared by everything standing near the beam, so brass and velvet pick up its colour. */
const spill = { tex: { value: null as THREE.DataTexture | null }, inv: { value: new THREE.Matrix4() }, tint: { value: new THREE.Color(P.teal) }, power: { value: 1 } };
function lightUp(m: THREE.MeshStandardMaterial, key: string): THREE.MeshStandardMaterial {
  const was = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    was.call(m, sh, r); Object.assign(sh.uniforms, { uSpill: spill.tex, uSpillInv: spill.inv, uSpillTint: spill.tint, uSpillPower: spill.power });
    sh.vertexShader = `uniform mat4 uSpillInv; varying vec3 vSpill;\n${sh.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 spillAt = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nspillAt = instanceMatrix * spillAt;\n#endif\nvSpill = (uSpillInv * modelMatrix * spillAt).xyz;');
    sh.fragmentShader = `uniform sampler2D uSpill; uniform vec3 uSpillTint; uniform float uSpillPower; varying vec3 vSpill;\n${sh.fragmentShader}`.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float sp = texture2D(uSpill, vSpill.xy / vec2(${SPAN_X.toFixed(1)}, ${SPAN_Y.toFixed(1)}) + 0.5).r; sp *= sp * smoothstep(-0.3, 0.0, vSpill.z) * smoothstep(1.3, 0.5, vSpill.z); totalEmissiveRadiance += uSpillTint * sp * uSpillPower * (diffuseColor.rgb * 1.5 + 0.1); }`);
  };
  m.customProgramCacheKey = () => key; m.userData = {}; return m;
}
/** The toy finish, plus light from the beam. */
export const litToy = (): THREE.MeshStandardMaterial => lightUp(toyMaterialOwn(), 'toy-spill');
/** A baked world surface, plus light from the beam. */
export function litWorld(name: WorldMat): THREE.MeshStandardMaterial { const b = worldMaterial(name), m = b.clone(); m.onBeforeCompile = b.onBeforeCompile; return lightUp(m, 'baked-spill'); }

/** Draws a trace: glowing ribbons, a star at every bounce, and the light they throw on the metal around them. */
export class Laser {
  readonly group = new THREE.Group(); time = 10; boost = 0; private rays: Ray[] = []; private dying: Ray[] = []; private extra: Ray[] = [];
  private readonly geo = new THREE.InstancedBufferGeometry(); private readonly mat: THREE.ShaderMaterial; private readonly star = new THREE.InstancedBufferGeometry(); private readonly starMat: THREE.ShaderMaterial;
  private readonly A = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); private readonly Bb = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); private readonly I = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); private readonly Kd = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2);
  private readonly gA = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); private readonly gI = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private readonly pixels = new Uint8Array(MW * MH); private readonly map: THREE.DataTexture; private settle = 0; on = false;
  /** When the light reaches each lock and sensor, on this laser's clock. */
  arrivals = new Map<number, number>();

  constructor() {
    const quad = new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), idx = [0, 1, 2, 0, 2, 3], tint = { uGlow: { value: new THREE.Color(P.teal).multiplyScalar(1.5) }, uBad: { value: new THREE.Color(P.tomato).multiplyScalar(1.4) }, uTime: { value: 0 }, uBoost: { value: 0 }, uWide: { value: 0.5 } };
    const both = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: tint };
    this.geo.setAttribute('position', new THREE.BufferAttribute(quad, 3)); this.geo.setIndex(idx); for (const [n, a] of [['aA', this.A], ['aB', this.Bb], ['aInfo', this.I], ['aKind', this.Kd]] as const) { a.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(n, a); }
    this.mat = new THREE.ShaderMaterial({ ...both, vertexShader: VERT, fragmentShader: FRAG }); this.mat.uniforms = tint;
    this.star.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); this.star.setIndex(idx); this.star.setAttribute('aA', this.gA); this.star.setAttribute('aInfo', this.gI);
    this.starMat = new THREE.ShaderMaterial({ ...both, vertexShader: GLINT_V, fragmentShader: GLINT_F }); this.starMat.uniforms = tint;
    const m = new THREE.Mesh(this.geo, this.mat), g = new THREE.Mesh(this.star, this.starMat); for (const o of [m, g]) { o.frustumCulled = false; o.renderOrder = 5; this.group.add(o); }
    this.map = new THREE.DataTexture(this.pixels, MW, MH, THREE.RedFormat); this.map.magFilter = this.map.minFilter = THREE.LinearFilter; this.map.needsUpdate = true; spill.tex.value = this.map; spill.power.value = 1;
  }
  clear(): void { this.rays = []; this.dying = []; this.extra = []; this.arrivals.clear(); this.on = false; this.settle = 0.3; }

  /** Show a trace. Runs already drawn carry on; new ones grow from wherever the light has got to. `real` marks what is committed, so a preview can be dashed. */
  show(t: Trace, real: Trace = t, delay?: { x: number; y: number; by: number }): void {
    const old = new Map(this.rays.map((r) => [r.key, r])), committed = new Set(real.segs.map((s) => `${s.x0},${s.y0},${s.dir}`)), reach = new Map<string, number>(), now = this.time; this.on = true; this.arrivals.clear(); const next: Ray[] = [];
    for (const s of t.segs) {
      const key = `${s.x0},${s.y0},${s.dir}`, ax = cx(s.x0), ay = cy(s.y0), bx = cx(s.x1), by = cy(s.y1), len = Math.abs(bx - ax) + Math.abs(by - ay), was = old.get(key); let start = reach.get(`${s.x0},${s.y0}`) ?? now; if (delay && delay.x === s.x0 && delay.y === s.y0) start = Math.max(start, now + delay.by);
      let born = start; if (was && was.born <= now && start <= now + 1e-6 && !(delay && delay.x === s.x0 && delay.y === s.y0)) born = Math.abs(was.len - len) < 0.01 || was.len > len ? was.born : Math.max(was.born, now - was.len / LIGHT_SPEED);
      const ray: Ray = { key, ax, ay, bx, by, len, from: s.from, power: s.power, born, dies: FAR, ghost: committed.has(key) ? 0 : 1, bad: s.end === 'sensor' ? 1 : 0 }; next.push(ray); old.delete(key);
      const at = Math.max(born + len / LIGHT_SPEED, 0), k = `${s.x1},${s.y1}`; if (s.end === 'piece') reach.set(k, Math.min(reach.get(k) ?? FAR, at));
      if (s.end === 'lock' || s.end === 'sensor') { const cell = Math.round(s.y1) * 7 + Math.round(s.x1); this.arrivals.set(cell, Math.min(this.arrivals.get(cell) ?? FAR, at)); }
    }
    for (const r of old.values()) { r.dies = now + 0.11; this.dying.push(r); } this.rays = next; this.settle = 0.8;
  }
  /** A loose ray at any angle, for the moment a mirror is turning. Cleared every step. */
  sweep(x: number, y: number, angle: number, len: number, power = 1): void { this.extra.push({ key: '', ax: x, ay: y, bx: x + Math.cos(angle) * len, by: y + Math.sin(angle) * len, len, from: 0, power, born: 0, dies: FAR, ghost: 0, bad: 0 }); this.settle = Math.max(this.settle, 0.1); }

  update(dt: number): void {
    this.time += dt; this.dying = this.dying.filter((r) => r.dies > this.time); const all = [...this.rays, ...this.dying, ...this.extra].slice(0, MAX); let g = 0;
    const star = (x: number, y: number, size: number, born: number, bad: number) => { if (g >= MAX) return; this.gA.setXYZ(g, x, y, BEAM_Z); this.gI.setXYZW(g, size, born, x * 3.1 + y * 7.7, bad); g++; };
    all.forEach((r, i) => { this.A.setXYZ(i, r.ax, r.ay, BEAM_Z); this.Bb.setXYZ(i, r.bx, r.by, BEAM_Z); this.I.setXYZW(i, r.from, r.power, r.born, r.dies); this.Kd.setXY(i, r.ghost, r.bad); });
    if (this.on) for (const r of this.rays) star(r.bx, r.by, (r.bad ? 0.75 : 0.55) * (0.7 + 0.3 * r.power) * (r.ghost ? 0.7 : 1) * (1 + this.boost * 0.9), r.born + r.len / LIGHT_SPEED, r.bad);
    for (const r of this.extra) star(r.bx, r.by, 0.4, 0, 0);
    for (const a of [this.A, this.Bb, this.I, this.Kd, this.gA, this.gI]) a.needsUpdate = true; this.geo.instanceCount = all.length; this.star.instanceCount = g;
    const u = this.mat.uniforms; u.uTime.value = this.time; u.uBoost.value = this.boost; spill.power.value = 1 + this.boost * 1.2 + 0.06 * Math.sin(this.time * 7);
    if (this.settle > 0) { this.settle -= dt; this.paint(all); } this.extra = [];
  }
  /** Soft light map of the board. Small, and only redrawn while something changes. */
  private paint(all: Ray[]): void {
    const list = all.filter((r) => r.born < this.time && r.dies === FAR).map((r) => { const k = clamp(((this.time - r.born) * LIGHT_SPEED) / Math.max(r.len, 1e-3)); return { ax: r.ax, ay: r.ay, dx: (r.bx - r.ax) * k, dy: (r.by - r.ay) * k, l2: Math.max(1e-6, (r.len * k) ** 2), w: r.power * (r.ghost ? 0.35 : 1) }; });
    for (let j = 0, i = 0; j < MH; j++) for (let k = 0; k < MW; k++, i++) {
      const x = ((k + 0.5) / MW - 0.5) * SPAN_X, y = ((j + 0.5) / MH - 0.5) * SPAN_Y; let v = 0;
      for (const r of list) { const ex = x - r.ax, ey = y - r.ay, t = clamp((ex * r.dx + ey * r.dy) / r.l2), qx = ex - r.dx * t, qy = ey - r.dy * t, l = r.w / (1 + (qx * qx + qy * qy) * 11); if (l > v) v = l + v * 0.15; else v += l * 0.15; }
      this.pixels[i] = Math.min(255, v * 235);
    }
    this.map.needsUpdate = true;
  }
  /** Where the door is, so the light map swings with it. */
  follow(door: THREE.Object3D): void { door.updateWorldMatrix(true, false); spill.inv.value.copy(door.matrixWorld).invert(); }
  dispose(): void { this.map.dispose(); this.geo.dispose(); this.star.dispose(); this.mat.dispose(); this.starMat.dispose(); spill.tex.value = null; }
}
