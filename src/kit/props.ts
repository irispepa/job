import * as THREE from 'three';
import type { Scenery } from './scenery';
import { ball, cyl, drum, lathe, pill, rbox, ring, slab, type V3 } from './geo';
import { P } from './palette';
import { drawn } from './textures';
import { Rng } from '../core/rng';

/** Static set dressing, shared by every interior. All of it bakes into the room's few meshes. */
const at = (o: V3, x: number, y: number, z: number, yaw = 0): V3 => [o[0] + x * Math.cos(yaw) + z * Math.sin(yaw), o[1] + y, o[2] - x * Math.sin(yaw) + z * Math.cos(yaw)];

export function column(s: Scenery, p: V3, h: number, r = 0.34, color: string = P.cream): void {
  s.add(lathe([[0, 0], [r * 1.5, 0], [r * 1.5, 0.16], [r * 1.25, 0.2], [r * 1.22, 0.34], [r, 0.42], [r * 0.94, h * 0.5], [r * 0.88, h - 0.5], [r * 1.05, h - 0.42], [r * 1.1, h - 0.3], [r * 1.5, h - 0.14], [r * 1.5, h], [0, h]], 24, 1), { mat: 'plaster', color, at: p, contact: true });
  for (const y of [0.37, h - 0.46]) s.add(ring(r * 1.06, 0.035, 28, 8), { mat: 'gold', color: P.mustard, at: at(p, 0, y, 0), rot: [Math.PI / 2, 0, 0], blocks: false });
  s.collide(r * 2.2, h, r * 2.2, at(p, 0, h / 2, 0));
}
/** Leafy pot. Fat toy leaves. */
export function plant(s: Scenery, p: V3, size = 1, seed = 1): void {
  const r = new Rng(seed);
  s.add(lathe([[0, 0], [0.2, 0], [0.28, 0.36], [0.31, 0.4], [0.27, 0.42], [0, 0.36]], 20), { mat: 'glazed', color: P.glaze, at: p, scale: size, contact: true });
  for (let i = 0; i < 13; i++) { const a = i * 2.4 + r.range(-0.3, 0.3), l = r.range(0.5, 1.0), t = 0.25 + (i / 13) * 0.95; s.add(slab([[0, 0], [0.07, 0.14], [0.1, 0.34], [0.06, 0.62], [0, 0.8], [-0.06, 0.62], [-0.1, 0.34], [-0.07, 0.14]], 0.03, 0.012), { mat: 'paint', color: r.pick([P.teal, P.pine, '#2fae7e']), at: at(p, Math.sin(a) * 0.06 * size, 0.34 * size, Math.cos(a) * 0.06 * size), rot: [t, a, 0], scale: l * size, blocks: false }); }
  s.collide(0.55 * size, 1, 0.55 * size, at(p, 0, 0.5, 0));
}
/** Wall lamp: brass arm and a glowing doughnut. Yaw 0 faces +z. Adds its own baked light. */
export function sconce(s: Scenery, p: V3, yaw: number, color = '#ffc98a', power = 5): void {
  s.add(rbox(0.16, 0.4, 0.05, 0.02), { mat: 'gold', color: P.mustard, at: p, rot: [0, yaw, 0], blocks: false });
  s.glow(ring(0.13, 0.055, 24, 10), color, 2.4, { at: at(p, 0, 0.08, 0.16, yaw), rot: [0, yaw, 0] });
  s.lamp({ at: at(p, 0, 0.1, 0.45, yaw), color, power, range: 7, size: 0.25 });
}
export function desk(s: Scenery, p: V3, yaw = 0, w = 1.5, color: string = P.crust): void {
  s.solid(w, 0.06, 0.75, { mat: 'wood', color, at: at(p, 0, 0.74, 0, yaw), rot: [0, yaw, 0] });
  for (const k of [-1, 1]) s.box(0.34, 0.7, 0.66, { mat: 'paint', color: P.cream, at: at(p, k * (w / 2 - 0.2), 0.36, 0, yaw), rot: [0, yaw, 0], contact: true });
  s.collide(w, 0.8, 0.75, at(p, 0, 0.4, 0), yaw);
}
/** Ceiling panel lamp with its own baked pool of light. */
export function ceilingLamp(s: Scenery, p: V3, color = '#ffe2b8', power = 9, r = 0.5): void {
  s.add(lathe([[0, 0.02], [r * 0.55, 0], [r, -0.1], [r * 1.04, -0.14], [r * 0.9, -0.12], [r * 0.3, -0.02]], 28, 1), { mat: 'gold', color: P.mustard, at: p, blocks: false });
  s.glow(drum(r * 0.84, 0.05, 0.02, 28), color, 2.2, { at: at(p, 0, -0.1, 0) }); s.lamp({ at: at(p, 0, -0.45, 0), color, power, range: 11, size: r * 0.8 });
}
export function rope(s: Scenery, a: V3, b: V3): void {
  for (const q of [a, b]) { s.add(lathe([[0, 0], [0.16, 0], [0.16, 0.03], [0.03, 0.07], [0.024, 0.86], [0.05, 0.9], [0.05, 0.96], [0, 1]], 16, 1), { mat: 'gold', color: P.mustard, at: q, contact: true }); s.collide(0.2, 1, 0.2, at(q, 0, 0.5, 0)); }
  const m: V3 = [(a[0] + b[0]) / 2, 0.62 + a[1], (a[2] + b[2]) / 2], c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a[0], a[1] + 0.88, a[2]), new THREE.Vector3(...m), new THREE.Vector3(b[0], b[1] + 0.88, b[2]));
  s.add(new THREE.TubeGeometry(c, 14, 0.03, 8), { mat: 'fabric', color: P.rose, blocks: false });
}
/** Framed picture. Returns the mesh so the scene can add it; the drawing is unlit-ish by design. */
export function frame(s: Scenery, p: V3, yaw: number, w: number, hgt: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, light = 0.85): THREE.Mesh {
  s.box(w + 0.14, hgt + 0.14, 0.07, { mat: 'gold', color: P.mustard, at: p, rot: [0, yaw, 0], r: 0.03, blocks: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hgt), new THREE.MeshBasicMaterial({ map: drawn(Math.round(256 * Math.min(2, w / hgt)), 256, draw), color: new THREE.Color(light, light, light) }));
  m.position.set(...at(p, 0, 0, 0.045, yaw)); m.rotation.y = yaw; s.group.add(m); return m;
}

/** Barnaby Glaze, as he would like to be remembered. */
export function glazePortrait(slogan: string, bg: string = P.teal) {
  return (g: CanvasRenderingContext2D, w: number, h: number): void => {
    const r = g.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h * 0.4, h); r.addColorStop(0, P.cream); r.addColorStop(0.25, bg); r.addColorStop(1, P.ink); g.fillStyle = r; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h * 0.4); g.scale(h / 256, h / 256);
    const e = (x: number, y: number, a: number, b: number, c: string) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, Math.PI * 2); g.fill(); };
    e(0, 128, 98, 62, P.plum); g.fillStyle = P.cream; g.beginPath(); g.moveTo(-24, 66); g.lineTo(24, 66); g.lineTo(0, 124); g.fill(); g.fillStyle = P.glaze; g.beginPath(); g.moveTo(-9, 74); g.lineTo(9, 74); g.lineTo(0, 120); g.fill();
    e(0, 2, 56, 66, '#f7c49d'); e(0, 46, 50, 32, '#f7c49d'); e(0, -46, 50, 23, P.glaze); for (let i = -2; i < 3; i++) e(i * 19, -33 + Math.abs(i) * 4, 11, 13, P.glaze);
    for (let i = 0; i < 9; i++) { g.save(); g.translate(-36 + i * 9, -52 + ((i * 7) % 15)); g.rotate(i); g.fillStyle = [P.cream, P.mustard, P.teal][i % 3]; g.fillRect(-4, -1.5, 8, 3); g.restore(); }
    for (const x of [-21, 21]) { e(x, -6, 12, 10, '#fff'); e(x + 2, -5, 5, 6, P.ink); g.strokeStyle = P.cocoa; g.lineWidth = 6; g.beginPath(); g.moveTo(x - 13, -23 - x * 0.1); g.lineTo(x + 13, -23 + x * 0.1); g.stroke(); }
    e(0, 12, 11, 14, '#ee9f78'); g.fillStyle = '#fff'; g.strokeStyle = P.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(-30, 30); g.quadraticCurveTo(0, 62, 30, 30); g.closePath(); g.fill(); g.stroke(); g.fillStyle = P.mustard; g.fillRect(6, 33, 9, 11); g.restore();
    g.fillStyle = P.ink; g.fillRect(0, h * 0.83, w, h * 0.17); g.fillStyle = P.lemon; g.font = `800 ${Math.round(h * 0.09)}px Futura, "Avenir Next Condensed", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(slogan.toUpperCase(), w / 2, h * 0.92, w * 0.94);
  };
}
/** Text sign on a coloured board. */
export const sign = (text: string, bg: string, fg: string) => (g: CanvasRenderingContext2D, w: number, h: number): void => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = h * 0.03; g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lines = text.toUpperCase().split('\n'), size = Math.min((h * 0.7) / lines.length, (w * 1.5) / Math.max(...lines.map((l) => l.length))); g.font = `800 ${size}px Futura, "Avenir Next Condensed", sans-serif`; lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.02, w * 0.9));
};
/** Slanted sheets of lit dust under a window. Cheap, and sells the haze. */
export function lightShaft(w: number, len: number, color: string, strength = 0.16): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, len, 1, 1);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, k: { value: strength } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec2 v; uniform vec3 c; uniform float k; void main(){ float e = smoothstep(0.0,0.25,v.x) * smoothstep(1.0,0.75,v.x); gl_FragColor = vec4(c, e * pow(max(v.y, 0.0), 1.4) * smoothstep(1.0,0.96,v.y) * k); }' }));
}
export { ball, cyl, pill };
