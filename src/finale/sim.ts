import { clamp, smooth } from '../core/math';
import { COMBINATION } from '../core/combination';

/** The dial has 50 marks, so each number is five marks apart. */
export const MARKS = 50, PER_DIGIT = MARKS / 10;
export const TARGETS: readonly number[] = [...COMBINATION].map(Number);

export const TUNE = {
  /** Marks either side of the number where the dial starts leaning toward it. */
  magnet: 3.2,
  /** Close enough to count, in marks. */
  close: 0.75,
  /** Seconds it must rest there. */
  hold: 0.34,
  /** Seconds the safe spends celebrating each number. */
  locked: 1.15,
  /** Seconds before the arrow shows, and before somebody helps. */
  hint: 3.2, nudge: 13, nudgeBusy: 26,
  friction: 1.9, spring: 95, damp: 15,
} as const;

export type DialEvent =
  | { kind: 'tick'; /** Every fifth mark has a number on it. */ major: boolean; speed: number }
  | { kind: 'close' } | { kind: 'hint' } | { kind: 'nudge' }
  | { kind: 'lock'; index: number; last: boolean }
  | { kind: 'next'; index: number };

/** Shortest way round, in marks: positive raises the number under the pointer. */
export const gap = (from: number, to: number): number => { const d = (((to - from) % MARKS) + MARKS) % MARKS; return d > MARKS / 2 ? d - MARKS : d; };
/** Near its number the dial sticks, a bit, so a loose thumb still lands on it. Never stalls or jumps. */
export const lean = (e: number, width: number = TUNE.magnet): number => { const x = Math.abs(e) / width; return x >= 1 ? 0 : e * (1 - smooth(x)); };

/** A safe dial that wants you to succeed. Pure: no drawing, no sound. `reading` is the mark under the pointer. */
export class Dial {
  reading = 27; vel = 0; held = false; index = 0; phase: 'turn' | 'locked' | 'done' = 'turn';
  /** Seconds spent on this number, and since the dial last moved. */
  spent = 0; still = 0; rest = 0; nudging = false; hinted = false;
  readonly events: DialEvent[] = [];
  private finger = 27; private pull = 0; private speed = 0; private lockLeft = 0; private near = false;

  get target(): number { return TARGETS[Math.min(this.index, TARGETS.length - 1)]; }
  get targetMark(): number { return this.target * PER_DIGIT; }
  get error(): number { return gap(this.reading, this.targetMark); }
  /** 0 to 1: how settled it is on the number. */
  get settle(): number { return this.phase === 'turn' ? clamp(this.rest / TUNE.hold) : 1; }

  grab(): void { if (this.phase === 'done') return; this.held = true; this.finger = this.reading - this.bias(); this.vel = 0; this.speed = 0; }
  /** Thumb moved this many marks since the last step. */
  drag(marks: number): void { if (this.held) this.pull += marks; }
  release(): void { if (!this.held) return; this.held = false; this.vel = clamp(this.speed, -90, 90); this.pull = 0; }
  /** Undo the lean so picking the dial up never makes it hop. */
  private bias(): number { let lo: number = -TUNE.magnet, hi: number = TUNE.magnet; const want = this.error; if (Math.abs(want) >= TUNE.magnet) return 0; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (m - lean(m) < want) lo = m; else hi = m; } const e = (lo + hi) / 2; return e - want; }

  step(dt: number): void {
    const before = this.reading;
    if (this.phase === 'locked') {
      this.reading += this.error * (1 - Math.exp(-30 * dt)); this.pull = 0; this.vel = 0;
      if ((this.lockLeft -= dt) <= 0) this.advance(); else if (this.held) this.finger = this.reading;
      return;
    }
    if (this.phase === 'done') return;
    this.spent += dt;
    if (!this.hinted && this.spent > TUNE.hint) { this.hinted = true; this.events.push({ kind: 'hint' }); }
    if (!this.nudging && (this.spent > TUNE.nudgeBusy || (this.spent > TUNE.nudge && this.still > 0.7))) { this.nudging = true; this.events.push({ kind: 'nudge' }); }
    if (this.nudging) { // somebody else's hand is on it now
      const e = this.error, go = Math.sign(e) * Math.min(17, 2.5 + Math.abs(e) * 5); this.vel += (go - this.vel) * (1 - Math.exp(-7 * dt)); this.reading += Math.abs(e) < 0.04 ? e : this.vel * dt; this.pull = 0;
    } else if (this.held) {
      const d = clamp(this.pull, -9, 9); this.pull = 0; this.finger += d; this.speed += (d / dt - this.speed) * 0.35;
      this.reading = this.finger + lean(gap(this.finger, this.targetMark)); this.vel = this.speed;
    } else {
      const e = this.error, pulled = Math.abs(e) < 3.6 && Math.abs(this.vel) < 34;
      if (pulled) this.vel += (e * TUNE.spring - this.vel * TUNE.damp) * dt;
      else { this.vel *= Math.exp(-TUNE.friction * dt); this.vel -= Math.sign(this.vel) * Math.min(Math.abs(this.vel), 9 * dt); if (Math.abs(this.vel) < 1.5) { const r = Math.round(this.reading) - this.reading; this.vel = 0; this.reading += r * (1 - Math.exp(-14 * dt)); } }
      this.reading += this.vel * dt;
    }
    this.ticks(before); const moved = Math.abs(this.reading - before) / dt; this.still = moved > 2 ? 0 : this.still + dt;
    const on = Math.abs(this.error) < TUNE.close; if (on && !this.near) this.events.push({ kind: 'close' }); this.near = on;
    this.rest = on && moved < 26 ? this.rest + dt : 0; if (this.rest >= TUNE.hold) this.lock();
  }
  private ticks(before: number): void {
    const a = Math.floor(before), b = Math.floor(this.reading), n = Math.abs(b - a); if (!n) return;
    // A fast spin crosses several marks in one step; one sound is enough, two if a number went by.
    let major = false; for (let m = Math.min(a, b) + 1; m <= Math.max(a, b); m++) if (((m % PER_DIGIT) + PER_DIGIT) % PER_DIGIT === 0) major = true;
    this.events.push({ kind: 'tick', major, speed: Math.abs(this.vel) });
  }
  private lock(): void { this.phase = 'locked'; this.lockLeft = TUNE.locked; this.nudging = false; this.vel = 0; this.events.push({ kind: 'lock', index: this.index, last: this.index === TARGETS.length - 1 }); }
  private advance(): void {
    if (this.index >= TARGETS.length - 1) { this.phase = 'done'; this.held = false; return; }
    this.index++; this.phase = 'turn'; this.spent = this.still = this.rest = 0; this.hinted = this.near = false; this.finger = this.reading; this.events.push({ kind: 'next', index: this.index });
  }
  /** Skip ahead, for tests and jumps. */
  jump(index: number): void { this.index = clamp(Math.round(index), 0, TARGETS.length - 1); this.phase = 'turn'; this.spent = this.still = this.rest = this.vel = 0; this.hinted = this.near = this.nudging = false; this.finger = this.reading; }
  drain(): DialEvent[] { return this.events.splice(0); }
}

export const HEAVE = { stages: 3, /** Thumb travel per heave, in radians. */ travel: 2.5, strain: 0.75, give: 2.35, nudge: 9 } as const;
export type WheelEvent = { kind: 'creak'; effort: number } | { kind: 'heave'; stage: number; last: boolean } | { kind: 'hint' } | { kind: 'nudge' };
/** The big wheel. Each heave strains, strains, then gives way all at once. */
export class Wheel {
  stage = 0; effort = 0; angle = 0; held = false; done = false; idle = 0; nudging = false; readonly events: WheelEvent[] = [];
  private dir = 0; private base = 0; private vel = 0; private stuck = 0; private mark = 0; private pull = 0; private hinted = false;
  grab(): void { this.held = true; } release(): void { this.held = false; this.pull = 0; }
  drag(rad: number): void { if (this.held) this.pull += rad; }
  step(dt: number): void {
    if (this.done) { this.settle(dt); return; }
    this.stuck = Math.max(0, this.stuck - dt); let d = clamp(this.pull, -0.5, 0.5); this.pull = 0; this.idle = Math.abs(d) > 0.004 ? 0 : this.idle + dt;
    if (!this.hinted && this.idle > 2.4) { this.hinted = true; this.events.push({ kind: 'hint' }); } if (!this.nudging && this.idle > HEAVE.nudge) { this.nudging = true; this.events.push({ kind: 'nudge' }); }
    if (this.nudging) d = 2.6 * dt * (this.dir || 1);
    if (d && !this.dir) this.dir = Math.sign(d); // either way round will do
    if (!this.stuck) { const fwd = d * this.dir; this.effort = clamp(this.effort + (fwd > 0 ? fwd : fwd * 0.25) / HEAVE.travel - (this.held || this.nudging ? 0 : 0.12 * dt), 0, 1); }
    const n = Math.floor(this.effort * 7); if (n > this.mark) this.events.push({ kind: 'creak', effort: this.effort }); this.mark = n;
    if (this.effort >= 1) { this.base += HEAVE.strain + HEAVE.give; this.effort = 0; this.mark = 0; this.stage++; this.stuck = 0.5; this.vel += 13; this.done = this.stage >= HEAVE.stages; this.nudging = this.nudging && !this.done; this.events.push({ kind: 'heave', stage: this.stage, last: this.done }); }
    this.settle(dt);
  }
  /** Thumb leads, iron follows. */
  private settle(dt: number): void { const e = this.effort, goal = this.base + HEAVE.strain * (1 - (1 - e) ** 2); for (let i = 0; i < 2; i++) { this.vel += ((goal - this.turned) * 150 - this.vel * 15) * (dt / 2); this.turned += this.vel * (dt / 2); } this.angle = this.turned * (this.dir || 1); }
  private turned = 0;
  /** Overall progress, 0 to 1. */
  get progress(): number { return clamp((this.stage + this.effort) / HEAVE.stages); }
  drain(): WheelEvent[] { return this.events.splice(0); }
}

/** How far round a thumb went, given where it was and is. 1:1 on the dial; anywhere further out behaves like the rim. */
export function swept(x0: number, y0: number, x1: number, y1: number, rim: number): number {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, r = Math.max(Math.hypot(mx, my), 1), cross = (mx * (y1 - y0) - my * (x1 - x0)) / r;
  return cross / clamp(r, rim * 0.42, rim * 1.12);
}
