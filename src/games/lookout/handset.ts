import * as THREE from 'three';
import { Spring, clamp, damp, smooth } from '../../core/math';
import { Rng } from '../../core/rng';
import { CREW } from '../../characters/crew';
import { FIN, ball, drum, join, lathe, part, pill, rbox, ring, tube, type Finish } from '../../kit/geo';
import { toyMaterial } from '../../kit/materials';
import { P } from '../../kit/palette';
import { drawn } from '../../kit/textures';
import { SH, SW } from './pad';

/** One phone pixel in metres. */
export const PX = 0.0016;
const GW = SW * PX, GH = SH * PX, BEZEL = 0.0105, SIDE = 0.025, DEEP = 0.03;

/** The phone, the mitts round it, and the light that comes out of it. */
export class Handset {
  /** Everything. Its origin is the middle of the glass, facing +z. */ readonly root = new THREE.Group(); readonly body = new THREE.Group(); private readonly hands = new THREE.Group(); private readonly thumbs: THREE.Group[] = []; readonly glass: THREE.Mesh; readonly tex: THREE.CanvasTexture; readonly light: THREE.PointLight; private readonly halo: THREE.Mesh; private readonly mat: THREE.ShaderMaterial; private readonly charm = new THREE.Group();
  private s = { x: new Spring(0, 0, 260, 13), y: new Spring(0, 0, 260, 13), z: new Spring(0, 0, 220, 13), rx: new Spring(0, 0, 200, 11), ry: new Spring(0, 0, 200, 11), rz: new Spring(0, 0, 210, 9), swing: new Spring(0, 0, 60, 2.6) }; private press = [new Spring(0, 0, 500, 26), new Spring(0, 0, 500, 26)]; private reach = [new THREE.Vector2(), new THREE.Vector2()]; private t = 0; glow = 0; /** Steady brightening while holding your breath. */ tension = 0; private handsUp = 0; /** Extra light on a real face, when there is one in front of it. */ face = 0; private crumbs: Crumbs;
  constructor(canvas: HTMLCanvasElement, outfit: string) {
    this.tex = new THREE.CanvasTexture(canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    // smooth only across the seams between pixels, so they stay square at any size
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: this.tex }, res: { value: new THREE.Vector2(SW, SH) }, gain: { value: 1 }, warm: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D map; uniform vec2 res; uniform float gain, warm; varying vec2 v; void main(){ vec2 p = v * res, seam = floor(p + 0.5), d = max(fwidth(p), vec2(1e-4)); p = seam + clamp((p - seam) / d, -0.5, 0.5); vec3 c = texture2D(map, p / res).rgb; c += 0.035 * smoothstep(0.02, 0.2, min(c.r, min(c.g, c.b))); gl_FragColor = vec4(mix(c * gain, vec3(2.6, 2.1, 1.5), warm), 1.0); }' });
    this.glass = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH), this.mat); this.glass.name = 'glass'; this.glass.position.z = 0.0012;
    const w = GW + SIDE * 2, h = GH + BEZEL * 2, a = [part(rbox(w, h, DEEP, 0.017, 4), P.ink, [0.28, 0, 0], { at: [0, 0, -DEEP / 2] }), part(rbox(w + 0.012, h + 0.012, DEEP * 0.72, 0.02, 4), P.glaze, FIN.rubber, { at: [0, 0, -DEEP * 0.72] })];
    for (const k of [-1, 1]) { a.push(part(ball(0.0036, 8), P.dusk, FIN.gloss, { at: [k * (GW / 2 + 0.0125), 0.1, 0] })); for (let i = 0; i < 4; i++) a.push(part(pill(0.0013, 0.012, 6), P.plum, FIN.matte, { at: [k * (GW / 2 + 0.006 + i * 0.0045), -0.104, 0] })); }
    // stickers: a doughnut, a star and something peeled off
    a.push(part(drum(0.011, 0.002, 0.0008, 18), P.mustard, FIN.vinyl, { at: [GW / 2 + 0.0125, 0.066, 0.0005], rot: [Math.PI / 2, 0, 0] }), part(ring(0.006, 0.0028, 14, 6), P.cream, FIN.vinyl, { at: [GW / 2 + 0.0125, 0.066, 0.002] })); const shell = new THREE.Mesh(join(a), toyMaterial()); shell.castShadow = shell.receiveShadow = true; this.body.add(shell, this.glass);
    const charm = new THREE.Mesh(join([part(tube([[0, 0, 0], [0.004, -0.02, 0.002], [0, -0.045, 0]], 0.0016, 8, 5), P.cream, FIN.cloth), part(ring(0.0115, 0.0062, 18, 8), P.dough, FIN.matte, { at: [0, -0.062, 0] }), part(ring(0.0115, 0.0056, 18, 8), P.glaze, FIN.gloss, { at: [0, -0.062, 0.0018] }), ...[0, 1, 2, 3, 4].map((i) => part(ball(0.0015, 5), [P.cream, P.mint, P.lemon][i % 3], FIN.vinyl, { at: [Math.cos(i * 1.26) * 0.0115, -0.062 + Math.sin(i * 1.26) * 0.0115, 0.0072] }))]), toyMaterial()); this.charm.add(charm); this.charm.position.set(-w / 2 - 0.004, h / 2 - 0.01, -0.01); this.body.add(this.charm);
    this.mitts(outfit); this.halo = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.15), new THREE.MeshBasicMaterial({ map: drawn(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 8, 64, 64, 63); r.addColorStop(0, '#fff'); r.addColorStop(0.45, '#8a8a8a'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), color: '#ffcf8a', blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false })); this.halo.position.z = -0.06; this.halo.name = 'halo';
    this.light = new THREE.PointLight('#bfe0ff', 0.05, 1.6, 2); this.light.position.set(0, 0.01, 0.14); this.crumbs = new Crumbs(); this.root.add(this.body, this.hands, this.halo, this.light, this.crumbs.mesh);
  }
  private mitts(outfit: string): void {
    const o = CREW.lookout.outfits.find((q) => q.id === outfit) ?? CREW.lookout.outfits[0], bare = o.sleeve === o.glove, skin: Finish = FIN.skin, sleeve = bare ? FIN.skin : FIN.cloth, edge = GW / 2 + SIDE; for (const k of [-1, 1] as const) {
      const g: THREE.BufferGeometry[] = []; // palm behind, fingers wrapped round the back, sleeve running off to the elbow
      g.push(part(ball(0.05, 18), o.glove, skin, { at: [k * (edge + 0.012), -0.058, -0.03], scale: [0.72, 1.12, 0.8], rot: [0, 0, k * 0.25] }), part(rbox(0.062, 0.1, 0.045, 0.02, 3), o.glove, skin, { at: [k * (edge - 0.012), -0.035, -0.05], rot: [0, 0, k * 0.3] }));
      const from = new THREE.Vector3(k * (edge + 0.02), -0.092, -0.022), to = new THREE.Vector3(k * (edge + 0.13), -0.37, 0.13), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize()), put = (geo: THREE.BufferGeometry, c: string, f: Finish) => { const r = part(geo, c, f); r.applyQuaternion(q); r.translate(from.x, from.y, from.z); g.push(r); };
      if (bare) put(lathe([[0, -0.36], [0.05, -0.36], [0.046, -0.16], [0.034, -0.03], [0.036, 0.02], [0, 0.03]], 20, 1), o.glove, skin); else { put(lathe([[0, -0.36], [0.085, -0.36], [0.078, -0.2], [0.062, -0.07], [0.056, -0.035], [0.04, -0.03]], 22, 2), o.sleeve, sleeve); put(lathe([[0.03, -0.052], [0.05, -0.05], [0.053, -0.03], [0.053, -0.006], [0.047, 0.006], [0.03, 0.004]], 22, 1), o.cuff, sleeve); for (let i = 0; i < 2; i++) put(ring(0.066 + i * 0.008, 0.007, 20, 6).rotateX(Math.PI / 2).translate(0, -0.1 - i * 0.05, 0), o.sleeve, sleeve); put(lathe([[0, -0.03], [0.034, -0.03], [0.036, 0.02], [0, 0.03]], 16, 1), o.glove, skin); }
      const arm = new THREE.Mesh(join(g), toyMaterial()); arm.castShadow = arm.receiveShadow = true; arm.frustumCulled = false; this.hands.add(arm);
      const th = new THREE.Group(), m = new THREE.Mesh(join([part(pill(0.0172, 0.036, 14), o.glove, skin, { at: [0, 0.024, 0], scale: [1.1, 1, 0.86] }), part(ball(0.0195, 14), o.glove, skin, { at: [0, 0.048, 0.001], scale: [1.08, 1, 0.82] }), part(ball(0.03, 14), o.glove, skin, { at: [k * 0.008, -0.006, -0.01], scale: [0.9, 1.1, 0.8] })]), toyMaterial()); m.castShadow = true; th.add(m); th.position.set(k * (edge + 0.006), -0.052, 0.012); th.rotation.set(0.06, 0, k * 0.62); th.userData.k = k; this.thumbs.push(th); this.hands.add(th);
    }
  }
  /** Shove the phone about. Side tips it, size 1 is a hard knock. */
  jolt(size: number, side = 0): void { const s = this.s; s.z.kick(-0.34 * size); s.y.kick(-0.2 * size); s.x.kick(side * 0.34 * size); s.rz.kick((side || (this.t * 7 % 2 > 1 ? 1 : -1)) * 1.5 * size); s.rx.kick(1.5 * size); s.ry.kick(side * 1.8 * size); s.swing.kick((side || 1) * 5 * size); }
  dip(): void { this.s.y.kick(-0.16); this.s.rx.kick(-1.1); }
  /** Up and out: the phone leaps out of its own hands. */
  leap(): void { const s = this.s; s.z.kick(0.95); s.y.kick(0.72); s.rx.kick(-3.4); s.rz.kick(2.3); s.swing.kick(14); this.glow = 1; this.crumbs.burst(); }
  /** A thumb goes where the finger went. Phone pixels. */
  poke(x: number, y: number): void { const n = x < SW / 2 ? 0 : 1; this.press[n].target = 1; this.reach[n].set(x, y); }
  lift(): void { for (const p of this.press) p.target = 0; }
  show(hands: boolean): void { this.hands.visible = hands; }
  /** 0 tucked below, 1 holding on. */
  raise(k: number): void { this.handsUp = k; }
  warm(): void { this.halo.visible = true; this.crumbs.mesh.visible = true; }

  update(dt: number): void {
    this.t += dt; const s = this.s; for (const q of Object.values(s)) q.step(dt); this.glow = damp(this.glow, 0, this.glow > 0.35 ? 1.5 : 0.9, dt); const t = this.t;
    this.body.position.set(s.x.x, s.y.x + Math.sin(t * 1.3) * 0.0007, s.z.x); this.body.rotation.set(s.rx.x + Math.sin(t * 0.9) * 0.002, s.ry.x + Math.sin(t * 0.7) * 0.003, s.rz.x + Math.sin(t * 0.8) * 0.0016); this.hands.position.set(s.x.x * 0.72, s.y.x * 0.62 - (1 - smooth(this.handsUp)) * 0.4, s.z.x * 0.7); this.hands.rotation.set(s.rx.x * 0.5, s.ry.x * 0.5, s.rz.x * 0.5); s.swing.target = -s.rz.x; this.charm.rotation.z = s.swing.x * 0.3 + Math.sin(t * 1.6) * 0.06; this.charm.rotation.x = Math.sin(t * 1.1) * 0.08;
    this.thumbs.forEach((th, i) => { const k = th.userData.k as number, p = this.press[i].step(dt), r = this.reach[i], far = clamp(Math.abs(r.x - (i ? SW : 0)) / (SW / 2)), up = clamp((SH * 0.72 - r.y) / SH, -0.3, 0.7); th.rotation.z = k * (0.62 + p * (0.16 + far * 0.2)) ; th.rotation.x = 0.06 - p * 0.12; th.position.x = k * (GW / 2 + SIDE + 0.006 - p * (0.006 + far * 0.01)); th.position.y = -0.052 + p * up * 0.03; th.position.z = 0.012 + Math.sin(clamp(p) * Math.PI) * 0.008 - p * 0.002; });
    const g = this.glow, b = this.tension; this.mat.uniforms.gain.value = 1 + g * 0.5 - b * 0.1; this.mat.uniforms.warm.value = clamp((g - 0.9) * 8) * 0.55; (this.halo.material as THREE.MeshBasicMaterial).opacity = clamp(g * 0.95 + b * 0.06); this.halo.scale.setScalar(1 + g * 0.25 + Math.sin(t * 30) * 0.01 * g); this.halo.rotation.z = t * 0.2; this.light.color.set('#bfe0ff').lerp(GOLD, clamp(g * 2 + b * 0.6)); this.light.intensity = 0.05 + this.face * 0.17 + g * 0.62 - b * 0.02 + Math.sin(t * 7) * 0.002; this.light.position.set(0, 0.01 + this.face * 0.16, 0.14 + g * 0.06 + this.face * 0.2); this.crumbs.update(dt);
  }
}
const GOLD = new THREE.Color('#ffc86a');

/** Tiny biscuits, thrown at whoever is watching. */
class Crumbs {
  readonly mesh: THREE.InstancedMesh; private readonly N = 84; private bits: Array<{ p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; t: number; life: number; s: number }> = []; private rng = new Rng(21);
  constructor() { const holes = Array.from({ length: 5 }, (_, i) => part(ball(0.0011, 5), P.crust, FIN.matte, { at: [Math.cos(i * 1.26) * 0.005, 0.0024, Math.sin(i * 1.26) * 0.005] })); this.mesh = new THREE.InstancedMesh(join([part(drum(0.0098, 0.0044, 0.0016, 14), P.crust, FIN.matte), part(drum(0.0078, 0.005, 0.001, 14), '#f0bd78', FIN.matte), ...holes]), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), this.N); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.name = 'biscuits'; for (let i = 0; i < this.N; i++) this.mesh.setMatrixAt(i, ZERO); }
  burst(): void { const r = this.rng; this.bits = Array.from({ length: this.N }, (_, i) => { const a = r.range(0, 6.283), k = Math.sqrt(r.next()), out = i % 3 === 0 ? 1.6 : 1; return { p: new THREE.Vector3(Math.cos(a) * k * GW * 0.36, Math.sin(a) * k * GH * 0.36, 0.012), v: new THREE.Vector3(Math.cos(a) * (0.16 + k * 0.5) * out, 0.34 + Math.sin(a) * 0.3 + r.range(0, 0.42), r.range(0.02, 0.3)), r: new THREE.Euler(r.range(0, 6), r.range(0, 6), r.range(0, 6)), w: new THREE.Vector3(r.range(-9, 9), r.range(-9, 9), r.range(-9, 9)), t: -i * 0.0025, life: r.range(1.5, 2.6), s: r.range(0.8, 1.5) }; }); this.mesh.count = this.N; }
  update(dt: number): void { if (!this.bits.length) return; let live = 0; this.bits.forEach((b, i) => { b.t += dt; if (b.t < 0 || b.t > b.life) { this.mesh.setMatrixAt(i, ZERO); if (b.t < 0) live++; return; } live++; b.v.y -= 1.15 * dt; b.v.multiplyScalar(Math.exp(-0.75 * dt)); b.p.addScaledVector(b.v, dt); b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; b.r.z += b.w.z * dt; const s = b.s * Math.min(1, b.t * 14) * Math.min(1, (b.life - b.t) * 5); this.mesh.setMatrixAt(i, M.compose(b.p, Q.setFromEuler(b.r), S.setScalar(s))); }); this.mesh.instanceMatrix.needsUpdate = true; if (!live) { this.bits = []; this.mesh.count = 0; } }
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
