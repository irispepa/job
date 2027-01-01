import * as THREE from 'three';
import { Scenery, type StaticOpts } from '../kit/scenery';
import type { Ambient, BakeLight } from '../kit/bake';
import { FIN, ball, drum, join, lathe, part, placeMatrix, rbox, ring, slab, type Place, type V3 } from '../kit/geo';
import { P } from '../kit/palette';
import { toyMaterial } from '../kit/materials';
import { blobTexture, drawn } from '../kit/textures';
import { ROOM, bigSafe, dressHideout, vanGeometry } from '../hideout/room';
import { ease } from '../core/math';
import { MARKS, TARGETS } from './sim';

export const SAFE = new THREE.Vector3(1.15, 0, -2.2);
type Panel = 'floor' | 'back' | 'left' | 'right' | 'roof' | 'front';
const PANELS: Panel[] = ['floor', 'back', 'left', 'right', 'roof', 'front'];
const box = new THREE.Box3(), mat = new THREE.Matrix4();

/** The hideout again, but sorted into panels, so that later the walls can fall down. All of it shares one set of lamps. */
class Flats extends Scenery {
  readonly panels = Object.fromEntries(PANELS.map((p) => [p, new Scenery(this.ambient)])) as Record<Panel, Scenery>;
  constructor(ambient: Ambient, private readonly dim: number) { super(ambient); for (const p of PANELS) Object.assign(this.panels[p], { occluders: this.occluders, lights: this.lights }); }
  private sort(geo: THREE.BufferGeometry, o: Place): Panel {
    geo.computeBoundingBox(); box.copy(geo.boundingBox!).applyMatrix4(mat.copy(placeMatrix(o)));
    if (box.max.z < -3.05) return 'back'; if (box.max.x < -5.5) return 'left'; if (box.min.x > 5.1) return 'right'; if (box.min.z > 3.2) return 'front'; return box.min.y > 2.6 ? 'roof' : 'floor';
  }
  override add(geo: THREE.BufferGeometry, o: StaticOpts): this {
    const at = o.at ?? [0, 0, 0], sofa = at[2] > -1.9 && at[2] < 0.9 && at[0] > -2.9 && at[0] < 0.6 && at[1] > 0.1 && at[1] < 1.6; // the sofa moves over, so the door has somewhere to go
    const q: StaticOpts = sofa ? { ...o, at: [at[0] - 2.35, at[1], at[2] + 0.2] } : o; this.panels[this.sort(geo, q)].add(geo, q); return this;
  }
  override glow(geo: THREE.BufferGeometry, color: string, power: number, place: Place = {}): this { const s = this.sort(geo, place); this.panels[s].glow(geo, color, s === 'back' ? power * 0.8 : power, place); return this; }
  override contact(x: number, y: number, z: number, w: number, d: number, grow?: number): this { this.panels.floor.contact(x, y, z, w, d, grow); return this; }
  override lamp(l: BakeLight): this { this.lights.push({ ...l, power: l.power * (l.color === P.glaze ? 0.5 : this.dim) }); return this; }
  bright(l: BakeLight): void { this.lights.push(l); }
  override async build(progress?: (k: number) => void): Promise<THREE.Group> { for (let i = 0; i < PANELS.length; i++) this.group.add(await this.panels[PANELS[i]].build((k) => progress?.((i + k) / PANELS.length))); return this.group; }
}

/** The garage, the safe, and everything that falls over. */
export class Set {
  readonly group = new THREE.Group(); readonly safe = bigSafe(); readonly dial = new THREE.Group(); readonly van: THREE.Mesh;
  private readonly pivots = {} as Record<'back' | 'left' | 'right' | 'roof', THREE.Group>; front!: THREE.Group; private floor!: THREE.Group;
  readonly bolts: THREE.Mesh[] = []; readonly lampMesh: THREE.Mesh; private readonly lampTex: THREE.CanvasTexture; private readonly faceTex: THREE.CanvasTexture;
  readonly portal: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; readonly beam: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; readonly arrow: THREE.Group;
  /** Door angle in radians. */ open = 0; private down = 0;

  constructor() {
    const toy = toyMaterial(), mk = (g: THREE.BufferGeometry, to: THREE.Object3D): THREE.Mesh => { const m = new THREE.Mesh(g, toy); m.castShadow = m.receiveShadow = true; to.add(m); return m; }, { root, door, dial: flat } = this.safe;
    root.position.copy(SAFE); this.group.add(root);
    this.van = mk(vanGeometry(), this.group); this.van.position.set(4.25, 0, -0.75); this.van.rotation.y = -Math.PI / 2 + 0.16; this.van.scale.setScalar(0.92);
    // the dial, grown up: a thick face that turns, a brass grip, and a pointer that means it
    this.dial.position.copy(flat.position); door.add(this.dial); flat.position.set(0, 0, 0.022); this.dial.add(flat);
    this.faceTex = drawn(1024, 1024, () => {}); (flat.material as THREE.MeshStandardMaterial).map?.dispose(); Object.assign(flat.material as THREE.MeshStandardMaterial, { map: this.faceTex, emissive: new THREE.Color('#ffffff'), emissiveMap: this.faceTex, emissiveIntensity: 0.16 });
    const grip: THREE.BufferGeometry[] = [part(drum(0.274, 0.05, 0.012, 48), P.ink, FIN.gloss, { at: [0, 0, -0.004], rot: [Math.PI / 2, 0, 0] }), part(lathe([[0, 0], [0.118, 0], [0.118, 0.012], [0.1, 0.02], [0.095, 0.075], [0.083, 0.09], [0, 0.092]], 36, 0), P.mustard, FIN.brass, { at: [0, 0, 0.022], rot: [Math.PI / 2, 0, 0] }), part(rbox(0.014, 0.07, 0.012, 0.004, 1), P.tomato, FIN.gloss, { at: [0, 0.045, 0.114] })];
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; grip.push(part(rbox(0.013, 0.013, 0.058, 0.004, 1), '#ffd27a', FIN.brass, { at: [Math.cos(a) * 0.097, Math.sin(a) * 0.097, 0.064], rot: [0, 0, a] })); } mk(join(grip), this.dial);
    mk(join([part(slab([[-0.062, 0.07], [0.062, 0.07], [0, -0.075]], 0.05, 0.012), P.tomato, [0.3, 0, 0.35], { at: [0.9, 0.715, 0.19] }), part(rbox(1.0, 0.155, 0.06, 0.03, 2), P.ink, FIN.gloss, { at: [0.9, 0.875, 0.145] }), part(rbox(1.05, 0.185, 0.04, 0.03, 2), P.mustard, FIN.brass, { at: [0.9, 0.875, 0.135] })]), door);
    // the clever side of the door, which nobody was meant to see
    const gear = (x: number, y: number, r: number, c: string): THREE.BufferGeometry[] => [part(ring(r, r * 0.2, 28, 7), c, FIN.brass, { at: [x, y, -0.125] }), part(drum(r * 0.3, 0.05, 0.01, 14), P.tomato, FIN.gloss, { at: [x, y, -0.13], rot: [Math.PI / 2, 0, 0] }), ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return part(rbox(r * 0.3, r * 0.24, 0.05, 0.01, 1), c, FIN.brass, { at: [x + Math.cos(a) * r * 1.24, y + Math.sin(a) * r * 1.24, -0.125], rot: [0, 0, a] }); }), ...[0, 1, 2].map((i) => part(rbox(r * 1.9, r * 0.13, 0.025, 0.006, 1), c, FIN.brass, { at: [x, y, -0.125], rot: [0, 0, (i / 3) * Math.PI] }))];
    mk(join([part(rbox(1.5, 1.6, 0.05, 0.05, 2), '#3c4468', [0.4, 0.5, 0], { at: [0.9, 0, -0.1] }), ...gear(0.78, 0.2, 0.27, P.mustard), ...gear(1.22, -0.1, 0.18, '#d98a4a'), ...gear(0.72, -0.34, 0.16, P.steel), ...[0.6, 0, -0.6].map((y) => part(rbox(0.5, 0.07, 0.05, 0.02, 1), P.steel, FIN.steel, { at: [1.5, y, -0.135] }))]), door);
    // five windows, one for each number
    this.lampTex = drawn(1000, 150, () => {}); this.lampMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.144), new THREE.MeshBasicMaterial({ map: this.lampTex, color: new THREE.Color(1.5, 1.5, 1.5) })); this.lampMesh.position.set(0.9, 0.875, 0.178); door.add(this.lampMesh);
    // three bolts that slide out of the frame, one after another
    for (const y of [0.6, 0, -0.6]) {
      const b = mk(join([part(drum(0.052, 0.46, 0.014, 18), P.steel, FIN.steel, { rot: [0, 0, Math.PI / 2] }), part(ball(0.066, 14), P.mustard, FIN.brass, { at: [-0.23, 0, 0] }), part(drum(0.03, 0.13, 0.01, 12), P.tomato, FIN.gloss, { at: [-0.13, 0, 0.08], rot: [Math.PI / 2, 0, 0] })]), door); b.position.set(1.74, y, 0.17); this.bolts.push(b);
      mk(part(rbox(0.11, 0.2, 0.15, 0.035, 2), P.mustard, FIN.brass, { at: [1.6, y, 0.16] }), door); mk(join([part(rbox(0.13, 0.22, 0.17, 0.035, 2), P.mustard, FIN.brass), part(ball(0.022, 8), P.ink, FIN.steel, { at: [0, 0.075, 0.085] }), part(ball(0.022, 8), P.ink, FIN.steel, { at: [0, -0.075, 0.085] })]), root).position.set(1.0, 1.26 + y, 0.16);
    }
    // the way in: far too deep, and full of something
    this.portal = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 1.94), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, power: { value: 0 }, fun: { value: 0 } }, vertexShader: 'varying vec2 v; varying vec3 e; void main(){ v = uv * 2.0 - 1.0; vec4 m = modelViewMatrix * vec4(position, 1.0); e = m.xyz; gl_Position = projectionMatrix * m; }', fragmentShader: PORTAL })); this.portal.position.set(0, 1.26, -1.15); this.portal.visible = false; root.add(this.portal);
    this.beam = fan(); root.add(this.beam);
    this.arrow = arrow(); this.arrow.position.set(0.9, 0.36, 0.2); door.add(this.arrow);
  }

  async build(progress: (k: number) => void): Promise<void> {
    const s = new Flats({ sky: '#a9a0d8', ground: '#5e3c64', power: 0.2, bounce: 0.55, bounceColor: '#a85c6c', reach: 2.2 }, 0.42), { w, h } = ROOM, { board } = dressHideout(s, false);
    board.material = new THREE.MeshStandardMaterial({ roughness: 0.95, map: plan() }); s.contact(SAFE.x, 0, SAFE.z - 0.55, 2.3, 1.4, 1.12); s.contact(4.25, 0, -0.75, 1.8, 4.1, 1.15);
    s.occluders.add(new THREE.Box3(new THREE.Vector3(3.5, 0.3, -2.7), new THREE.Vector3(5, 2, 1.2))); s.occluders.add(new THREE.Box3(new THREE.Vector3(0.05, 0, -3.5), new THREE.Vector3(2.25, 2.4, -2.25)));
    // one good lamp, straight above the thing nobody mentions
    s.add(drum(0.012, 0.8, 0.002, 6), { mat: 'paint', color: P.ink, at: [SAFE.x, h - 0.4, -1.25], blocks: false }); s.add(lathe([[0.05, 0.3], [0.1, 0.28], [0.4, 0.02], [0.42, 0], [0.36, 0.02], [0.05, 0.26]], 28, 1), { mat: 'glazed', color: P.mustard, at: [SAFE.x, h - 1.05, -1.25], blocks: false }); s.glow(ball(0.11, 12), '#ffe0aa', 3.2, { at: [SAFE.x, h - 0.98, -1.25] });
    s.bright({ at: [SAFE.x, h - 1.15, -1.0], color: '#ffd09a', power: 26, range: 7, size: 0.35, dir: [0, -1, 0.08], cone: 58 });
    // the big front door, for when we look back at everybody
    s.plane(w, h, [0, h / 2, 3.5], 'n', { mat: 'panel', color: '#7c6aa6' }, 0.4); for (let i = 0; i < 9; i++) s.box(w, 0.07, 0.1, { mat: 'metal', color: '#6a5b92', at: [0, 0.3 + i * 0.46, 3.44], blocks: false }); for (const x of [-4.2, 0, 4.2]) s.box(0.14, h, 0.16, { mat: 'paint', color: P.plum, at: [x, h / 2, 3.42], blocks: false }); s.box(0.9, 0.1, 0.14, { mat: 'gold', color: P.mustard, at: [0, 0.9, 3.36], blocks: false });
    this.group.add(await s.build(progress)); const sec = s.panels; for (const n of ['sign', 'banner']) { const o = s.group.getObjectByName(n); if (o) sec.back.group.add(o); } sec.back.group.add(board); const sign = sec.back.group.getObjectByName('sign') as THREE.Mesh | undefined; if (sign) (sign.material as THREE.MeshBasicMaterial).color.setScalar(0.45);
    const hinge = (p: 'back' | 'left' | 'right' | 'roof', at: V3): void => { const g = new THREE.Group(); g.position.set(...at); sec[p].group.position.set(-at[0], -at[1], -at[2]); g.add(sec[p].group); this.pivots[p] = g; this.group.add(g); };
    hinge('back', [0, 0, -3.5]); hinge('left', [-5.7, 0, 0]); hinge('right', [5.7, 0, 0]); hinge('roof', [0, 3.6, -0.5]); this.front = sec.front.group; this.front.visible = false; this.floor = sec.floor.group; for (const k of Object.values(this.pivots)) k.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = false; }); this.face(-1); this.lamps(0, 0);
  }

  /** Paint the dial. The number we want glows. */
  face(want: number, done = false): void {
    const g = (this.faceTex.image as HTMLCanvasElement).getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = P.ink; g.fillRect(0, 0, 1024, 1024); g.translate(512, 512); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < MARKS; i++) { g.save(); g.rotate((i / MARKS) * Math.PI * 2); g.fillStyle = i % 5 ? '#c9b9a0' : P.cream; g.fillRect(i % 5 ? -3.5 : -6, -500, i % 5 ? 7 : 12, i % 5 ? 40 : 66); g.restore(); }
    for (let i = 0; i < 10; i++) { const hot = i === want; g.save(); g.rotate((i / 10) * Math.PI * 2); g.translate(0, -345); if (hot) { g.fillStyle = done ? P.mint : P.lemon; g.beginPath(); g.arc(0, 2, 88, 0, 7); g.fill(); } g.fillStyle = hot ? P.ink : P.cream; g.font = `800 ${hot ? 158 : 138}px Futura, "Avenir Next Condensed", sans-serif`; g.fillText(String(i), 0, 8); g.restore(); }
    this.faceTex.needsUpdate = true;
  }
  /** Windows above the dial: `solved` are lit, the next one waits. */
  lamps(solved: number, glow = 1): void {
    const g = (this.lampTex.image as HTMLCanvasElement).getContext('2d')!; g.fillStyle = P.ink; g.fillRect(0, 0, 1000, 150); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 118px Futura, "Avenir Next Condensed", sans-serif';
    TARGETS.forEach((n, i) => { const on = i < solved, now = i === solved, x = 100 + i * 200; g.fillStyle = on ? '#ffcf4a' : now ? '#6b3a5e' : '#3a2348'; g.beginPath(); g.roundRect(x - 86, 12, 172, 126, 24); g.fill(); g.strokeStyle = now && glow > 0 ? P.lemon : '#57406a'; g.lineWidth = now && glow > 0 ? 10 : 5; g.stroke(); g.fillStyle = on ? P.ink : now ? P.lemon : '#57406a'; g.fillText(String(n), x, 82); }); this.lampTex.needsUpdate = true;
  }
  /** `k` from 0 (shut) to 1 (pulled back). */
  bolt(i: number, k: number): void { this.bolts[i].position.x = 1.74 - 0.3 * k; }

  /** Set the door, the light in the gap and the way the beam spreads. */
  swing(angle: number, light: number): void {
    this.open = angle; this.safe.door.rotation.y = -angle; const u = this.beam.material.uniforms, sx = 0.1, sz = -0.95, fx = 0.9, fz = 0.03, ex = -0.9 + 1.82 * Math.cos(angle), ez = 0.02 + 1.82 * Math.sin(angle);
    const a = Math.atan2(fx - sx, fz - sz), b = Math.min(a, angle > 1.75 ? -0.72 : Math.atan2(ex - sx, ez - sz)); u.from.value = b; u.to.value = a; u.near.value.set(Math.hypot(ex - sx, ez - sz), Math.hypot(fx - sx, fz - sz)); u.power.value = light; this.beam.visible = light > 0.002 && angle > 0.002;
  }
  /** Walls down. `t` is seconds since the bang; each lands on its own beat. Returns which ones landed this step. */
  collapse(t: number, dt: number): Array<'back' | 'left' | 'right'> {
    const hit: Array<'back' | 'left' | 'right'> = []; if (t > 4.5 && this.down) { this.pivots.roof.visible = false; return hit; } this.down = 1;
    const fall = (p: 'back' | 'left' | 'right', at: number, dur: number): void => { const k = Math.max(0, (t - at) / dur), was = Math.max(0, (t - dt - at) / dur), g = this.pivots[p]; let a = k < 1 ? k ** 2.6 : 1; if (k >= 1) { const q = (t - at - dur) * 9; a = 1 - Math.abs(Math.sin(q)) * 0.05 * Math.exp(-q * 0.5); } const turn = a * (Math.PI / 2 - 0.004); if (p === 'back') g.rotation.x = -turn; else g.rotation.z = p === 'left' ? turn : -turn; if (k >= 1 && was < 1) hit.push(p); };
    fall('back', 0.12, 1.0); fall('left', 0.38, 1.1); fall('right', 0.55, 1.15);
    const r = this.pivots.roof, k = Math.min(1, t / 2.2), up = ease.out(k); r.position.set(up * 2, 3.6 + up * 26, -0.5 - up * 14); r.rotation.set(up * 2.4, up * 0.8, up * 1.7); r.visible = k < 1; return hit;
  }
  /** Nothing here needs a moving shadow once the walls are gone. */
  calm(): void { this.group.traverse((o) => { o.castShadow = false; }); }
  update(t: number): void { this.portal.material.uniforms.t.value = t; this.beam.material.uniforms.t.value = t; }
  get boards(): THREE.Group { return this.floor; }
}

/** The Plan, finished: five jobs, five stamps, a lot of string. */
const plan = (): THREE.CanvasTexture => drawn(512, 308, (g) => { g.fillStyle = '#c9925c'; g.fillRect(0, 0, 512, 308); g.fillStyle = '#b27b47'; for (let i = 0; i < 700; i++) g.fillRect((i * 73) % 512, (i * 131) % 308, 3, 2); const at: Array<[number, number]> = [[90, 80], [256, 60], [420, 80], [365, 230], [145, 230]], cs = [P.tomato, P.mustard, '#3f6fe0', P.teal, P.glaze]; g.strokeStyle = '#d9261c'; g.lineWidth = 4; g.beginPath(); at.forEach(([x, y], i) => { const [u, v] = at[(i + 1) % 5]; g.moveTo(x, y - 32); g.lineTo(u, v - 32); }); g.stroke(); at.forEach(([x, y], i) => { g.save(); g.translate(x, y); g.rotate((i - 2) * 0.05); g.fillStyle = P.white; g.fillRect(-36, -38, 72, 84); g.fillStyle = cs[i]; g.fillRect(-30, -32, 60, 54); g.rotate(-0.25); g.fillStyle = P.tomato; g.font = '800 30px Futura, sans-serif'; g.textAlign = 'center'; g.fillText('DONE', 0, 12); g.restore(); }); });
const PORTAL = /* glsl */ `
  uniform float t, power, fun; varying vec2 v; varying vec3 e;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main(){
    vec2 q = v + e.xy / -e.z * 0.35; float r = length(q) + 1e-3, a = atan(q.y, q.x), depth = 0.55 / r + t * 1.5;
    float rays = 0.5 + 0.5 * sin(a * 12.0 + t * 0.9 + sin(depth) * 0.3);
    vec3 warm = mix(vec3(1.0, 0.62, 0.22), vec3(1.0, 0.93, 0.72), smoothstep(1.3, 0.0, r));
    vec3 party = mix(vec3(1.0, 0.16, 0.42), vec3(1.0, 0.62, 0.1), rays); party = mix(party, vec3(1.0, 0.95, 0.8), smoothstep(0.55, 0.0, r));
    vec2 cell = vec2(floor(a * 5.1), floor(depth * 2.2)); float on = step(0.62, h(cell)); vec2 f = vec2(fract(a * 5.1), fract(depth * 2.2)) - 0.5;
    vec3 bit = 0.5 + 0.5 * cos(6.283 * (h(cell + 3.1) + vec3(0.0, 0.33, 0.67))); party = mix(party, bit * 1.6, on * smoothstep(0.34, 0.2, length(f * vec2(1.0, 0.7))) * smoothstep(0.08, 0.3, r));
    gl_FragColor = vec4(mix(warm, party, fun) * power, 1.0);
  }`;

/** Escaping air. Soft cards that swell and thin out. */
export class Steam {
  readonly mesh: THREE.InstancedMesh; private readonly list: Array<{ p: THREE.Vector3; v: THREE.Vector3; t: number; life: number; s: number; r: number }> = []; private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly c = new THREE.Color();
  constructor() { this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffe9d0' }), 90); this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(270), 3); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.count = 1; this.mesh.setMatrixAt(0, this.m.makeScale(0, 0, 0)); }
  puff(p: THREE.Vector3, v: THREE.Vector3, s: number, life: number): void { if (this.list.length < 90) this.list.push({ p: p.clone(), v: v.clone(), t: 0, life, s, r: this.list.length * 1.7 }); }
  update(dt: number, cam: THREE.Camera): void { for (let i = this.list.length - 1; i >= 0; i--) if ((this.list[i].t += dt) >= this.list[i].life) this.list.splice(i, 1); this.list.forEach((e, i) => { const k = e.t / e.life; e.v.multiplyScalar(Math.exp(-2.6 * dt)); e.v.y += 0.5 * dt; e.p.addScaledVector(e.v, dt); this.q.copy(cam.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(Z, e.r + e.t * 0.6)); this.mesh.setMatrixAt(i, this.m.compose(e.p, this.q, new THREE.Vector3().setScalar(e.s * (0.35 + k * 1.5)))); this.mesh.setColorAt(i, this.c.setScalar(0.34 * Math.min(1, k * 9) * (1 - k) ** 1.6)); }); if (!this.list.length) this.mesh.setMatrixAt(0, this.m.makeScale(0, 0, 0)); this.mesh.count = Math.max(1, this.list.length); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; }
}
const Z = new THREE.Vector3(0, 0, 1);

/** Sheets of light between the door and its frame. They open out as it does. */
function fan(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const N = 9, pos: number[] = [], ix: number[] = []; for (let i = 0; i < N; i++) { const b = pos.length / 3; for (let j = 0; j <= 6; j++) for (const y of [0, 1]) pos.push(i / (N - 1), j / 6, y); for (let j = 0; j < 6; j++) { const k = b + j * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { from: { value: 0 }, to: { value: 0 }, near: { value: new THREE.Vector2(1, 1) }, power: { value: 0 }, t: { value: 0 } },
    vertexShader: `uniform float from, to, t; uniform vec2 near; varying vec3 k; varying vec3 see, m3; void main(){ float a = mix(from, to, position.x), d = mix(near.x, near.y, position.x) + position.y * position.y * 6.2; k = position; vec3 p = vec3(0.1 + sin(a) * d, mix(0.34 - position.y * 0.3, 2.18 + position.y * 1.5, position.z), -0.95 + cos(a) * d); vec4 m = modelViewMatrix * vec4(p, 1.0); see = normalize(mat3(modelViewMatrix) * vec3(cos(a), 0.0, -sin(a))); m3 = m.xyz; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `uniform float power, t; varying vec3 k; varying vec3 see, m3; void main(){ float face = abs(dot(normalize(see), normalize(m3))), e = smoothstep(0.0, 0.2, k.z) * smoothstep(1.0, 0.7, k.z), dust = 0.82 + 0.18 * sin(k.z * 31.0 + k.x * 17.0 + t * 1.3) * sin(k.y * 9.0 - t * 0.7); gl_FragColor = vec4(vec3(1.0, 0.72, 0.36) * power * e * dust * face * face * smoothstep(0.3, 3.0, length(m3)) * pow(1.0 - k.y, 1.6) * 0.2, 1.0); }` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; return m;
}
/** A fat curved arrow round the dial. */
function arrow(): THREE.Group {
  const g = new THREE.Group(), r = 0.385, m = new THREE.Mesh(join([part(ring(r, 0.022, 40, 8, 1.7), P.lemon, [0.5, 0, 1.3], { rot: [0, 0, 0.72] }), part(slab([[-0.085, 0], [0.085, 0], [0, 0.125]], 0.045, 0.014), P.lemon, [0.5, 0, 1.3], { at: [Math.cos(2.42) * r, Math.sin(2.42) * r, 0], rot: [0, 0, 2.42] })]), toyMaterial()); g.add(m); g.visible = false; return g;
}
