import { Rng } from '../../src/core/rng';
import { Bot, CLUMSY, type Skill } from '../../src/games/muscle/bot';
import { Sim, type Tune } from '../../src/games/muscle/sim';
import type { RoomId } from '../../src/games/muscle/layout';

export const TUNE: Tune = { moveSpeed: 1, enemyHealth: 1, aimSlowdown: 0.5 };
/** Play one whole raid without graphics. */
export function run(seed: number, o: { help?: boolean; start?: RoomId; skill?: Skill; tune?: Tune; limit?: number } = {}) {
  const sim = new Sim(new Rng(seed), o.help ?? false, o.start ?? 0), bot = new Bot(new Rng(seed * 31 + 7), o.skill ?? CLUMSY), tune = o.tune ?? TUNE, by: string[] = [], times = [0, 0, 0, 0]; let n = 0;
  while (!sim.over && n++ < (o.limit ?? 720) * 60) { sim.step(bot.step(sim), tune); times[sim.room] += 1 / 60; for (const e of sim.events) if (e.t === 'hurt') by.push(e.by); }
  return { won: sim.over === 'win', over: sim.over, room: sim.room, time: sim.stats.time, by, times, sim };
}
