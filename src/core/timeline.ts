import { ease, type Ease } from './math';

interface Job { t: number; dur: number; ease: Ease; run: (k: number) => void; done?: () => void; group: string }

/** Tweens, delays and scripted sequences on game time. One per scene; cleared on unmount. */
export class Timeline {
  private jobs: Job[] = [];

  tween(dur: number, run: (k: number) => void, e: Ease = ease.out, done?: () => void, group = ''): void {
    this.jobs.push({ t: 0, dur: Math.max(dur, 1e-4), ease: e, run, done, group });
  }
  after(delay: number, fn: () => void, group = ''): void {
    this.jobs.push({ t: 0, dur: Math.max(delay, 1e-4), ease: ease.linear, run: () => {}, done: fn, group });
  }
  wait(seconds: number, group = ''): Promise<void> { return new Promise((r) => this.after(seconds, r, group)); }
  play(dur: number, run: (k: number) => void, e: Ease = ease.out, group = ''): Promise<void> {
    return new Promise((r) => this.tween(dur, run, e, r, group));
  }
  cancel(group: string): void { this.jobs = this.jobs.filter((j) => j.group !== group); }
  clear(): void { this.jobs = []; }
  get busy(): boolean { return this.jobs.length > 0; }

  update(dt: number): void {
    const now = this.jobs;
    const ended: Job[] = [];
    for (const j of now) {
      j.t += dt;
      j.run(j.ease(Math.min(j.t / j.dur, 1)));
      if (j.t >= j.dur) ended.push(j);
    }
    if (!ended.length) return;
    this.jobs = this.jobs.filter((j) => !ended.includes(j));
    for (const j of ended) j.done?.();
  }
}
