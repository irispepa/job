import * as THREE from 'three';
import { col } from './palette';
import type { Stage } from '../core/stage';

export interface Mood {
  /** Main light: gives form and the only real shadow. */
  key: string; keyPower: number; keyFrom: [number, number, number];
  /** Ambient from above and below, for moving things. Scenery bakes its own. */
  sky: string; ground: string; fill: number;
  haze: string; hazeNear: number; hazeFar: number;
  /** Half-width in metres covered by the shadow map. */
  shadowSize: number; environment?: number; background?: string;
}

/** The single lighting rig. Every scene uses this, with a different mood. */
export class LightRig {
  readonly key: THREE.DirectionalLight; readonly fill: THREE.HemisphereLight;
  private readonly offset: THREE.Vector3;
  constructor(private readonly scene: THREE.Scene, stage: Stage, readonly mood: Mood, mapSize = 1024) {
    scene.environment = stage.environment; scene.environmentIntensity = mood.environment ?? 0.55;
    scene.background = col(mood.background ?? mood.haze).clone(); scene.fog = new THREE.Fog(mood.haze, mood.hazeNear, mood.hazeFar);
    this.key = new THREE.DirectionalLight(mood.key, mood.keyPower); this.offset = new THREE.Vector3(...mood.keyFrom);
    this.key.castShadow = true; const s = this.key.shadow, n = mood.shadowSize;
    s.mapSize.set(mapSize, mapSize); s.bias = -0.0006; s.normalBias = 0.035; s.radius = 3.5;
    Object.assign(s.camera, { left: -n, right: n, top: n, bottom: -n, near: 0.5, far: this.offset.length() * 2 + n }); s.camera.updateProjectionMatrix();
    this.fill = new THREE.HemisphereLight(mood.sky, mood.ground, mood.fill);
    scene.add(this.key, this.key.target, this.fill); this.follow(0, 0, 0);
  }
  /** Keep the shadow where the action is. Snaps to whole texels so edges never crawl. */
  follow(x: number, y: number, z: number): void {
    const step = (this.mood.shadowSize * 2) / this.key.shadow.mapSize.x * 4, q = (v: number) => Math.round(v / step) * step;
    this.key.target.position.set(q(x), q(y), q(z)); this.key.position.copy(this.key.target.position).add(this.offset);
  }
  dispose(): void { this.key.shadow.dispose(); this.scene.remove(this.key, this.key.target, this.fill); }
}
