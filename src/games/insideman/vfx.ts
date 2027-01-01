import * as THREE from 'three';
import { P } from '../../kit/palette';
import { blobTexture } from '../../kit/textures';
import { ring } from '../../kit/geo';
import { Rng } from '../../core/rng';
import { clamp } from '../../core/math';

const BILL = /* glsl */ `vec4 mv = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec2 sc = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)); mv.xy += position.xy * sc; gl_Position = projectionMatrix * mv;`;
/** Cooking clocks. One quad each, drawn in a shader so they stay crisp and cost one call for the lot. */
export class Dials {
  readonly mesh: THREE.InstancedMesh; private readonly zone: THREE.InstancedBufferAttribute; private readonly state: THREE.InstancedBufferAttribute; private n = 0; private readonly M = new THREE.Matrix4();
  constructor(max = 8) {
    const g = new THREE.PlaneGeometry(1, 1); this.zone = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.state = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); g.setAttribute('zone', this.zone); g.setAttribute('state', this.state);
    const c = (k: string) => ({ value: new THREE.Color(k) }); this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { ink: c(P.ink), cream: c(P.cream), gold: c('#ffc21a'), green: c('#35b58a'), red: c(P.tomato), paper: c('#8a7f9c') },
      vertexShader: `attribute vec3 zone; attribute vec2 state; varying vec3 vZ; varying vec2 vS; varying vec2 vP; void main(){ vZ = zone; vS = state; vP = position.xy * 2.0; ${BILL} }`,
      fragmentShader: /* glsl */ `varying vec3 vZ; varying vec2 vS; varying vec2 vP; uniform vec3 ink, cream, gold, green, red, paper;
        void main(){ float d = length(vP), aa = fwidth(d) * 1.2; float a = fract(atan(vP.x, vP.y) / 6.2831853 + 1.0);
          vec3 z = a < vZ.x ? paper : a < vZ.y ? gold : a < vZ.z ? green : red; float passed = step(a, vS.x);
          z = a < vZ.x ? mix(z, cream, passed) : mix(z, z * 0.55, passed); if (a >= vZ.x && a < vZ.y) z *= 1.0 + 0.5 * vS.y;
          vec3 c = ink; float band = smoothstep(0.47 - aa, 0.47 + aa, d) * (1.0 - smoothstep(0.84 - aa, 0.84 + aa, d)); c = mix(c, z, band);
          float t = vS.x * 6.2831853; vec2 dir = vec2(sin(t), cos(t)); float along = dot(vP, dir), off = abs(dot(vP, vec2(dir.y, -dir.x))); float hand = (1.0 - smoothstep(0.075, 0.075 + aa, off)) * step(0.0, along) * (1.0 - smoothstep(0.9, 0.9 + aa, along)); float rim = (1.0 - smoothstep(0.14, 0.14 + aa, off)) * step(0.0, along) * (1.0 - smoothstep(0.95, 0.95 + aa, along)); c = mix(c, ink, rim); c = mix(c, vec3(1.0, 0.97, 0.9), hand); c = mix(c, vec3(1.0, 0.97, 0.9), 1.0 - smoothstep(0.17, 0.17 + aa, d));
          float o = 1.0 - smoothstep(0.98 - aa, 0.98, d); if (o < 0.01) discard; gl_FragColor = vec4(c, o); }` }), max); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.count = 0;
  }
  begin(): void { this.n = 0; }
  add(x: number, y: number, z: number, size: number, d: { now: number; gold: number; done: number; smoke: number }, pulse: number): void { const i = this.n++; if (i >= this.mesh.instanceMatrix.count) return; this.mesh.setMatrixAt(i, this.M.makeScale(size, size, size).setPosition(x, y, z)); this.zone.setXYZ(i, d.gold, d.done, d.smoke); this.state.setXY(i, d.now, pulse); }
  end(): void { this.mesh.count = Math.min(this.n, this.mesh.instanceMatrix.count); this.mesh.visible = this.mesh.count > 0; this.mesh.instanceMatrix.needsUpdate = this.zone.needsUpdate = this.state.needsUpdate = true; }
}

/** Soft vapour. Everything warm in the room shares one pool. */
export class Steam {
  readonly mesh: THREE.InstancedMesh; private readonly bits: Array<{ x: number; y: number; z: number; vx: number; vy: number; t: number; life: number; size: number; a: number } | null>; private next = 0; private readonly M = new THREE.Matrix4(); private readonly alpha: THREE.InstancedBufferAttribute; private readonly r = new Rng(41);
  constructor(private readonly max = 90) {
    const g = new THREE.PlaneGeometry(1, 1); this.alpha = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); g.setAttribute('alpha', this.alpha); this.bits = Array(max).fill(null);
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: blobTexture() } }, vertexShader: `attribute float alpha; varying float vA; varying vec2 vU; varying vec3 vC; void main(){ vA = alpha; vU = uv; vC = instanceColor; ${BILL} }`, fragmentShader: 'uniform sampler2D map; varying float vA; varying vec2 vU; varying vec3 vC; void main(){ float k = texture2D(map, vU).a * vA; gl_FragColor = vec4(vC, k); }' }), max); this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12;
  }
  puff(x: number, y: number, z: number, size = 0.3, alpha = 0.3, color = '#fff2dd', up = 0.5, life = 1.5): void { const r = this.r, i = this.next; this.next = (i + 1) % this.max; this.bits[i] = { x: x + r.range(-0.08, 0.08), y, z: z + r.range(-0.05, 0.05), vx: r.range(-0.08, 0.08), vy: up * r.range(0.8, 1.2), t: 0, life: life * r.range(0.8, 1.2), size, a: alpha }; this.mesh.setColorAt(i, new THREE.Color(color)); this.mesh.instanceColor!.needsUpdate = true; }
  update(dt: number): void { for (let i = 0; i < this.max; i++) { const b = this.bits[i]; if (!b) { this.mesh.setMatrixAt(i, this.M.makeScale(0, 0, 0)); continue; } b.t += dt; const k = b.t / b.life; if (k >= 1) { this.bits[i] = null; continue; } b.x += (b.vx + Math.sin(b.t * 3 + i) * 0.06) * dt; b.y += b.vy * dt * (1 - k * 0.5); const s = b.size * (0.5 + k * 1.1); this.mesh.setMatrixAt(i, this.M.makeScale(s, s, s).setPosition(b.x, b.y, b.z)); this.alpha.setX(i, b.a * Math.min(1, k * 5) * (1 - k)); } this.mesh.instanceMatrix.needsUpdate = this.alpha.needsUpdate = true; }
}

/** Cartoon fire: fat glowing teardrops that never sit still. Add tongues each step; they are all one call. */
export class Flames {
  readonly mesh: THREE.InstancedMesh; private n = 0; private t = 0; private readonly M = new THREE.Matrix4(); private readonly C = new THREE.Color();
  constructor(private readonly max = 70) { const g = new THREE.LatheGeometry([[0, 0], [0.3, 0.1], [0.42, 0.32], [0.34, 0.6], [0.14, 0.92], [0, 1.15]].map(([x, y]) => new THREE.Vector2(x, y)), 9); this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), max); this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.mesh.frustumCulled = false; this.mesh.count = 0; }
  begin(dt: number): void { this.n = 0; this.t += dt; }
  private put(x: number, y: number, z: number, w: number, h: number, lean: number, c: string, power: number): void { const i = this.n; if (i >= this.max) return; this.n++; this.M.makeRotationZ(lean); this.M.scale(new THREE.Vector3(w, h, w)).setPosition(x, y, z); this.mesh.setMatrixAt(i, this.M); this.mesh.setColorAt(i, this.C.set(c).multiplyScalar(power)); }
  /** One tongue with a hot heart. */
  tongue(x: number, y: number, z: number, size: number, seed = 0, blue = false): void { const t = this.t * 11 + seed * 7.1, f = 0.8 + 0.28 * Math.sin(t) + 0.14 * Math.sin(t * 2.3), l = Math.sin(t * 0.7 + seed) * 0.22; this.put(x, y, z, size * 0.72, size * f, l, blue ? '#2f7cff' : '#ff3c05', blue ? 1.7 : 1.35); this.put(x, y + size * 0.02, z + size * 0.13, size * 0.42, size * f * 0.66, l, blue ? '#9fd2ff' : '#ffae12', blue ? 1.3 : 1.7); }
  ring(x: number, y: number, z: number, r: number, size: number, n: number, blue: boolean): void { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; this.put(x + Math.cos(a) * r, y, z + Math.sin(a) * r, size * 0.6, size * (0.85 + 0.25 * Math.sin(this.t * 17 + i * 2.1)), 0, blue ? '#2f7cff' : '#ff6a1a', 1.5); } }
  fire(x: number, y: number, z: number, k: number): void { for (let i = 0; i < 6; i++) { const a = i * 2.4; this.tongue(x + Math.cos(a) * 0.2 * k, y, z + Math.sin(a) * 0.13 * k, (0.34 + (i % 3) * 0.13) * k, i); } }
  end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor!.needsUpdate = true; }
}

/** Cream rings that say "here": under stations that can take what you hold, and under things to tap. */
export class Pads {
  readonly mesh: THREE.InstancedMesh; private n = 0; private t = 0; private readonly M = new THREE.Matrix4(); private readonly C = new THREE.Color();
  constructor(private readonly max = 16) { this.mesh = new THREE.InstancedMesh(ring(0.34, 0.028, 34, 6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial(), max); this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.mesh.frustumCulled = false; this.mesh.count = 0; }
  begin(dt: number): void { this.n = 0; this.t += dt; }
  add(x: number, y: number, z: number, size = 1, hot = false, sx = 1): void { if (this.n >= this.max) return; const s = size * (1 + Math.sin(this.t * 9) * (hot ? 0.03 : 0.06)) * (hot ? 1.14 : 1); this.M.makeScale(s * sx, s * (hot ? 1.6 : 1), s).setPosition(x, y, z); this.mesh.setMatrixAt(this.n, this.M); this.mesh.setColorAt(this.n++, this.C.set(hot ? P.lemon : P.cream).multiplyScalar(hot ? 2 : 1.25)); }
  end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor!.needsUpdate = true; }
}
export const ramp = (x: number, a: number, b: number): number => clamp((x - a) / (b - a));
