import * as THREE from 'three';
import { Rng } from '../../core/rng';
import { P, col } from '../../kit/palette';
import type { Mood as RigMood } from '../../kit/lighting';
import type { Mood } from './maps';

/** Two evenings from one palette. */
export const MOODS: Record<Mood, RigMood> = {
  sunset: { key: '#ffbd80', keyPower: 5.6, keyFrom: [-34, 27, 20], sky: '#b9c8ff', ground: '#b0607a', fill: 1.6, haze: '#f2a798', hazeNear: 46, hazeFar: 192, shadowSize: 34, environment: 0.5 },
  night: { key: '#b0b8f6', keyPower: 1.5, keyFrom: [26, 36, -18], sky: '#7a86e8', ground: '#6a3a80', fill: 1.15, haze: '#3f3a86', hazeNear: 36, hazeFar: 174, shadowSize: 34, environment: 0.42 },
};
const SKY = {
  sunset: { top: '#4a68c8', mid: '#e79ab4', low: '#ffcf94', sun: '#ffe9b0', glow: '#ff8a5a', far: '#dd94a4', near: '#c47c98', stars: 0, cloud: '#ffd0c0' },
  night: { top: '#161a4a', mid: '#3a3488', low: '#8a4a9a', sun: '#fff0d4', glow: '#6a6ad8', far: '#3a3480', near: '#2a2668', stars: 1, cloud: '#6a4a9a' },
} as const;

/** Painted dome with a sun or a moon, and two rows of distant rooftops. Follows the camera. */
export function buildSky(mood: Mood, toward: THREE.Vector3): THREE.Group {
  const g = new THREE.Group(), S = SKY[mood], night = mood === 'night'; g.name = 'sky';
  const dome = new THREE.Mesh(new THREE.SphereGeometry(340, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: col(S.top).clone() }, mid: { value: col(S.mid).clone() }, low: { value: col(S.low).clone() }, sun: { value: col(S.sun).clone().multiplyScalar(night ? 1.15 : 2.2) }, glow: { value: col(S.glow).clone() }, cloud: { value: col(S.cloud).clone() }, dir: { value: toward.clone().normalize() }, size: { value: night ? 0.9985 : 0.9962 }, stars: { value: S.stars } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, sun, glow, cloud, dir; uniform float size, stars;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 v = normalize(d); float y = max(v.y, 0.0); vec3 c = mix(low, mid, smoothstep(0.0, 0.2, y)); c = mix(c, top, smoothstep(0.14, 0.72, y)); float a = max(dot(v, dir), 0.0); c += glow * (pow(a, 7.0) * 0.42 + pow(a, 60.0) * 0.45);
        float az = atan(v.z, v.x); float k = n(vec2(az * 5.0, v.y * 26.0)) * 0.6 + n(vec2(az * 12.0 + 3.0, v.y * 60.0)) * 0.4; float band = smoothstep(0.52, 0.72, k) * smoothstep(0.02, 0.1, v.y) * smoothstep(0.55, 0.2, v.y); c = mix(c, cloud, band * 0.55);
        c = mix(c, sun, smoothstep(size, size + 0.0006, a)); if (stars > 0.5) { vec2 q = vec2(az * 60.0, v.y * 90.0); float s = h(floor(q)); vec2 f = fract(q) - 0.5; c += vec3(1.0,0.92,0.8) * step(0.985, s) * smoothstep(0.22, 0.0, length(f)) * smoothstep(0.08, 0.3, v.y) * 0.9; }
        gl_FragColor = vec4(c, 1.0); }` }));
  dome.renderOrder = -10; dome.frustumCulled = false; g.add(dome);
  const r = new Rng(night ? 9 : 3), rows: Array<[number, number, string]> = [[270, 0.8, S.far], [225, 1, S.near]]; const pos: number[] = [], color: number[] = [], index: number[] = []; const quad = (a0: number, a1: number, R: number, y0: number, y1: number, k: THREE.Color) => { const o = pos.length / 3; for (const [a, y] of [[a0, y0], [a1, y0], [a1, y1], [a0, y1]]) { pos.push(Math.cos(a) * R, y, Math.sin(a) * R); color.push(k.r, k.g, k.b); } index.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (const [R, tall, c] of rows) { const base = col(c).clone(), lit = col(night ? '#ffc98a' : '#ffd9a0').clone(); for (let a = 0; a < 6.283;) { const w = r.range(0.035, 0.085), h = r.range(12, 34) * tall * (r.chance(0.12) ? 1.7 : 1); quad(a, a + w, R, -60, h, base); if (r.chance(0.4)) quad(a + w * 0.3, a + w * 0.7, R, h, h + r.range(3, 8), base); for (let i = 0; i < (night ? 7 : 1); i++) { const q = a + w * r.range(0.1, 0.8), y = r.range(4, h - 3); quad(q, q + 0.006, R - 1, y, y + 1.6, lit); } a += w * r.range(0.8, 1.05); } }
  // Glaze Tower on the horizon, wearing its doughnut
  const t = night ? 2.4 : 1.1, k = col(S.near).clone(), R = 220; for (const [w, y0, y1] of [[0.1, -20, 46], [0.07, 46, 72], [0.045, 72, 92]]) quad(t - w / 2, t + w / 2, R - 3, y0, y1, k); for (let i = 0; i < 22; i++) quad(t - 0.04 + (i % 5) * 0.02, t - 0.034 + (i % 5) * 0.02, R - 4, 6 + Math.floor(i / 5) * 9, 11 + Math.floor(i / 5) * 9, col('#ffd28a').clone()); const pink = col(P.glaze).clone().multiplyScalar(night ? 1.3 : 0.85); for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283, b = ((i + 1) / 20) * 6.283, o = pos.length / 3; for (const [q, e] of [[a, 7], [b, 7], [b, 15], [a, 15]]) { const u = t + (Math.cos(q) * e) / R; pos.push(Math.cos(u) * (R - 4), 106 + Math.sin(q) * e, Math.sin(u) * (R - 4)); color.push(pink.r, pink.g, pink.b); } index.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); geo.setIndex(index); const city = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); city.renderOrder = -9; city.frustumCulled = false; g.add(city); return g;
}
