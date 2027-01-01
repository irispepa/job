import { Rng } from '../../src/core/rng';
import { Bot, CLUMSY, type Skill } from '../../src/games/insideman/bot';
import { SHIFT_COUNT, Sim } from '../../src/games/insideman/sim';

/** Work a whole night without graphics, from any shift, with no second chances. */
export function run(seed: number, o: { help?: boolean; start?: number; skill?: Skill; timers?: number } = {}) {
  const rng = new Rng(seed), tune = { kitchenTimers: o.timers ?? 1 }; let sim!: Sim; const per: number[] = [], all: Array<{ why: string; recipe: string | null }> = [];
  for (let shift = o.start ?? 0; shift < SHIFT_COUNT; shift++) {
    sim = new Sim(rng.fork(), shift, o.help ?? false, sim?.stats); const bot = new Bot(rng.fork(), o.skill ?? CLUMSY); let n = 0;
    while (!sim.over && n++ < 60 * 300) { const t = bot.step(sim, 1 / 60); sim.events = []; if (t) sim.tap(t); sim.step(1 / 60, tune); }
    per.push(sim.violations); all.push(...sim.history); if (sim.over !== 'shift') break;
  }
  return { won: sim.over === 'win', over: sim.over, shift: sim.shift, per, all, stats: sim.stats };
}
