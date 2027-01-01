import * as THREE from 'three';
import { Rng } from '../core/rng';
import { P, col } from './palette';
import { ball, clean, rbox } from './geo';

export type FxKind = 'crumb' | 'spark' | 'puff' | 'confetti' | 'sprinkle' | 'star';
export interface Burst {
  kind: FxKind; at: THREE.Vector3; count: number; colors?: readonly string[];
  /** Mean direction and how widely it spreads, 0 to 1. */
  dir?: THREE.Vector3; spread?: number; speed?: [number, number]; size?: [number, number]; life?: [number, number]; gravity?: number; drag?: number;
  /** Bits settle on this height and stay a while. */
  floor?: number; linger?: number; jitter?: number;
}
interface Spec { max: number; geo: () => THREE.BufferGeometry; lit: boolean; power: number; gravity: number; drag: number; size: [number, number]; life: [number, number]; speed: [number, number]; colors: readonly string[] }

const star = (): THREE.BufferGeometry => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.45 : 1, a = (i / 10) * Math.PI * 2 + Math.PI / 2; (i ? s.lineTo : s.moveTo).call(s, Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(s); };
const SPECS: Record<FxKind, Spec> = {
  crumb: { max: 220, geo: () => rbox(1, 0.8, 0.9, 0.25, 1), lit: true, power: 1, gravity: -13, drag: 0.4, size: [0.03, 0.11], life: [0.9, 1.7], speed: [2, 6], colors: [P.dough, P.crust, P.glaze] },
  spark: { max: 220, geo: () => ball(0.5, 6), lit: false, power: 4, gravity: -7, drag: 1.6, size: [0.02, 0.045], life: [0.18, 0.5], speed: [5, 13], colors: [P.lemon, P.mustard, P.cream] },
  puff: { max: 120, geo: () => ball(0.5, 10), lit: true, power: 1, gravity: 0.7, drag: 3.4, size: [0.2, 0.55], life: [0.35, 0.8], speed: [1, 4], colors: [P.cream, P.paper, P.white] },
  confetti: { max: 700, geo: () => rbox(1, 0.06, 0.6, 0.02, 1), lit: true, power: 1, gravity: -2.4, drag: 1.7, size: [0.06, 0.12], life: [2.5, 5], speed: [3, 9], colors: [P.glaze, P.mustard, P.teal, P.sky, P.tomato, P.cream] },
  sprinkle: { max: 260, geo: () => new THREE.CapsuleGeometry(0.22, 0.9, 3, 6), lit: true, power: 1, gravity: -12, drag: 0.4, size: [0.05, 0.1], life: [1, 2], speed: [2, 7], colors: [P.glaze, P.mustard, P.teal, P.sky, P.cream] },
  star: { max: 60, geo: star, lit: false, power: 1.6, gravity: 0, drag: 3, size: [0.08, 0.2], life: [0.4, 0.8], speed: [2, 5], colors: [P.lemon, P.cream] },
};
interface Bit { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; size: number; t: number; life: number; g: number; drag: number; floor: number; linger: number }

/** All loose bits in a scene: crumbs, sparks, smoke, confetti. Instanced and recycled; one draw call per kind in use. */
export class Fx {
  readonly group = new THREE.Group();
  private pools = new Map<FxKind, { mesh: THREE.InstancedMesh; bits: Array<Bit | null>; next: number; spec: Spec }>();
  private rings: Array<{ m: THREE.Mesh; t: number; life: number; size: number }> = [];
  private readonly rng = new Rng(77);
  private readonly M = new THREE.Matrix4(); private readonly Q = new THREE.Quaternion(); private readonly S = new THREE.Vector3(); private readonly D = new THREE.Vector3(); private static readonly UP = new THREE.Vector3(0, 1, 0);

  /** `kinds` are created up front so their shaders compile during loading. */
  constructor(kinds: FxKind[] = ['crumb', 'spark', 'puff', 'star']) { this.group.name = 'fx'; kinds.forEach((k) => this.pool(k)); }

  private pool(kind: FxKind) {
    let p = this.pools.get(kind); if (p) return p;
    const spec = SPECS[kind], geo = clean(spec.geo());
    const mat = spec.lit ? new THREE.MeshStandardMaterial({ roughness: 0.75, side: kind === 'confetti' ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: 0.7 }) : new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const mesh = new THREE.InstancedMesh(geo, mat, spec.max); mesh.frustumCulled = false; mesh.castShadow = kind === 'crumb' || kind === 'sprinkle';
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(spec.max * 3).fill(1), 3); mesh.count = 0;
    p = { mesh, bits: Array(spec.max).fill(null), next: 0, spec }; this.pools.set(kind, p); this.group.add(mesh); return p;
  }

  burst(b: Burst): void {
    const p = this.pool(b.kind), s = p.spec, r = this.rng, dir = b.dir ?? Fx.UP, spread = b.spread ?? 1, c = new THREE.Color();
    for (let i = 0; i < b.count; i++) {
      const k = p.next; p.next = (p.next + 1) % s.max;
      const v = new THREE.Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize().multiplyScalar(spread).add(dir).normalize().multiplyScalar(r.range(...(b.speed ?? s.speed)));
      const j = b.jitter ?? 0.05;
      p.bits[k] = { p: new THREE.Vector3(r.range(-j, j), r.range(-j, j), r.range(-j, j)).add(b.at), v, r: new THREE.Euler(r.range(0, 6), r.range(0, 6), r.range(0, 6)), w: new THREE.Vector3(r.range(-14, 14), r.range(-14, 14), r.range(-14, 14)), size: r.range(...(b.size ?? s.size)), t: 0, life: r.range(...(b.life ?? s.life)), g: b.gravity ?? s.gravity, drag: b.drag ?? s.drag, floor: b.floor ?? -Infinity, linger: b.linger ?? 0 };
      p.mesh.setColorAt(k, c.copy(col(r.pick(b.colors ?? s.colors))).multiplyScalar(s.power)); p.mesh.count = Math.max(p.mesh.count, k + 1);
    }
    p.mesh.instanceColor!.needsUpdate = true;
  }
  /** Flat shockwave. Lies on the floor unless given a facing. */
  ring(at: THREE.Vector3, size = 2, color: string = P.cream, life = 0.35, facing?: THREE.Vector3): void {
    let e = this.rings.find((x) => x.t >= x.life);
    if (!e) { const m = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 40), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); this.group.add(m); e = { m, t: 0, life, size }; this.rings.push(e); }
    e.t = 0; e.life = life; e.size = size; e.m.visible = true; e.m.position.copy(at); (e.m.material as THREE.MeshBasicMaterial).color.copy(col(color)).multiplyScalar(1.4);
    e.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), facing ?? Fx.UP);
  }

  update(dt: number): void {
    for (const [kind, { mesh, bits }] of this.pools) {
      if (!mesh.count) continue; let top = 0;
      for (let i = 0; i < mesh.count; i++) {
        const b = bits[i];
        if (!b) { this.M.makeScale(0, 0, 0); mesh.setMatrixAt(i, this.M); continue; }
        b.t += dt; const resting = b.p.y <= b.floor && Math.abs(b.v.y) < 0.6, life = b.life + (b.floor > -Infinity ? b.linger : 0);
        if (b.t >= life) { bits[i] = null; this.M.makeScale(0, 0, 0); mesh.setMatrixAt(i, this.M); continue; }
        top = i + 1;
        if (!resting) {
          const d = Math.exp(-b.drag * dt); b.v.multiplyScalar(d); b.v.y += b.g * dt; b.p.addScaledVector(b.v, dt); b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; b.r.z += b.w.z * dt;
          if (kind === 'confetti') { b.p.x += Math.sin(b.t * 5 + i) * 0.5 * dt; b.p.z += Math.cos(b.t * 4 + i) * 0.5 * dt; }
          if (b.p.y < b.floor) { b.p.y = b.floor; b.v.y *= -0.32; b.v.x *= 0.6; b.v.z *= 0.6; b.w.multiplyScalar(0.4); }
        }
        const k = b.t / life, fade = kind === 'puff' ? Math.min(1, k * 7) * (1 - k) ** 0.7 : k > 0.75 ? (1 - k) * 4 : 1, s = b.size * fade;
        if (kind === 'spark') { const sp = b.v.length(); this.Q.setFromUnitVectors(Fx.UP, this.D.copy(b.v).divideScalar(sp || 1)); this.S.set(s, s * (1 + sp * 0.9), s); } else { this.Q.setFromEuler(b.r); this.S.setScalar(s); }
        mesh.setMatrixAt(i, this.M.compose(b.p, this.Q, this.S));
      }
      mesh.count = top; mesh.instanceMatrix.needsUpdate = true;
    }
    for (const e of this.rings) {
      if (e.t >= e.life) { e.m.visible = false; continue; }
      e.t += dt; const k = Math.min(1, e.t / e.life), o = 1 - (1 - k) ** 3; e.m.scale.setScalar(Math.max(0.01, e.size * o)); (e.m.material as THREE.MeshBasicMaterial).opacity = (1 - k) ** 1.5;
    }
  }
  /** Draw one of everything once so nothing compiles mid-play. */
  warm(): void { for (const p of this.pools.values()) p.mesh.count = Math.max(1, p.mesh.count); }
}
