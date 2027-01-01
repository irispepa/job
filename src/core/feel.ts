import * as THREE from 'three';
import { Spring } from './math';
import type { Stage } from './stage';

const noise = (t: number, seed: number): number => {
  const i = Math.floor(t), f = t - i, h = (n: number) => { const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f);
};

/** Impact kit: freeze frames, camera kick, shake, lens punch and flash. Use it, never hand-roll it. */
export class Feel {
  freezeFrames = 0;
  private trauma = 0; private time = 0;
  private pitch = new Spring(0, 0, 190, 15); private yaw = new Spring(0, 0, 190, 15); private roll = new Spring(0, 0, 150, 11);
  private push = new Spring(0, 0, 170, 14); private lens = new Spring(0, 0, 150, 14);
  private flashLevel = 0; private flashFade = 8;
  private savedPos = new THREE.Vector3(); private savedRot = new THREE.Quaternion(); private savedFov = 0;
  private readonly e = new THREE.Euler(); private readonly q = new THREE.Quaternion(); private readonly v = new THREE.Vector3();
  /** World-size of the scene, so a kick reads the same in a tiny diorama and a big city. */
  scale = 1;

  constructor(private readonly stage: Stage, private readonly strength: () => number = () => 1) {}

  /** Hold the game still for 3 to 6 frames on a hit. Longest request wins. */
  freeze(frames: number): void { this.freezeFrames = Math.max(this.freezeFrames, frames); }
  shake(amount: number): void { this.trauma = Math.min(1, this.trauma + amount); }
  /** Jolt the camera: pitch and yaw in degrees, back in metres. It springs home. */
  kick(pitch: number, yaw = 0, back = 0, roll = 0): void {
    const k = Math.PI / 180;
    this.pitch.kick(pitch * k * 22); this.yaw.kick(yaw * k * 22); this.roll.kick(roll * k * 18); this.push.kick(back * 20);
  }
  /** Positive widens the lens briefly. Degrees. */
  punch(degrees: number): void { this.lens.kick(degrees * 18); }
  flash(strength = 0.7, color = '#fff6e0', fade = 8): void { this.flashLevel = Math.max(this.flashLevel, strength); this.flashFade = fade; this.stage.flashColor.set(color).convertLinearToSRGB(); }
  /** The full recipe for a big moment. Size 1 is a robot being flattened. */
  impact(size = 1, direction = 0): void {
    this.freeze(Math.round(3 + 3 * Math.min(size, 1)));
    this.shake(0.45 * size); this.kick(-2.4 * size, direction * 1.6 * size, 0.12 * size, direction * 1.2 * size); this.punch(-3.5 * size);
  }
  reset(): void {
    this.freezeFrames = 0; this.trauma = 0; this.flashLevel = 0; this.stage.flash = 0; this.scale = 1;
    for (const s of [this.pitch, this.yaw, this.roll, this.push, this.lens]) s.snap(0);
  }

  step(dt: number): void {
    this.time += dt;
    this.trauma = Math.max(0, this.trauma - 1.5 * dt);
    for (const s of [this.pitch, this.yaw, this.roll, this.push, this.lens]) s.step(dt);
    this.flashLevel = this.flashLevel < 0.004 ? 0 : this.flashLevel * Math.exp(-this.flashFade * dt);
    this.stage.flash = this.flashLevel;
  }
  /** Called around rendering only, so games always see their own clean camera. */
  apply(cam: THREE.Camera): void {
    this.savedPos.copy(cam.position); this.savedRot.copy(cam.quaternion);
    const a = this.strength(), s = this.trauma * this.trauma * a, t = this.time * 24;
    this.e.set(this.pitch.x * a + noise(t, 1) * 0.045 * s, this.yaw.x * a + noise(t, 2) * 0.045 * s, this.roll.x * a + noise(t, 3) * 0.06 * s);
    cam.quaternion.multiply(this.q.setFromEuler(this.e));
    this.v.set(noise(t, 4) * 0.12 * s, noise(t, 5) * 0.12 * s, this.push.x * a).multiplyScalar(this.scale).applyQuaternion(cam.quaternion);
    cam.position.add(this.v);
    const p = cam as THREE.PerspectiveCamera;
    if (p.isPerspectiveCamera) { this.savedFov = p.fov; if (Math.abs(this.lens.x * a) > 0.01) { p.fov += this.lens.x * a; p.updateProjectionMatrix(); } }
    cam.updateMatrixWorld();
  }
  restore(cam: THREE.Camera): void {
    cam.position.copy(this.savedPos); cam.quaternion.copy(this.savedRot);
    const p = cam as THREE.PerspectiveCamera;
    if (p.isPerspectiveCamera && p.fov !== this.savedFov) { p.fov = this.savedFov; p.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }
}
