import * as THREE from 'three';
import type { CrewId } from '../../core/types';
import type { Worn } from '../../core/save';
import { Actor } from '../../characters/actor';
import { Spring, clamp, damp } from '../../core/math';
import { P } from '../../kit/palette';
import { toyMaterial } from '../../kit/materials';
import { contactMaterial } from '../../kit/materials';
import { donut, vanParts, type VanParts } from './models';
import type { Clutter } from './clutter';
import { CRUISE, type Van } from './sim';

interface Loose { mesh: THREE.Mesh; f: ReturnType<Clutter['free']> }
/** The van on screen: body on springs, wheels that steer, bits that fall off, a driver hanging out of the window and a crew in the back. */
export class VanView {
  readonly root = new THREE.Group(); readonly body = new THREE.Group(); readonly driver: Actor; readonly crew: Actor[] = []; private readonly parts: VanParts; private readonly wheels: THREE.InstancedMesh; readonly doors: THREE.Group[] = []; private readonly bumper: THREE.Mesh; readonly doughnut: THREE.Mesh; private readonly inside: THREE.Mesh; readonly treat: THREE.Mesh; private treatLeft = 0; private readonly shadow: THREE.Mesh; private readonly beams: THREE.Mesh; private loose: Loose[] = [];
  readonly roll = new Spring(0, 0, 90, 8); readonly pitch = new Spring(0, 0, 120, 9); readonly bob = new Spring(0, 0, 160, 9); private readonly flap = [new Spring(0, 0, 60, 3), new Spring(0, 0, 60, 3)]; private readonly wobble = new Spring(0, 0, 70, 4); private turn = 0; private lastV = 0; private steer = 0; private time = 0; stage = 0;
  constructor(worn: Record<CrewId, Worn>, night: boolean) {
    const mat = toyMaterial(), mesh = (g: THREE.BufferGeometry, cast = true) => { const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; return m; }; this.parts = vanParts(); const shell = mesh(this.parts.body); shell.name = 'van'; this.body.add(shell); this.inside = mesh(this.parts.inside, false); this.body.add(this.inside); this.bumper = mesh(this.parts.bumper, false); this.bumper.position.set(-2.14, 0.48, 0); this.body.add(this.bumper); this.doughnut = mesh(this.parts.doughnut); this.doughnut.position.set(-0.85, 2.2, 0); this.body.add(this.doughnut);
    for (const s of [1, -1]) { const g = new THREE.Group(); g.position.set(-2.06, 1.5, s * 0.8); g.add(mesh(this.parts.doors[s > 0 ? 0 : 1])); this.doors.push(g); this.body.add(g); }
    this.wheels = new THREE.InstancedMesh(this.parts.wheel, mat, 4); this.wheels.castShadow = true; this.wheels.frustumCulled = false; this.root.add(this.body, this.wheels); this.treat = mesh(donut(0.34, P.glaze, 14, 9)); this.treat.visible = false; this.body.add(this.treat);
    this.driver = new Actor('driver', worn.driver); const d = this.driver.root; d.scale.setScalar(0.86); d.position.set(0.56, 0.6, 0.64); d.rotation.set(0, Math.PI / 2, 0.42, 'YXZ'); this.driver.play('drive'); this.driver.mood = 'smug'; this.body.add(d); this.driver.root.traverse((o) => { o.castShadow = false; });
    for (const [id, z] of [['muscle', -0.36], ['safecracker', 0.38]] as const) { const a = new Actor(id, worn[id]); a.root.scale.setScalar(0.56); a.root.position.set(-1.35, 0.8, z); a.root.rotation.y = -Math.PI / 2; a.play('sit'); a.root.visible = false; a.root.traverse((o) => { o.castShadow = false; }); this.body.add(a.root); this.crew.push(a); }
    const s = new THREE.PlaneGeometry(6, 3.2); s.rotateX(-Math.PI / 2); this.shadow = new THREE.Mesh(s, contactMaterial()); this.shadow.renderOrder = 1; this.root.add(this.shadow); this.beams = new THREE.Mesh(beam(), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe9b8').multiplyScalar(night ? 0.5 : 0.1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, vertexColors: true })); this.beams.visible = night; this.root.add(this.beams);
  }
  /** Knock the next bits off, throwing them into the street. */
  shed(to: number, clutter: Clutter, scene: THREE.Object3D, v: Van): void { while (this.stage < to) { this.stage++; const part = this.stage === 1 ? this.bumper : this.stage === 2 ? this.doors[0] : this.stage === 3 ? this.doors[1] : this.doughnut; this.drop(part, clutter, scene, v, this.stage === 4 ? 9 : 4); } if (to >= 2) this.crew.forEach((a) => { a.root.visible = true; }); this.wobble.kick(4); }
  private drop(part: THREE.Object3D, clutter: Clutter, scene: THREE.Object3D, v: Van, up: number): void {
    const m = (part as THREE.Mesh).isMesh ? (part as THREE.Mesh) : (part.children[0] as THREE.Mesh); if (!part.visible) return; part.updateWorldMatrix(true, false); const p = new THREE.Vector3(), q = new THREE.Quaternion(); part.matrixWorld.decompose(p, q, new THREE.Vector3()); part.visible = false; m.geometry.computeBoundingBox(); const mesh = new THREE.Mesh(m.geometry, m.material); mesh.castShadow = true; scene.add(mesh); const half = m.geometry.boundingBox!.getSize(new THREE.Vector3()).multiplyScalar(0.5).max(new THREE.Vector3(0.05, 0.05, 0.05)), side = part === this.doors[0] ? 1 : -1;
    this.loose.push({ mesh, f: clutter.free(p, new THREE.Vector3(Math.cos(v.vh) * v.v * 0.62 + Math.sin(v.vh) * side * 3, up, -Math.sin(v.vh) * v.v * 0.62 + Math.cos(v.vh) * side * 3), q, half, v.y, 6) });
  }
  /** Put everything back on, with tape. */
  mend(to = 0): void { this.stage = to; this.bumper.visible = to < 1; this.doors[0].visible = to < 2; this.doors[1].visible = to < 3; this.doughnut.visible = to < 4; this.crew.forEach((a) => { a.root.visible = to >= 2; }); for (const l of this.loose) l.mesh.removeFromParent(); this.loose = []; }
  /** A doughnut has landed on the bonnet and likes it there. */
  garnish(): void { this.treat.visible = true; this.treatLeft = 6; this.treat.position.set(1.78, 1.9, 0.12); this.treat.userData.v = -1; }
  update(dt: number, v: Van, clutter: Clutter): void {
    this.time += dt; const k = clamp(v.v / CRUISE, 0, 1.6), accel = dt > 0 ? (v.v - this.lastV) / dt : 0; this.lastV = v.v; this.root.position.set(v.x, v.y, v.z); this.root.rotation.set(0, v.h, 0); this.steer = damp(this.steer, v.steer, 10, dt);
    this.roll.target = clamp(v.slip * 0.3 * k + v.steer * 0.045 * k, -0.26, 0.26); this.pitch.target = clamp(accel * 0.0035, -0.07, 0.09) + v.pitch; this.roll.step(dt); this.pitch.step(dt); this.bob.step(dt); const buzz = Math.sin(this.time * 47) * 0.006 * k + Math.sin(this.time * 13) * 0.012 * k; this.body.rotation.set(this.roll.x, 0, this.pitch.x); this.body.position.set(0, this.bob.x + buzz + Math.abs(this.roll.x) * 0.2, 0);
    this.turn -= (v.v * dt) / 0.42; const lift = this.roll.x; [[1.28, 1], [1.28, -1], [-1.25, 1], [-1.25, -1]].forEach(([x, s], i) => { const front = x > 0, up = Math.max(0, -lift * s * 1.5 - 0.1); E.set(0, (front ? -this.steer * 0.42 + v.slip * 0.6 : 0) + (s < 0 ? Math.PI : 0), 0, 'YXZ'); Q.setFromEuler(E); Q2.setFromAxisAngle(Z, s < 0 ? -this.turn : this.turn); this.wheels.setMatrixAt(i, M.compose(A.set(x, 0.42 + up + v.pitch * x, s * 0.78), Q.multiply(Q2), ONE)); }); this.wheels.instanceMatrix.needsUpdate = true;
    // doors flap once their friends have gone; the doughnut has its own opinions
    this.doors.forEach((d, i) => { const f = this.flap[i], s = i ? -1 : 1; f.target = this.stage >= 2 && i === 1 ? 0.7 + Math.sin(this.time * 6) * 0.4 : 0; if (this.stage >= 1 && this.stage < 2) f.target = 0.1 + Math.abs(Math.sin(this.time * 9)) * 0.14; if (this.stage >= 1) f.v += Math.min(30, Math.abs(accel)) * 0.004; f.step(dt); d.rotation.y = s * Math.max(0, f.x); }); this.wobble.target = clamp(-v.slip * 0.35, -0.3, 0.3); this.wobble.step(dt); this.doughnut.rotation.set(this.wobble.x + (this.stage >= 3 ? Math.sin(this.time * 11) * 0.16 : 0), 0, -this.pitch.x * 1.4);
    if (this.treat.visible) { const t = this.treat, u = t.userData as { v: number }; u.v -= 14 * dt; t.position.y += u.v * dt; if (t.position.y < 1.32) { t.position.y = 1.32; u.v = Math.abs(u.v) > 0.8 ? -u.v * 0.45 : 0; } this.treatLeft -= dt; t.rotation.set(0, this.time * 1.4, -0.42); if (this.treatLeft < 1.2) { t.position.x += 2.4 * dt; t.position.z += v.slip * 3 * dt; if (this.treatLeft <= 0) t.visible = false; } }
    this.shadow.position.y = 0.03 - v.up; this.shadow.scale.setScalar(1 + v.up * 0.12); const d = this.driver; if (d.root.parent === this.body) { d.root.rotation.z = 0.42 + clamp(v.slip * 0.5, -0.2, 0.35) + Math.sin(this.time * 3) * 0.03; d.update(dt); } for (const a of this.crew) if (a.root.visible) { a.root.rotation.z = clamp(v.slip, -0.5, 0.5) * 0.7; a.update(dt); }
    for (const l of this.loose) { clutter.move(l.f, dt); l.mesh.position.copy(l.f.p); l.mesh.quaternion.copy(l.f.q); } this.loose = this.loose.filter((l) => { const far = l.mesh.position.distanceTo(this.root.position) > 70; if (far) l.mesh.removeFromParent(); return !far; });
  }
  lights(on: boolean): void { this.beams.visible = on; (this.beams.material as THREE.MeshBasicMaterial).color.set('#ffe9b8').multiplyScalar(on ? 0.5 : 0.1); }
  /** World spot of a rear tyre, for smoke and marks. */
  tyre(side: 1 | -1, v: Van, out: THREE.Vector3): THREE.Vector3 { const c = Math.cos(v.h), s = -Math.sin(v.h); return out.set(v.x - c * 1.25 - s * side * 0.8, v.y + 0.05, v.z - s * 1.25 + c * side * 0.8); }
  dispose(): void { this.driver.dispose(); this.crew.forEach((a) => a.dispose()); for (const g of [this.parts.body, this.parts.bumper, this.parts.doughnut, this.parts.wheel, this.parts.inside, ...this.parts.doors]) g.dispose(); }
}
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), A = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), Z = new THREE.Vector3(0, 0, 1);
/** Two fans of light lying on the road. */
function beam(): THREE.BufferGeometry { const p: number[] = [], c: number[] = [], ix: number[] = []; for (const s of [1, -1]) { const o = p.length / 3, n = 6; for (let i = 0; i <= n; i++) { const t = (i / n - 0.5) * 2; for (const [d, w, a] of [[2.3, 0.3, 0.9], [7, 1.3, 0.5], [17, 3.4, 0]]) { p.push(d, 0.06, s * 0.6 + t * w + s * (d - 2) * 0.05); const e = a * (1 - t * t); c.push(e, e, e); } } for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const q = o + i * 3 + j; ix.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g; }

/** Black lines on the road that stay there. */
export class Skids {
  readonly mesh: THREE.Mesh; private readonly N = 620; private head = 0; private readonly pos: Float32Array; private readonly col: Float32Array; private last: Array<THREE.Vector3 | null> = [null, null]; private readonly geo = new THREE.BufferGeometry();
  constructor() { this.pos = new Float32Array(this.N * 12); this.col = new Float32Array(this.N * 16); const ix: number[] = []; for (let i = 0; i < this.N; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); this.geo.setIndex(ix); this.mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.name = 'skids'; }
  lay(wheel: 0 | 1, at: THREE.Vector3 | null, dark = 0.66): void {
    const a = this.last[wheel]; if (!at) { this.last[wheel] = null; return; } if (!a) { this.last[wheel] = at.clone(); return; } const dx = at.x - a.x, dz = at.z - a.z, l = Math.hypot(dx, dz); if (l < 0.35) return; if (l > 4) { a.copy(at); return; } const w = 0.17, nx = (-dz / l) * w, nz = (dx / l) * w, i = this.head; this.head = (this.head + 1) % this.N; this.pos.set([a.x + nx, a.y, a.z + nz, a.x - nx, a.y, a.z - nz, at.x - nx, at.y, at.z - nz, at.x + nx, at.y, at.z + nz], i * 12); for (let k = 0; k < 4; k++) this.col.set([0.03, 0.015, 0.04, dark], i * 16 + k * 4); this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true; a.copy(at);
  }
}
