import { Rng } from '../../core/rng';
import { clamp } from '../../core/math';
import { CRUISE, type Controls, type Sim } from './sim';
import { spec } from './things';

/** Plays like a thumb: sees a little way ahead, reacts late, and aims badly. `skill` runs from 0 (first go) to 1 (showing off). */
export class Thumb {
  private readonly rng: Rng; private look = 0; private queue: Array<{ at: number; c: Controls }> = []; private now: Controls = { steer: 0, drift: false }; private wander = 0; private plan = 0; private hold = 0; private dreaming = 0;
  constructor(seed: number, readonly skill = 0.5) { this.rng = new Rng(seed * 7 + 3); }
  think(sim: Sim, dt: number): Controls {
    const t = sim.time; if ((this.look -= dt) <= 0) { this.look = this.rng.range(0.1, 0.24); this.queue.push({ at: t + this.rng.range(0.16, 0.34) - this.skill * 0.07, c: this.decide(sim) }); } while (this.queue.length && this.queue[0].at <= t) this.now = this.queue.shift()!.c; return this.now;
  }
  private decide(sim: Sim): Controls {
    const v = sim.van, P = sim.path, f = P.at(v.s + 6), mouth = v.road === 0 && sim.map.cuts.some((c, i) => sim.open(i) && v.s > c.a - 22 && v.s < c.a + 6 && (c.gate || (c.id.length + sim.things.length) % 2 === 0)), sharp = mouth ? 0 : P.at(v.s + 10).k, err = 1 - this.skill; this.wander += this.rng.range(-1, 1) * err * 1.3; this.wander = clamp(this.wander, -3.4, 3.4); if (this.rng.chance(0.05 * err)) this.dreaming = this.rng.int(3, 8); if (this.dreaming-- > 0) return { steer: clamp(this.now.steer * 0.7 + this.rng.range(-0.3, 0.3) * err, -1, 1), drift: this.now.drift };
    const lanes: number[] = [], reach = f.road + 1; for (let d = -reach; d <= reach; d += 1.5) lanes.push(d); let best = 0, top = -Infinity;
    for (const d of lanes) { let q = -Math.abs(d - v.d) * 0.16 - Math.abs(d) * 0.05 - Math.abs(d - this.plan) * 0.1; for (const o of sim.around(0, v.v * 1.25)) { if (o.hit || o.s < v.s + 1) continue; const S = spec(o.kind), off = Math.abs(o.d - d), near = 1 - (o.s - v.s) / (v.v * 1.5); if (S.solid) { if (off < S.r + 1.9) q -= 9 * (0.4 + near); } else if (o.kind === 'stand') { if (off < 2) q += 5; } else if (o.kind !== 'ped' && off < S.r + 1) q += 0.7; }
      if (v.road === 0) for (const c of sim.cars) { if (c.hit || !c.awake) continue; const ds = c.s - v.s, close = CRUISE - c.v * c.dir; if (ds > 0 && ds / close < 1.7 && Math.abs(c.d - d) < 2.9) q -= 8; } if (q > top) { top = q; best = d; } }
    this.plan = best; const go = best + this.wander, steer = clamp((go - v.d) * 0.16 - v.rel * 0.5 + this.rng.range(-0.22, 0.22) * err + sharp * 7, -1, 1);
    if (this.hold > 0) { this.hold--; return { steer, drift: true }; } const bend = Math.abs(sharp) > 0.016, close = sim.gap < 7; if ((bend && this.rng.chance(0.12 + this.skill * 0.5)) || (close && this.rng.chance(0.14 + this.skill * 0.3)) || this.rng.chance(0.012)) this.hold = this.rng.int(3, 9); return { steer, drift: false };
  }
}
/** Play one chase to the end. */
export function playChase(sim: Sim, thumb: Thumb, limit = 240): { won: boolean; time: number } { while (sim.state === 'run' && sim.time < limit) { sim.step(1 / 60, thumb.think(sim, 1 / 60)); sim.events.length = 0; } return { won: sim.state === 'won', time: sim.time }; }
