import * as THREE from 'three';
import { Spring, damp } from '../../core/math';
import { Rng } from '../../core/rng';
import { FIN, join, part } from '../../kit/geo';
import { P } from '../../kit/palette';
import { outlineMaterial, toyMaterialOwn } from '../../kit/materials';
import { TRAY, type Level, type Piece, type Turn } from './sim';
import * as G from './pieces';
import { DOOR, SLOTS, TRAY_STEP, TRAY_X, cellX, cellY, slotY } from './space';

/** One of each shape, built once and shared by every safe. */
export class Shapes {
  readonly mirror = [G.mirror(false), G.mirror(true)]; readonly splitter = [G.splitter(false), G.splitter(true)]; readonly face = G.faceplate(); readonly eyes = G.faceEyes(); readonly shut = G.faceShut(); readonly mouth = G.faceMouth();
  readonly ring = G.lockRing(); readonly jewel = G.lockJewel(); readonly asleep = G.clockAsleep(); readonly awake = G.clockAwake(); readonly gear = G.gear(); readonly bolt = G.bolt(); readonly tray = G.tray(SLOTS, TRAY_STEP);
  private readonly hulls = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  hull(g: THREE.BufferGeometry): THREE.BufferGeometry { let h = this.hulls.get(g); if (!h) this.hulls.set(g, (h = G.hull(g))); return h; }
  of(p: Piece): THREE.BufferGeometry { return p.face ? this.face : this[p.kind][p.loose ? 1 : 0]; }
  dispose(): void { for (const g of [...this.mirror, ...this.splitter, this.face, this.eyes, this.shut, this.mouth, this.ring, this.jewel, this.asleep, this.awake, this.gear, this.bolt, this.tray, ...this.hulls.values()]) g.dispose(); }
}

/** A mirror or splitter as the player sees it: sits, turns, lifts and wobbles on springs. */
export class PieceView {
  readonly group = new THREE.Group(); readonly spin = new THREE.Group(); private readonly line: THREE.Mesh; private x = new Spring(0, 0, 300, 25); private y = new Spring(0, 0, 300, 25); private z = new Spring(0, 0, 320, 20); private a = new Spring(0, 0, 460, 21); private size = new Spring(1, 1, 380, 15);
  held = false; wiggle = 0; private t = 0; slot = 0; /** Position the thumb wants. */ goal = new THREE.Vector2(); private eyes: THREE.Mesh | null = null; private shut: THREE.Mesh | null = null; private mouth: THREE.Mesh | null = null; talk = 0; private blink = 2; squint = 0; private out = 0; private outTo = 0;
  constructor(public piece: Piece, shapes: Shapes, mat: THREE.Material, slot: number) {
    this.slot = slot; const g = shapes.of(piece), m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; this.line = new THREE.Mesh(shapes.hull(g), outlineMaterial()); this.spin.add(m, this.line); this.group.add(this.spin);
    if (piece.face) { // face sits on the sloping side that always looks up at the player
      const f = new THREE.Group(), { base, top, z1 } = G.FACE, lean = Math.atan2((base - top) / 2, z1 - 0.16); f.position.set(0, base / 2 - (base - top) * 0.25 + 0.05, 0.56); 
      f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, Math.sin(lean), -Math.cos(lean)), new THREE.Vector3(0, Math.cos(lean), Math.sin(lean))));
      this.eyes = new THREE.Mesh(shapes.eyes, mat); this.shut = new THREE.Mesh(shapes.shut, mat); this.mouth = new THREE.Mesh(shapes.mouth, mat); this.mouth.position.y = -0.12; f.add(this.eyes, this.shut, this.mouth); f.scale.setScalar(1.12); this.spin.add(f);
    }
    const h = this.home(); this.x.snap(h.x); this.y.snap(h.y); this.z.snap(h.z); this.a.snap(this.angle(piece.turn)); this.place();
  }
  private angle(t: Turn): number { return G.leanOf(t); }
  home(): { x: number; y: number; z: number } { return this.piece.at === TRAY ? { x: TRAY_X + this.out, y: slotY(this.slot), z: 0.4 } : { x: cellX(this.piece.at), y: cellY(this.piece.at), z: 0.01 }; }
  /** Slide off with the tray. */
  slide(out: number, now = false): void { this.outTo = out; if (now) { this.out = out; this.x.snap(this.home().x); } }
  /** Take on a new state. Turning always carries on the same way round; the faceplate looks left, then right. */
  sync(p: Piece, tapped = false): void {
    const was = this.piece; this.piece = p; if (was.turn === p.turn && !tapped) return; let want = this.angle(p.turn); const from = this.a.target;
    if (!p.face) want += Math.PI * (tapped ? Math.ceil((from + 0.1 - want) / Math.PI) : Math.round((from - want) / Math.PI));
    this.a.target = want; if (tapped) { this.a.kick(p.face ? 0 : 7); this.size.kick(-3.4); }
  }
  get angleNow(): number { return this.a.x; } get turning(): boolean { return Math.abs(this.a.target - this.a.x) > 0.06 || Math.abs(this.a.v) > 1.5; }
  get px(): number { return this.x.x; } get py(): number { return this.y.x; }
  lift(): void { this.held = true; this.size.kick(3.2); this.goal.set(this.x.x, this.y.x); }
  drop(): void { this.held = false; this.size.kick(-4); }
  pop(v: number): void { this.size.kick(v); }
  /** Seconds since birth; used to drop pieces in one after another. */
  snapHome(up = 0): void { const h = this.home(); this.x.snap(h.x); this.y.snap(h.y); this.z.x = h.z + up; this.z.v = 0; this.z.target = h.z; }
  private place(): void { this.group.position.set(this.x.x, this.y.x, Math.max(this.z.x, this.held ? 0 : -0.03)); }
  update(dt: number): void {
    this.t += dt; this.out = damp(this.out, this.outTo, 7, dt); const h = this.home();
    if (this.held) { this.x.stiffness = this.y.stiffness = 900; this.x.damping = this.y.damping = 46; this.x.target = this.goal.x; this.y.target = this.goal.y; this.z.target = 0.62; this.size.target = 1.14; }
    else { this.x.stiffness = this.y.stiffness = 340; this.x.damping = this.y.damping = 27; this.x.target = h.x; this.y.target = h.y; const d = Math.hypot(h.x - this.x.x, h.y - this.y.x); this.z.target = h.z + Math.min(0.9, d * 0.7); this.size.target = this.piece.at === TRAY ? 0.84 : 1; }
    for (const s of [this.x, this.y, this.z, this.a, this.size]) s.step(dt); if (this.z.x < h.z - 0.02 && !this.held) { this.z.x = h.z - 0.02; this.z.v *= -0.3; }
    this.place(); this.wiggle = Math.max(0, this.wiggle - dt); const w = Math.min(1, this.wiggle * 2);
    this.spin.rotation.z = this.a.x + Math.sin(this.t * 24) * 0.17 * w; const s = this.size.x, k = 1 + Math.sin(this.t * 12) * 0.05 * w; this.spin.scale.set((k * (1 + s)) / 2, (k * (1 + s)) / 2, s * k);
    if (this.held) { this.spin.rotation.x = -(this.goal.y - this.y.x) * 0.25; this.spin.rotation.y = (this.goal.x - this.x.x) * 0.25; } else { this.spin.rotation.x = damp(this.spin.rotation.x, 0, 14, dt); this.spin.rotation.y = damp(this.spin.rotation.y, 0, 14, dt); }
    if (this.eyes && this.shut && this.mouth) { this.blink -= dt; if (this.blink < -0.13) this.blink = 1.6 + ((this.t * 7.3) % 2.4); this.squint = Math.max(0, this.squint - dt); const closed = this.blink < 0 || this.squint > 0; this.eyes.visible = !closed; this.shut.visible = closed; this.mouth.scale.set(1 - this.talk * 0.15, 1 + this.talk * 1.5, 1); }
  }
  set touchable(on: boolean) { this.line.visible = on; }
}

/** Jewel, keyhole and a ring of tumblers. Lights from the inside. */
export class LockView {
  readonly group = new THREE.Group(); readonly ring: THREE.Mesh; private readonly jewel: THREE.Mesh; readonly mat = toyMaterialOwn(); private readonly size = new Spring(1, 1, 420, 11); glow = 0; want = 0; /** Extra light for the big moment. */ over = 0; private spinV = 0; lit = false;
  constructor(readonly cell: number, shapes: Shapes, toy: THREE.Material) { this.group.position.set(cellX(cell), cellY(cell), 0); this.ring = new THREE.Mesh(shapes.ring, toy); this.jewel = new THREE.Mesh(shapes.jewel, this.mat); this.ring.castShadow = this.jewel.castShadow = true; this.ring.receiveShadow = true; this.group.add(this.ring, this.jewel); this.mat.color.set(P.dusk); }
  hit(size = 1): void { this.size.kick(7 * size); this.spinV += 14 * size; }
  whirl(v: number): void { this.spinV = v; }
  update(dt: number, t: number): void {
    this.glow = damp(this.glow, this.want, this.want > this.glow ? 30 : 9, dt); this.spinV = damp(this.spinV, 0, 3.4, dt); this.ring.rotation.z += this.spinV * dt; if (Math.abs(this.spinV) < 0.9) { const step = Math.PI / 6, r = this.ring.rotation.z; this.ring.rotation.z = damp(r, Math.round(r / step) * step, 12, dt); }
    const s = this.size.step(dt); this.group.scale.set(2 - s < 0.6 ? 0.6 : 1 + (1 - s) * 0.3, 1 + (1 - s) * 0.3, s); const k = this.glow * (1 + 0.1 * Math.sin(t * 6 + this.cell)) + this.over + 0.05 + 0.05 * Math.sin(t * 2.4 + this.cell);
    this.mat.color.set(P.dusk).lerp(C.set(P.mint), Math.min(1, this.glow)); this.mat.emissive.set(P.teal).multiplyScalar(k * 1.15).lerp(C.set(P.mint).multiplyScalar(k * 1.1), 0.5);
  }
}
const C = new THREE.Color();

/** An alarm clock having a lie-down. */
export class ClockView {
  readonly mesh: THREE.Mesh; awake = 0; private t: number; private readonly size = new Spring(1, 1, 260, 9);
  constructor(readonly cell: number, private readonly shapes: Shapes, toy: THREE.Material) { this.mesh = new THREE.Mesh(shapes.asleep, toy); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.position.set(cellX(cell), cellY(cell), 0); this.t = cell; }
  wake(seconds: number): void { this.awake = seconds; this.size.kick(8); }
  /** One eye open: the light is heading this way. */
  stir = false;
  update(dt: number): void {
    this.t += dt; this.awake = Math.max(0, this.awake - dt); const on = this.awake > 0 || this.stir; this.mesh.geometry = on ? this.shapes.awake : this.shapes.asleep; const s = this.size.step(dt), snore = on ? 0 : Math.sin(this.t * 1.7) * 0.035;
    this.mesh.scale.set(1 - snore * 0.4, 1 - snore * 0.4, s + snore); this.mesh.rotation.z = this.awake > 0 ? Math.sin(this.t * 62) * 0.2 : this.stir ? Math.sin(this.t * 40) * 0.05 : Math.sin(this.t * 0.85) * 0.05; this.mesh.position.z = this.awake > 0 ? Math.abs(Math.sin(this.t * 31)) * 0.12 : 0;
  }
}

/** Everything fixed for one safe, merged, plus gears that turn when locks light. */
export class Furniture {
  readonly group = new THREE.Group(); readonly gears: THREE.InstancedMesh; readonly bolts: THREE.InstancedMesh; private readonly spots: Array<{ x: number; y: number; r: number; dir: number; a: number }> = []; speed = 0; private readonly rods: Array<{ x: number; y: number; a: number; s: Spring }> = []; readonly nozzle: THREE.Mesh;
  private readonly M = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler();
  constructor(level: Level, shapes: Shapes, toy: THREE.Material, glow: THREE.Material) {
    const parts: THREE.BufferGeometry[] = [G.doorFrame(DOOR.w, DOOR.h)], rng = new Rng(level.def.id.length * 31 + level.locks[0]), busy = new Set(level.pieces.filter((p) => p.at >= 0).map((p) => p.at)), free: number[] = [];
    const put = (list: THREE.BufferGeometry[], i: number) => list.forEach((g) => parts.push(g.translate(cellX(i), cellY(i), 0))); const em = G.emitter(level.emitter.dir);
    level.cells.forEach((c, i) => { if (c === 'wall') put(G.wall(i), i); else if (c === 'socket') put(G.socket(), i); else if (c === 'lock') put([...G.lockBase(), G.keyhole()], i); else if (c === 'emitter') put(em.body, i); else if (c === 'empty' && !busy.has(i)) free.push(i); });
    rng.shuffle(free); let n = 0; for (const i of free) { if (n < 7 && !this.spots.some((s) => Math.hypot(s.x - cellX(i), s.y - cellY(i)) < 1.3)) { this.spots.push({ x: cellX(i), y: cellY(i), r: rng.range(0.34, 0.46), dir: n % 2 ? 1 : -1, a: rng.range(0, 6) }); n++; } else parts.push(G.stud().translate(cellX(i), cellY(i), 0.01)); }
    for (const y of [1.5, 0.5, -0.5, -1.5]) { this.rods.push({ x: DOOR.w / 2 - 0.46, y, a: 0, s: new Spring(0, 0, 420, 24) }); parts.push(G.bracket().translate(DOOR.w / 2 - 0.12, y, 0.1)); }
    for (const k of [1, -1]) for (const x of [-2.5, -0.5, 1.5]) { this.rods.push({ x, y: k * (DOOR.h / 2 - 0.46), a: k * Math.PI / 2, s: new Spring(0, 0, 420, 24) }); parts.push(G.bracket().rotateZ(Math.PI / 2).translate(x, k * (DOOR.h / 2 - 0.12), 0.1)); }
    const m = new THREE.Mesh(join(parts), toy); m.castShadow = m.receiveShadow = true; parts.forEach((g) => g.dispose()); this.nozzle = new THREE.Mesh(em.glow, glow); this.nozzle.position.set(cellX(level.emitter.at), cellY(level.emitter.at), 0);
    this.gears = new THREE.InstancedMesh(shapes.gear, toy, Math.max(1, this.spots.length)); this.gears.count = this.spots.length; this.gears.receiveShadow = true; this.bolts = new THREE.InstancedMesh(shapes.bolt, toy, this.rods.length); this.bolts.castShadow = this.bolts.receiveShadow = true; this.gears.frustumCulled = this.bolts.frustumCulled = false; this.group.add(m, this.gears, this.bolts, this.nozzle); this.update(0);
  }
  get boltCount(): number { return this.rods.length; }
  retract(i: number): void { this.rods[i].s.target = 0.52; this.rods[i].s.kick(7); }
  update(dt: number): void {
    this.spots.forEach((s, i) => { s.a += (s.dir * this.speed * dt) / s.r; this.gears.setMatrixAt(i, this.M.compose(V.set(s.x, s.y, 0.01), this.q.setFromEuler(this.e.set(0, 0, s.a)), W.set(s.r, s.r, 1))); }); this.gears.instanceMatrix.needsUpdate = true;
    this.rods.forEach((r, i) => { const d = r.s.step(Math.max(dt, 1e-4)); this.bolts.setMatrixAt(i, this.M.compose(V.set(r.x - Math.cos(r.a) * d, r.y - Math.sin(r.a) * d, 0.13), this.q.setFromEuler(this.e.set(0, 0, r.a)), W.set(1, 1, 1))); }); this.bolts.instanceMatrix.needsUpdate = true;
  }
}
const V = new THREE.Vector3(), W = new THREE.Vector3();

/** Light round the edges of the door, then pouring out of it. One additive sheet. */
export function lightSpill(): { mesh: THREE.Mesh; set: (leak: number, rays: number, t: number) => void } {
  const u = { uLeak: { value: 0 }, uRays: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color('#ffdf9a') } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: /* glsl */ `
    varying vec2 p; uniform float uLeak, uRays, uT; uniform vec3 uC;
    float n(float x, float m){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(fract(sin(mod(i, m) * 91.7) * 437.5), fract(sin(mod(i + 1.0, m) * 91.7) * 437.5), f); }
    void main(){ vec2 h = vec2(${(DOOR.w / 2).toFixed(2)}, ${(DOOR.h / 2).toFixed(2)}), d = abs(p) - h; float o = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0), a = atan(p.y, p.x) / 6.2832 + 0.5, r = length(p);
      float seam = exp(-abs(o) * 16.0) * 1.5 + exp(-max(o, 0.0) * 1.8) * step(0.0, o) * 0.16; float shafts = pow(0.5 * n(a * 31.0 + uT * 0.5, 31.0) + 0.5 * n(a * 69.0 - uT * 0.8, 69.0), 2.2) * 1.9; float fall = exp(-max(o, 0.0) * 0.42) * smoothstep(13.0, 6.0, r);
      float k = uLeak * seam * (0.6 + 0.8 * n(a * 50.0 + uT * 3.0, 50.0)) + uRays * (shafts * fall * smoothstep(-1.6, 0.6, o) + exp(-r * r * 0.06) * 0.1); gl_FragColor = vec4(uC * k, 1.0); }` }));
  mesh.renderOrder = 8; mesh.visible = false; return { mesh, set: (leak, rays, t) => { u.uLeak.value = leak; u.uRays.value = rays; u.uT.value = t; mesh.visible = leak + rays > 0.003; } };
}
/** Steel shutter that drops in front of the board while everybody pretends nothing happened. */
export function shutter(): THREE.BufferGeometry { const out: THREE.BufferGeometry[] = []; for (let i = 0; i < 9; i++) out.push(slat(i)); out.push(part(rb(8.1, 0.5, 0.3), P.tomato, FIN.gloss, { at: [0, -2.9, 0.03] })); for (let i = 0; i < 9; i++) out.push(part(rb(0.42, 0.52, 0.42), i % 2 ? P.cream : P.ink, FIN.vinyl, { at: [-3.7 + i * 0.925, -2.9, 0.06], rot: [0, 0, 0] })); return join(out); }
const rb = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);
const slat = (i: number): THREE.BufferGeometry => part(new THREE.CapsuleGeometry(0.32, 7.3, 4, 10).rotateZ(Math.PI / 2).scale(1, 1, 0.45), i % 2 ? P.steel : '#8791a8', FIN.steel, { at: [0, 2.75 - i * 0.62, 0] });
