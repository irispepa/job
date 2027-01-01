import * as THREE from 'three';
import { Rng } from '../../core/rng';
import { clamp, lerp, smooth } from '../../core/math';
import { P, col } from '../../kit/palette';
import type { Mood } from './maps';
import type { Van } from './sim';

interface Puff { p: THREE.Vector3; v: THREE.Vector3; yaw: number; roll: number; spin: number; size: number; t: number; life: number; tone: number; hot: number; long: number }
const MAX = 110;
/** Lit side, shaded side, and the haze it thins into. */
const TONES: Record<Mood, [string, string, string]> = { sunset: ['#f3e2d6', '#bfaacb', '#c99aa8'], night: ['#a49ee0', '#6d66b8', '#4a459c'] };

/** One lumpy pebble of vinyl smoke. Shared normals keep it smooth. */
function lump(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.5, 12, 8), p = g.attributes.position, v = new THREE.Vector3(), n = new THREE.Vector3(), knobs = [[1, 0.3, 0.2], [-0.7, 0.5, 0.7], [0.1, 0.9, -0.6], [-0.4, -0.2, -1], [0.5, -0.5, 0.9], [-1, 0.1, -0.2], [0.8, 0.7, -0.5], [0.2, 0.6, 0.9]].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());
  for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(p, i).normalize(); let r = 0.33; for (const k of knobs) r = Math.max(r, 0.33 + 0.2 * Math.sqrt(clamp((n.dot(k) - 0.62) / 0.38))); v.copy(n).multiplyScalar(r); p.setXYZ(i, v.x, v.y, v.z); } g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}

/**
 * Tyre smoke. Puffs are laid by distance, not by time, so they always overlap however fast the van goes; they start small and dense at the rubber,
 * ride along behind the van for a moment, stretch, swell, lift and shrink away. Lighting leans towards the sky so neighbours shade as one bank.
 */
export class Smoke {
  readonly mesh: THREE.InstancedMesh; private readonly puffs: Puff[] = []; private readonly rng = new Rng(41); private last: Array<THREE.Vector3 | null> = [null, null]; private tones: THREE.Color[]; private readonly hot = col(P.glaze).clone();
  constructor(mood: Mood) {
    const mat = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.55 }); mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, 0.22));'); };
    this.mesh = new THREE.InstancedMesh(lump(), mat, MAX); this.mesh.name = 'smoke'; this.mesh.frustumCulled = false; this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3).fill(1), 3); this.mesh.count = 1; this.mesh.setMatrixAt(0, M.makeScale(0, 0, 0)); this.tones = TONES[mood].map((c) => col(c).clone());
  }
  mood(m: Mood): void { this.tones = TONES[m].map((c) => col(c).clone()); this.puffs.length = 0; this.last = [null, null]; }
  private add(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, hot: number, long: number): void {
    const r = this.rng; if (this.puffs.length >= MAX) this.puffs.shift(); this.puffs.push({ p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(vx, vy, vz), yaw: Math.atan2(-vz, vx), roll: r.range(0, 6.28), spin: r.range(-2.4, 2.4), size, t: 0, life, tone: r.range(0, 1), hot, long });
  }
  /** Lay smoke behind one tyre, or lift off it. `k` is how hard it is working, 0 to 1. */
  lay(wheel: 0 | 1, at: THREE.Vector3 | null, v: Van, k: number): void {
    const a = this.last[wheel]; if (!at) { this.last[wheel] = null; return; } if (!a) { this.last[wheel] = at.clone(); return; } const gap = at.distanceTo(a); if (gap > 5) { a.copy(at); return; } const step = 0.34; if (gap < step) return;
    const r = this.rng, n = Math.floor(gap / step), c = Math.cos(v.vh) * v.v, s = -Math.sin(v.vh) * v.v, nx = Math.sin(v.h), nz = Math.cos(v.h);
    for (let i = 1; i <= n; i++) { const u = (i * step) / gap, drag = r.range(0.5, 0.74), big = r.chance(0.34), out = (wheel ? -1 : 1) * r.range(-0.9, big ? 1.6 : 3.4), w = r.range(-0.22, 0.22); this.add(lerp(a.x, at.x, u) + nx * w, at.y + r.range(0, big ? 0.08 : 0.34), lerp(a.z, at.z, u) + nz * w, c * drag + nx * out, r.range(0.3, big ? 1 : 2.4) + k * 0.5, s * drag + nz * out, (big ? r.range(0.85, 1.2) : r.range(0.3, 0.68)) * (0.82 + k * 0.42), r.range(0.42, 0.72) + k * 0.12, clamp((k - 0.75) / 0.25) * r.range(0.35, 0.8), 1); }
    a.lerp(at, (n * step) / gap);
  }
  /** One cough: a landing, or the exhaust when the boost goes. */
  cough(at: THREE.Vector3, vx: number, vy: number, vz: number, count: number, size: number): void { const r = this.rng; for (let i = 0; i < count; i++) this.add(at.x + r.range(-0.25, 0.25), at.y + r.range(0, 0.2), at.z + r.range(-0.25, 0.25), vx * r.range(0.6, 1) + r.range(-1.6, 1.6), vy + r.range(0, 1.2), vz * r.range(0.6, 1) + r.range(-1.6, 1.6), size * r.range(0.6, 1.15), r.range(0.4, 0.75), 0, 0.5); }
  update(dt: number, cam: THREE.Vector3): void {
    for (let i = this.puffs.length - 1; i >= 0; i--) { const q = this.puffs[i]; if ((q.t += dt) >= q.life) { this.puffs.splice(i, 1); continue; } const d = Math.exp(-2.6 * dt); q.v.x *= d; q.v.z *= d; q.v.y = q.v.y * Math.exp(-1.2 * dt) + 1.1 * dt; q.p.addScaledVector(q.v, dt); q.roll += q.spin * dt; }
    const [lit, dim, haze] = this.tones; this.puffs.forEach((q, i) => {
      const u = q.t / q.life, swell = 0.34 + 0.66 * smooth(clamp(u / 0.55)), gone = 1 - smooth(clamp((u - 0.5) / 0.5)), near = clamp((q.p.distanceTo(cam) - 1.6) / 2.2), s = q.size * swell * gone * near, speed = Math.hypot(q.v.x, q.v.z), pull = 1 + q.long * Math.min(0.5, speed * 0.04) * (1 - u * 0.7);
      E.set(q.roll, q.yaw, 0, 'YXZ'); this.mesh.setMatrixAt(i, M.compose(A.set(q.p.x, q.p.y + s * 0.34, q.p.z), Q.setFromEuler(E), B.set(s * pull, s * (1.06 - 0.16 * pull) + s * 0.12, s))); C.copy(dim).lerp(lit, q.tone * 0.75 + 0.25 * (1 - u)).lerp(this.hot, q.hot * (1 - u * 0.5)).lerp(haze, u * 0.55); this.mesh.setColorAt(i, C);
    });
    if (!this.puffs.length) this.mesh.setMatrixAt(0, M.makeScale(0, 0, 0)); this.mesh.count = Math.max(1, this.puffs.length); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
  get alive(): number { return this.puffs.length; }
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Color();
