import * as THREE from 'three';
import { createEnvironment } from '../kit/environment';

/** Per-scene finishing look. Scenes set these; they never build their own post chain. */
export interface Look {
  exposure: number; bloom: number; bloomThreshold: number; vignette: number; saturation: number; contrast: number;
  /** Multiplied into dark and bright tones. Gives each place its own mood from one palette. */
  shadowTint: THREE.Color; lightTint: THREE.Color;
}
export const defaultLook = (): Look => ({
  exposure: 1, bloom: 0.5, bloomThreshold: 1.5, vignette: 0.32, saturation: 1.06, contrast: 1.04,
  shadowTint: new THREE.Color(0.93, 0.95, 1.1), lightTint: new THREE.Color(1.03, 1.0, 0.95),
});

const FULL_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LEVELS = 4;
const MAX_PIXEL_RATIO = 2;

const DOWN = /* glsl */ `
  uniform sampler2D tex; uniform vec2 texel; uniform float threshold; uniform bool first; varying vec2 vUv;
  vec3 take(vec2 o){
    vec3 c = min(texture2D(tex, vUv + o * texel).rgb, vec3(24.0));
    if (first) { float l = max(c.r, max(c.g, c.b)); c *= max(l - threshold, 0.0) / max(l, 1e-4); }
    return c;
  }
  void main(){
    vec3 c = take(vec2(0.0)) * 4.0 + take(vec2(-1.0)) + take(vec2(1.0)) + take(vec2(1.0,-1.0)) + take(vec2(-1.0,1.0));
    gl_FragColor = vec4(c / 8.0, 1.0);
  }`;
const UP = /* glsl */ `
  uniform sampler2D tex; uniform vec2 texel; varying vec2 vUv;
  void main(){
    vec3 c = vec3(0.0);
    c += texture2D(tex, vUv + texel * vec2(-2.0, 0.0)).rgb + texture2D(tex, vUv + texel * vec2(2.0, 0.0)).rgb;
    c += texture2D(tex, vUv + texel * vec2(0.0, -2.0)).rgb + texture2D(tex, vUv + texel * vec2(0.0, 2.0)).rgb;
    c += 2.0 * (texture2D(tex, vUv + texel).rgb + texture2D(tex, vUv - texel).rgb);
    c += 2.0 * (texture2D(tex, vUv + texel * vec2(1.0,-1.0)).rgb + texture2D(tex, vUv + texel * vec2(-1.0,1.0)).rgb);
    gl_FragColor = vec4(c / 12.0, 1.0);
  }`;
const FINAL = /* glsl */ `
  uniform sampler2D tex, glow; uniform float exposure, bloom, vignette, saturation, contrast, flash, aspect, time;
  uniform vec3 shadowTint, lightTint, flashColor; varying vec2 vUv;
  // Khronos neutral curve: keeps candy colours saturated where ACES would grey them.
  vec3 tone(vec3 c){
    float start = 0.76, desat = 0.15;
    float x = min(c.r, min(c.g, c.b)); float off = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= off;
    float peak = max(c.r, max(c.g, c.b)); if (peak < start) return c;
    float d = 1.0 - start; float np = 1.0 - d * d / (peak + d - start); c *= np / peak;
    return mix(c, vec3(np), 1.0 - 1.0 / (desat * (peak - np) + 1.0));
  }
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main(){
    vec3 c = max(texture2D(tex, vUv).rgb, vec3(0.0)) + texture2D(glow, vUv).rgb * bloom;
    c = tone(c * exposure);
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c *= mix(shadowTint, lightTint, smoothstep(0.0, 0.65, l));
    c = mix(vec3(l), c, saturation);
    c = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
    c = (c - 0.5) * contrast + 0.5;
    vec2 q = (vUv - 0.5) * vec2(min(aspect, 1.9) / 1.6, 1.0);
    c *= 1.0 - vignette * smoothstep(0.25, 0.95, length(q));
    c = mix(c, flashColor, flash);
    c += (hash(gl_FragCoord.xy + time) - 0.5) / 128.0;
    gl_FragColor = vec4(c, 1.0);
  }`;

/** Owns the one canvas and the one renderer. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly environment: THREE.Texture;
  look = defaultLook();
  width = 1; height = 1;
  /** Full-screen colour flash, 0 to 1. Driven by Feel. */
  flash = 0;
  readonly flashColor = new THREE.Color('#fff6e0');
  private target!: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly down = this.pass(DOWN, { tex: null, texel: new THREE.Vector2(), threshold: 1, first: false });
  private readonly up = this.pass(UP, { tex: null, texel: new THREE.Vector2() }, true);
  private readonly final = this.pass(FINAL, {
    tex: null, glow: null, exposure: 1, bloom: 0, vignette: 0, saturation: 1, contrast: 1, flash: 0, aspect: 2, time: 0,
    shadowTint: new THREE.Color(), lightTint: new THREE.Color(), flashColor: this.flashColor,
  });
  private resizeListeners = new Set<() => void>();
  private frame = 0;
  /** Counters for the whole last frame, including shadows. */
  stats = { calls: 0, triangles: 0 };

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.info.autoReset = false;
    this.quad.frustumCulled = false;
    this.environment = createEnvironment(this.renderer);
    this.resize();
  }

  private pass(fragmentShader: string, values: Record<string, unknown>, additive = false): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      vertexShader: FULL_VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NoBlending, transparent: additive,
      uniforms: Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value }])),
    });
  }

  get pixelRatio(): number { return Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO); }
  get aspect(): number { return this.width / this.height; }
  onResize(fn: () => void): () => void { this.resizeListeners.add(fn); return () => this.resizeListeners.delete(fn); }

  resize(): void {
    const box = this.canvas.parentElement!.getBoundingClientRect();
    const w = Math.max(2, Math.round(box.width)), h = Math.max(2, Math.round(box.height));
    if (w === this.width && h === this.height && this.target) return;
    this.width = w; this.height = h;
    const pw = Math.round(w * this.pixelRatio), ph = Math.round(h * this.pixelRatio);
    this.renderer.setSize(pw, ph, false);
    this.target?.dispose(); this.mips.forEach((m) => m.dispose());
    this.target = new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, samples: 4 });
    this.mips = Array.from({ length: LEVELS }, (_, i) =>
      new THREE.WebGLRenderTarget(Math.max(1, pw >> (i + 1)), Math.max(1, ph >> (i + 1)), { type: THREE.HalfFloatType, depthBuffer: false }));
    for (const fn of this.resizeListeners) fn();
  }

  private blit(material: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
    this.quad.material = material;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.quad, this.quadCam);
  }

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    const r = this.renderer, L = this.look;
    r.info.reset();
    r.setRenderTarget(this.target);
    r.render(scene, camera);
    this.stats = { calls: r.info.render.calls, triangles: r.info.render.triangles };
    const shadowAuto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    const autoClear = r.autoClear; r.autoClear = false;
    if (L.bloom > 0) {
      let src = this.target;
      this.mips.forEach((m, i) => {
        const u = this.down.uniforms;
        u.tex.value = src.texture; u.texel.value.set(1 / src.width, 1 / src.height); u.threshold.value = L.bloomThreshold; u.first.value = i === 0;
        this.blit(this.down, m); src = m;
      });
      for (let i = LEVELS - 1; i > 0; i--) {
        const s = this.mips[i];
        this.up.uniforms.tex.value = s.texture; this.up.uniforms.texel.value.set(0.5 / s.width, 0.5 / s.height);
        this.blit(this.up, this.mips[i - 1]);
      }
    }
    const f = this.final.uniforms;
    f.tex.value = this.target.texture; f.glow.value = this.mips[0].texture;
    f.exposure.value = L.exposure; f.bloom.value = L.bloom; f.vignette.value = L.vignette; f.saturation.value = L.saturation; f.contrast.value = L.contrast;
    f.shadowTint.value.copy(L.shadowTint); f.lightTint.value.copy(L.lightTint);
    f.flash.value = this.flash; f.aspect.value = this.aspect; f.time.value = this.frame++ % 64;
    this.blit(this.final, null);
    r.autoClear = autoClear; r.shadowMap.autoUpdate = shadowAuto;
  }

  /** Compile every shader in the scene before it is shown, so play never hitches. */
  async compile(scene: THREE.Scene, camera: THREE.Camera): Promise<void> {
    this.renderer.setRenderTarget(this.target);
    await this.renderer.compileAsync(scene, camera);
    this.render(scene, camera);
  }

  /** Render a scene to a small image. Used for portraits and shop thumbnails. */
  snapshot(scene: THREE.Scene, camera: THREE.Camera, w: number, h: number): string {
    const r = this.renderer;
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    const out = new THREE.WebGLRenderTarget(w, h);
    const keep = new THREE.Color(); r.getClearColor(keep); const alpha = r.getClearAlpha();
    r.setClearColor(0x000000, 0); r.setRenderTarget(rt); r.clear(); r.render(scene, camera);
    const copy = this.snapPass; copy.uniforms.tex.value = rt.texture;
    this.blit(copy, out);
    const px = new Uint8Array(w * h * 4);
    r.readRenderTargetPixels(out, 0, 0, w, h, px);
    r.setRenderTarget(null); r.setClearColor(keep, alpha); rt.dispose(); out.dispose();
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d')!; const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    g.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  }
  private readonly snapPass = this.pass(/* glsl */ `uniform sampler2D tex; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tex, vUv); vec3 k = c.a > 0.0 ? c.rgb / c.a : vec3(0.0); k = min(k * 1.05, vec3(1.0)); gl_FragColor = vec4(pow(k, vec3(1.0 / 2.2)), c.a); }`, { tex: null });
}

/** Free a whole scene. Anything marked `userData.shared` belongs to the kit and survives. */
export function disposeTree(root: THREE.Object3D): void {
  const done = new Set<object>();
  const drop = (x: { dispose(): void; userData?: Record<string, unknown> } | null | undefined): void => {
    if (!x || done.has(x) || x.userData?.shared) return;
    done.add(x); x.dispose();
  };
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) drop(m.geometry);
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) drop((o as THREE.SkinnedMesh).skeleton);
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
    const l = o as THREE.DirectionalLight; if (l.isLight && l.shadow) l.shadow.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
      if (mat.userData.shared) continue;
      for (const v of Object.values(mat)) if ((v as THREE.Texture)?.isTexture) drop(v as THREE.Texture);
      const u = (mat as THREE.ShaderMaterial).uniforms;
      if (u) for (const v of Object.values(u)) if ((v?.value as THREE.Texture)?.isTexture) drop(v.value as THREE.Texture);
      drop(mat);
    }
  });
  root.clear();
}
