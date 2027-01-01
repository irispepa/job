import * as THREE from 'three';
import { ease, type Ease } from '../core/math';
import type { V3 } from '../kit/geo';

export interface Shot { p: V3; t: V3; fov: number; /** Slow push while it holds, in metres a second. */ drift?: V3; roll?: number }
/** One camera operator: cuts, moves, and never quite stands still. */
export class Lens {
  private readonly p = new THREE.Vector3(); private readonly t = new THREE.Vector3(); private fov = 40; private roll = 0; private from = { p: new THREE.Vector3(), t: new THREE.Vector3(), fov: 40, roll: 0 }; private goal: Shot = { p: [0, 1.5, 5], t: [0, 1, 0], fov: 40 }; private k = 1; private secs = 1; private e: Ease = ease.inOut; private held = 0; private clock = 0; /** How much the operator breathes. */ sway = 1;
  constructor(private readonly cam: THREE.PerspectiveCamera) {}
  cut(s: Shot): void { this.goal = s; this.k = 1; this.held = 0; this.sit(0); }
  move(s: Shot, secs: number, e: Ease = ease.inOut): void { Object.assign(this.from, { fov: this.fov, roll: this.roll }); this.from.p.copy(this.p); this.from.t.copy(this.t); this.goal = s; this.k = 0; this.secs = secs; this.e = e; this.held = 0; }
  get moving(): boolean { return this.k < 1; }
  private sit(dt: number): void {
    if (this.k < 1) this.k = Math.min(1, this.k + dt / this.secs); this.held += dt; const q = this.e(this.k), g = this.goal, d = g.drift ?? [0, 0, 0], h = this.held;
    const mix = (a: THREE.Vector3, b: V3, out: THREE.Vector3, k: number): void => { out.set(a.x + (b[0] + d[0] * h * k - a.x) * q, a.y + (b[1] + d[1] * h * k - a.y) * q, a.z + (b[2] + d[2] * h * k - a.z) * q); };
    if (this.k >= 1) { this.p.set(g.p[0] + d[0] * h, g.p[1] + d[1] * h, g.p[2] + d[2] * h); this.t.set(g.t[0] + d[0] * h * 0.35, g.t[1] + d[1] * h * 0.35, g.t[2] + d[2] * h * 0.35); this.fov = g.fov; this.roll = g.roll ?? 0; } else { mix(this.from.p, g.p, this.p, 1); mix(this.from.t, g.t, this.t, 0.35); this.fov = this.from.fov + (g.fov - this.from.fov) * q; this.roll = this.from.roll + ((g.roll ?? 0) - this.from.roll) * q; }
  }
  update(dt: number): void {
    this.clock += dt; this.sit(dt); const c = this.cam, t = this.clock, s = this.sway * this.p.distanceTo(this.t) * 0.0035; c.position.copy(this.p); c.position.x += Math.sin(t * 0.61) * s; c.position.y += Math.sin(t * 0.83 + 1) * s * 0.7; c.lookAt(this.t.x + Math.sin(t * 0.47 + 2) * s, this.t.y + Math.sin(t * 0.71) * s * 0.7, this.t.z); if (this.roll) c.rotateZ(this.roll);
    if (Math.abs(c.fov - this.fov) > 1e-3) { c.fov = this.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
}
