import type { Rng } from '../../core/rng';
import { COOKERS, MENU, SLOTS, type Spot } from './layout';
import type { Sim } from './sim';

/** A thumb of limited speed: seconds between taps, how long it takes to notice things, and how often it goes wrong. */
export interface Skill { gap: [number, number]; notice: number; slip: number; greedy: number; /** How much each extra thing going on slows noticing. */ load: number }
export const CLUMSY: Skill = { gap: [0.8, 1.7], notice: 1.6, slip: 0.12, greedy: 0.35, load: 0.3 }, TIDY: Skill = { gap: [0.28, 0.45], notice: 0.3, slip: 0, greedy: 0, load: 0.05 };

/** Plays the kitchen one tap at a time, seeing only what a player can see. */
export class Bot {
  private wait = 1; private seen = new Map<string, number>();
  constructor(private readonly rng: Rng, private readonly skill: Skill = CLUMSY) {}
  /** What to tap this step, if anything. */
  step(sim: Sim, dt: number): Spot | 'rat' | null {
    const list = this.wishes(sim), live = new Set(list.map((w) => w.key)); for (const k of [...this.seen.keys()]) if (!live.has(k)) this.seen.delete(k); const fog = 1 + this.skill.load * Math.max(0, list.length + sim.orders.length - 2); for (const w of list) this.seen.set(w.key, (this.seen.get(w.key) ?? 0) + dt / fog);
    this.wait -= dt; if (this.wait > 0) return null; const r = this.rng, s = this.skill, known = list.filter((w) => this.seen.get(w.key)! > s.notice * w.slow); if (!known.length) return null;
    this.wait = r.range(...s.gap); if (r.chance(s.slip)) return null; known.sort((a, b) => b.want - a.want); return (r.chance(s.greedy) && known.length > 1 ? known[1] : known[0]).spot;
  }
  private wishes(sim: Sim): Array<{ key: string; spot: Spot | 'rat'; want: number; slow: number }> {
    const out: Array<{ key: string; spot: Spot | 'rat'; want: number; slow: number }> = [], add = (key: string, spot: Spot | 'rat', want: number, slow = 1) => out.push({ key, spot, want, slow }), e = sim.trouble;
    if (e?.state === 'on') add(`e${e.kind}`, e.kind === 'rat' ? 'rat' : e.spot, e.kind === 'glaze' ? 5 : 9, 1.5);
    for (const i of sim.items) {
      const next = (n: number): boolean => { const s = MENU[i.recipe].steps[n]; return s ? SLOTS[s.at].some((q) => !sim.at(q)) : !!sim.ticketFor(i.recipe); };
      if (i.state === 'burnt') add(`b${i.id}`, i.spot, 4); else if (i.state === 'cook') { const p = sim.phase(i); if (p !== 'raw' && next(i.step + 1)) add(`c${i.id}`, i.spot, p === 'smoke' ? 10 : p === 'done' ? 8 : 7, 0.8); } else if (i.state === 'ready' && next(i.step)) add(`r${i.id}`, i.spot, 6, 0.6);
    }
    if (sim.dirty >= 3) add('sink', 'sink', sim.dirty >= 5 ? 9 : 3, 1.4);
    for (const r of Object.keys(MENU) as Array<keyof typeof MENU>) { if (!sim.unlocked(r)) continue; const want = sim.orders.filter((o) => o.recipe === r && !o.item).length, have = sim.items.filter((i) => i.recipe === r && i.state !== 'burnt' && i.spot !== 'pass').length, st = MENU[r].steps[0]; if (want > have && SLOTS[st.at].some((q) => !sim.at(q))) add(`n${r}${have}`, MENU[r].crate, 5.5); }
    return out;
  }
  /** Is anything on the heat? Used to hurry up quiet stretches in tests. */
  static busy(sim: Sim): boolean { return COOKERS.some((s) => !!sim.at(s)); }
}
