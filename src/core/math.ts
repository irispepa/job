export const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const invLerp = (a: number, b: number, x: number): number => clamp((x - a) / (b - a));
export const remap = (x: number, a: number, b: number, c: number, d: number): number => lerp(c, d, invLerp(a, b, x));
/** Frame-rate independent smoothing. `rate` is roughly 1/seconds. */
export const damp = (a: number, b: number, rate: number, dt: number): number => lerp(a, b, 1 - Math.exp(-rate * dt));
export const smooth = (t: number): number => { const x = clamp(t); return x * x * (3 - 2 * x); };
export const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export const dampAngle = (a: number, b: number, rate: number, dt: number): number => a + wrapAngle(b - a) * (1 - Math.exp(-rate * dt));
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export type Ease = (t: number) => number;
export const ease = {
  linear: (t: number) => t,
  in: (t: number) => t * t * t,
  out: (t: number) => 1 - (1 - t) ** 3,
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  /** Overshoots then settles. */
  back: (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  /** Winds up backwards before going. */
  anticipate: (t: number) => 2.7 * t * t * t - 1.7 * t * t,
  elastic: (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
  bounce: (t: number) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
} satisfies Record<string, Ease>;

/** A damped spring. Used for anything that should wobble and settle. */
export class Spring {
  v = 0;
  constructor(public x = 0, public target = 0, public stiffness = 220, public damping = 14) {}
  kick(velocity: number): void { this.v += velocity; }
  step(dt: number): number {
    const h = dt / 2;
    for (let i = 0; i < 2; i++) {
      this.v += ((this.target - this.x) * this.stiffness - this.v * this.damping) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  snap(x: number): void { this.x = this.target = x; this.v = 0; }
}
