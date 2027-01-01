import * as THREE from 'three';
import { ball, cyl, drum, join, part, rbox, ring, slab } from '../kit/geo';
import { P, col } from '../kit/palette';
import { toyMaterial, worldMaterial } from '../kit/materials';
import { Rng } from '../core/rng';

export const TOWER = new THREE.Vector3(-23, 0, -74);
/** Night over the city: sky, moon, streets and Glaze Tower. Fireworks tint all of it. */
export class Night {
  readonly group = new THREE.Group(); private readonly sky: THREE.ShaderMaterial; private readonly town: THREE.ShaderMaterial; private readonly glow = new THREE.Color(0, 0, 0); private t = 0;
  constructor() {
    this.sky = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { glow: { value: this.glow }, t: { value: 0 } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 20), this.sky); dome.renderOrder = -2; dome.frustumCulled = false;
    this.town = new THREE.ShaderMaterial({ uniforms: { glow: { value: this.glow } }, vertexShader: 'attribute vec3 tint; attribute vec4 win; varying vec3 c, n, w; varying vec4 q; void main(){ c = tint; n = normal; q = win; vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: TOWN });
    const town = new THREE.Mesh(streets(), this.town); this.group.add(dome, town, tower());
    const g = new THREE.PlaneGeometry(240, 240, 1, 1).rotateX(-Math.PI / 2).translate(0, -0.07, -40), c = new Float32Array(12), k = col('#4a4470'); for (let i = 0; i < 4; i++) c.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 60, uv.getY(i) * 60);
    const road = new THREE.Mesh(g, worldMaterial('asphalt', false)); road.receiveShadow = true; this.group.add(road); this.group.visible = false;
  }
  /** Something went off up there. */
  flare(c: THREE.Color, k: number): void { this.glow.r += c.r * k; this.glow.g += c.g * k; this.glow.b += c.b * k; const m = Math.max(this.glow.r, this.glow.g, this.glow.b); if (m > 0.55) this.glow.multiplyScalar(0.55 / m); }
  get light(): THREE.Color { return this.glow; }
  update(dt: number): void { this.t += dt; this.sky.uniforms.t.value = this.t; this.glow.multiplyScalar(Math.exp(-2.6 * dt)); }
}

const SKY = /* glsl */ `
  uniform vec3 glow; uniform float t; varying vec3 d;
  float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  void main(){ vec3 n = normalize(d); float y = max(n.y, 0.0);
    vec3 c = mix(vec3(0.25, 0.085, 0.2), vec3(0.055, 0.045, 0.17), smoothstep(0.0, 0.2, y)); c = mix(c, vec3(0.012, 0.014, 0.06), smoothstep(0.14, 0.75, y));
    vec3 g = n * 62.0, f = floor(g); float s = h(f); vec3 o = fract(g) - 0.5; float tw = 0.6 + 0.4 * sin(t * (1.0 + s * 3.0) + s * 90.0);
    c += step(0.982, s) * smoothstep(0.2, 0.03, length(o)) * tw * vec3(1.0, 0.9, 0.78) * smoothstep(0.1, 0.35, y);
    // the moon has always looked like that
    vec3 m = normalize(vec3(0.6, 0.56, -1.0)), u = normalize(cross(vec3(0.0, 1.0, 0.0), m)), v = cross(m, u); vec2 q = vec2(dot(n, u), dot(n, v)) / 0.05; float r = length(q);
    float moon = smoothstep(1.03, 0.97, r) * smoothstep(0.3, 0.36, r) * step(0.0, dot(n, m)); float shade = 0.72 + 0.28 * smoothstep(0.35, 0.68, r) * smoothstep(1.0, 0.68, r); c = mix(c, vec3(1.0, 0.86, 0.66) * shade * 1.1, moon); c += vec3(0.16, 0.1, 0.14) * exp(-max(r - 1.0, 0.0) * 0.7) * (1.0 - moon) * 0.6 * step(0.0, dot(n, m));
    c += glow * (0.2 + 0.5 * smoothstep(0.6, 0.0, y)) * 0.5; gl_FragColor = vec4(c, 1.0); }`;
const TOWN = /* glsl */ `
  uniform vec3 glow; varying vec3 c, n, w; varying vec4 q;
  float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)) + q.z * 17.0) * 43758.5453); }
  void main(){ float side = step(abs(n.y), 0.5), lit = 0.42 + 0.35 * max(n.z, 0.0) + 0.22 * max(n.x, 0.0); vec3 k = c * lit * (0.5 + 0.5 * smoothstep(0.0, 14.0, w.y));
    vec2 g = vec2(q.x / 1.5, q.y / 1.9), f = fract(g), i = floor(g); float pane = step(0.24, f.x) * step(f.x, 0.76) * step(0.2, f.y) * step(f.y, 0.74) * side * step(0.5, g.y) * step(0.0, q.w); float r = h(i);
    vec3 warm = r > 0.92 ? vec3(1.0, 0.45, 0.7) : r > 0.84 ? vec3(0.45, 0.95, 0.85) : vec3(1.0, 0.68, 0.32); k = mix(k, mix(c * 0.35, warm * 1.05, step(0.52, r)), pane);
    k += glow * c * (1.1 * max(n.y, 0.0) + 0.7 * max(n.z, 0.0) + 0.25) * 2.2; k = mix(k, vec3(0.13, 0.055, 0.15) + glow * 0.15, smoothstep(34.0, 125.0, length(w.xz)) * 0.72); gl_FragColor = vec4(k, 1.0); }`;

/** Blocks of flats, shops and water towers, thinning toward the middle so the tower can be admired. */
function streets(): THREE.BufferGeometry {
  const r = new Rng(41), pos: number[] = [], nor: number[] = [], tint: number[] = [], win: number[] = [], ix: number[] = [], cs = ['#6a5aa8', '#8a5a9c', '#4f5fa8', '#a8607f', '#5c7ab0', '#7f68b8'];
  const face = (a: number[], b: number[], c: number[], d: number[], n: number[], t: THREE.Color, w: number, h: number, seed: number, panes: boolean): void => { const k = pos.length / 3; pos.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) { nor.push(...n); tint.push(t.r, t.g, t.b); } for (const [u, v] of [[0, 0], [w, 0], [w, h], [0, h]]) win.push(u, v, seed, panes ? 1 : -1); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const block = (x: number, z: number, w: number, d: number, y: number, h: number, c: string, panes = true): void => { const t = col(c), s = r.range(0, 9), a = x - w / 2, b = x + w / 2, f = z + d / 2, e = z - d / 2, q = y + h; face([a, y, f], [b, y, f], [b, q, f], [a, q, f], [0, 0, 1], t, w, h, s, panes); face([b, y, f], [b, y, e], [b, q, e], [b, q, f], [1, 0, 0], t, d, h, s + 1, panes); face([a, y, e], [a, y, f], [a, q, f], [a, q, e], [-1, 0, 0], t, d, h, s + 2, panes); face([a, q, f], [b, q, f], [b, q, e], [a, q, e], [0, 1, 0], t, w, d, s, false); };
  for (let ringNo = 0; ringNo < 4; ringNo++) { const R = [34, 50, 68, 92][ringNo], n = [17, 21, 25, 30][ringNo]; for (let i = 0; i < n; i++) { const a = -Math.PI + (i + 0.5) * (Math.PI / n), th = a + r.range(-0.03, 0.03), x = Math.cos(th) * R * 1.25, z = Math.sin(th) * R + 4, w = r.range(5, 9) * (1 + ringNo * 0.15); if (Math.abs(x - TOWER.x * (z / TOWER.z)) < 9 + ringNo * 2 && ringNo < 3) { if (ringNo) continue; } const side = Math.min(1, Math.abs(x) / 42), h = (r.range(3.5, 8) + side * r.range(4, 12)) * (0.8 + ringNo * 0.42), c = r.pick(cs); block(x, z, w, w * 0.8, 0, h, c); block(x, z, w + 0.7, w * 0.8 + 0.7, h, 0.5, '#d8a8c8', false); if (r.chance(0.5)) { block(x + r.range(-1, 1), z, w * 0.45, w * 0.4, h + 0.5, r.range(1, 3), c, false); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); g.setAttribute('win', new THREE.Float32BufferAttribute(win, 4)); g.setIndex(ix); return g;
}
/** Glaze Tower after hours, lit from every angle by order of the management. */
function tower(): THREE.Mesh {
  const b: THREE.BufferGeometry[] = [], pink = [0.6, 0, 0.5] as [number, number, number], cream = [0.6, 0, 0.62] as [number, number, number], lamp = [0.5, 0, 1.5] as [number, number, number]; let y = 0;
  for (const [w, h] of [[15, 9], [11.6, 12], [8.2, 13], [5.2, 8]]) {
    b.push(part(rbox(w, h, w * 0.8, 0.4, 1), '#c9577f', pink, { at: [0, y + h / 2, 0] }), part(rbox(w + 0.9, 0.7, w * 0.8 + 0.9, 0.2, 1), P.cream, cream, { at: [0, y + h - 0.2, 0] })); const n = Math.round(w / 1.75);
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n); for (let q = 0; q < Math.floor(h / 2.2); q++) if ((i * 7 + q * 3 + Math.round(w)) % 5) b.push(part(new THREE.PlaneGeometry(0.85, 1.35), (i + q * 2) % 7 ? '#ffc56a' : P.mint, lamp, { at: [x, y + 1.5 + q * 2.1, w * 0.4 + 0.06] })); if (i) b.push(part(new THREE.BoxGeometry(0.22, h - 1, 0.35), P.cream, cream, { at: [x - w / n / 2, y + h / 2, w * 0.4 + 0.1] })); } y += h;
  }
  b.push(part(cyl(0.5, 0.9, 1.6, 12), P.cream, cream, { at: [0, y + 0.6, 0] }));
  const R = 3.5, D = y + 5.4; b.push(part(ring(R, 1.72, 36, 14), P.dough, [0.7, 0, 0.55], { at: [0, D, 0] })); const g = ring(R, 1.84, 48, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), q = p.getY(i), z = p.getZ(i), a = Math.atan2(q, x), edge = -0.2 + 0.34 * Math.sin(a * 7) + 0.2 * Math.sin(a * 13 + 1); if (z < edge) { const d = Math.hypot(x, q), k = 0.72; p.setXYZ(i, (x / d) * (R + (d - R) * k), (q / d) * (R + (d - R) * k), edge); } } g.computeVertexNormals(); b.push(part(g, P.glaze, [0.2, 0, 0.85], { at: [0, D, 0.08] }));
  const r = new Rng(6), bits = [P.cream, P.lemon, P.mint, P.sky, P.tomato]; for (let i = 0; i < 46; i++) { const a = i * 2.39996, t = r.range(0.2, 1.35) * r.sign(), d = R + Math.sin(t) * 1.5; b.push(part(new THREE.CapsuleGeometry(0.13, 0.5, 2, 5), bits[i % 5], [0.4, 0, 1.3], { at: [Math.cos(a) * d, D + Math.sin(a) * d, 0.1 + Math.cos(t) * 1.86], rot: [0, 0, r.range(0, 6)] })); }
  for (const s of [-1, 1]) { b.push(part(drum(1.3, 2.2, 0.2, 12), P.cream, cream, { at: [s * 6.4, 10, 2.5] }), part(ball(1.05, 12), P.glaze, pink, { at: [s * 6.4, 11.8, 2.5] })); }
  b.push(part(slab([[-6, 0], [6, 0], [5.2, 1.8], [-5.2, 1.8]], 0.6, 0.1), P.rose, pink, { at: [0, 3.2, 6.6] }));
  const m = new THREE.Mesh(join(b), toyMaterial()); m.position.copy(TOWER); m.rotation.y = 0.26; return m;
}
