import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { TIDY } from '../../src/games/insideman/bot';
import { COOKERS, MENU, RECIPES, SEATS, SLOTS, SPOTS } from '../../src/games/insideman/layout';
import { BARNABY, CHEF, DINER, END, INSPECTOR, PHOTOS, PROMPTS, SHIFTS } from '../../src/games/insideman/lines';
import { RULES, Sim, type Ev, type Item } from '../../src/games/insideman/sim';
import { run } from './insideman.balance';

const dt = 1 / 60, words = (s: string): number => s.trim().split(/\s+/).length;
const all = (o: unknown): string[] => (typeof o === 'string' ? [o] : Array.isArray(o) ? o.flatMap(all) : o && typeof o === 'object' ? Object.values(o).flatMap(all) : []);
/** A kitchen with no customers and no accidents, so one thing can be tested at a time. */
function calm(shift = 2, help = false): { sim: Sim; go: (s: number, k?: number) => Ev[]; order: (r: Item['recipe'], left?: number) => number } {
  const sim = new Sim(new Rng(3), shift, help), q = sim as unknown as { nextIn: number; plan: unknown[] }; q.plan = []; const go = (s: number, k = 1): Ev[] => { const out: Ev[] = [...sim.events]; for (let i = 0; i < s * 60; i++) { q.nextIn = 99; if (!sim.orders.length) q.nextIn = 1e9; sim.step(dt, { kitchenTimers: k }); q.nextIn = 1e9; out.push(...sim.events); } return out; };
  q.nextIn = 1e9; let id = 900; return { sim, go, order: (recipe, left = 30) => { const o = { id: id++, recipe, seat: (id - 901) % 4, left, max: 36, item: 0 }; sim.orders.push(o); return o.id; } };
}
/** Tap until the recipe is on the pass. */
function make(k: ReturnType<typeof calm>, recipe: Item['recipe'], wait = 0.4): Ev[] {
  const { sim, go } = k, out: Ev[] = []; sim.tap(MENU[recipe].crate); out.push(...go(0.1)); const it = sim.items[sim.items.length - 1]; for (let n = 0; n < 200 && sim.items.includes(it) && it.spot !== 'pass'; n++) { out.push(...go(0.1)); if (it.state === 'ready') sim.tap(it.spot); else if (it.state === 'cook' && sim.phase(it) !== 'raw') { out.push(...go(wait)); sim.tap(it.spot); } } out.push(...go(2)); return out;
}

describe('a night in the kitchen, played by clumsy thumbs', () => {
  const plain = Array.from({ length: 50 }, (_, i) => run(i + 1)), helped = Array.from({ length: 50 }, (_, i) => run(i + 1, { help: true })), wins = (l: typeof plain): number => l.filter((r) => r.won).length;
  console.log(`inside man: ${wins(plain)}/50 without help, ${wins(helped)}/50 with`);
  it('always ends', () => { for (const r of [...plain, ...helped]) expect(['win', 'lose']).toContain(r.over); });
  it('can be won without help, and lost', () => { expect(wins(plain)).toBeGreaterThanOrEqual(25); expect(wins(plain)).toBeLessThanOrEqual(42); });
  it('goes better when the inspector owes a favor', () => expect(wins(helped)).toBeGreaterThan(wins(plain)));
  it('is comfortable for somebody quick', () => expect(Array.from({ length: 12 }, (_, i) => run(i + 90, { skill: TIDY })).filter((r) => r.won).length).toBe(12));
  it('can be picked up again from any shift', () => { for (const start of [1, 2]) expect([1, 2, 3, 4, 5].some((s) => run(s, { start }).won)).toBe(true); });
  it('reads the kitchen timer setting', () => { const w = (timers: number): number => Array.from({ length: 16 }, (_, i) => run(i + 1, { timers })).filter((r) => r.won).length; expect(w(0.6)).toBeLessThan(w(1.6)); });
  it('plays the same from the same seed', () => expect(run(5).stats).toEqual(run(5).stats));
  it('serves every dish on the menu', () => expect(RECIPES.length).toBe(4));
});
describe('cooking', () => {
  it.each(RECIPES)('%s can be made by tapping alone, perfectly', (r) => { const k = calm(); k.order(r); const ev = make(k, r); const s = ev.find((e) => e.t === 'slam'); expect(s && s.t === 'slam' && s.perfect).toBe(true); expect(k.sim.violations).toBe(0); });
  it('is only perfect off the gold', () => { const k = calm(); k.order('tower'); const ev = make(k, 'tower', RULES.gold + 0.7); const s = ev.find((e) => e.t === 'slam'); expect(s && s.t === 'slam' && s.perfect).toBe(false); expect(k.sim.combo).toBe(0); });
  it('burns when forgotten, and is written down once', () => { const k = calm(); k.order('tower', 90); k.sim.tap('dough'); const ev = k.go(18); expect(ev.filter((e) => e.t === 'violation').length).toBe(1); expect(k.sim.at('fryer1')?.state ?? k.sim.at('fryer0')?.state).toBe('burnt'); });
  it('never loses a fast tap: three orders queue and all get done', () => { const k = calm(); for (const c of ['dough', 'veg', 'pasta'] as const) k.sim.tap(c); expect(k.sim.jobs.length).toBe(3); k.go(4); expect(k.sim.items.every((i) => i.state === 'cook' || i.state === 'ready')).toBe(true); });
  it('answers a finger at once', () => { const k = calm(), i = k.sim.lift('dough')!; expect(i.state).toBe('held'); k.sim.drop(i, 'fryer0'); expect(i.state).toBe('fly'); expect(i.spot).toBe('fryer0'); });
  it('puts food back when a drag misses', () => { const k = calm(), i = k.sim.lift('dough')!; k.sim.drop(i, null); expect(k.sim.items.length).toBe(0); k.sim.tap('dough'); k.go(6.3); const q = k.sim.items[0], t = q.cook; k.sim.lift(q.spot); k.sim.drop(q, null); expect(q.state).toBe('cook'); expect(q.cook).toBeCloseTo(t); });
  it('refuses a third dish on two hobs', () => { const k = calm(); for (let i = 0; i < 3; i++) k.sim.tap('mould'); expect(k.sim.items.length).toBe(2); expect(k.sim.events.some((e) => e.t === 'full')).toBe(true); });
  it('minds when a dish goes out that nobody ordered', () => { const k = calm(); k.order('tower'); k.sim.tap('dough'); k.go(6); const i = k.sim.items[0]; k.sim.tap(i.spot); k.go(2); k.sim.orders = []; k.sim.lift(i.spot); k.sim.drop(i, 'pass'); expect(k.sim.violations).toBe(1); });
  it('chains perfect plates', () => { const k = calm(); for (let n = 0; n < 3; n++) { k.order('tower'); make(k, 'tower'); } expect(k.sim.stats.best).toBe(3); });
});
describe('violations', () => {
  it('end the shift at three', () => { const { sim } = calm(); for (const w of ['rat', 'fire', 'late'] as const) sim.break(w, null); expect(sim.over).toBe('lose'); });
  it('are forgiven once per shift with help', () => { const { sim } = calm(1, true); for (const w of ['rat', 'fire', 'late'] as const) sim.break(w, null); expect(sim.over).toBeNull(); expect(sim.violations).toBe(2); sim.break('rat', null); expect(sim.over).toBe('lose'); });
  it('never arrive twice in one breath', () => { const k = calm(); k.order('tower', 0.5); k.order('soup', 0.5); k.order('lasagna', 0.5); k.go(2); expect(k.sim.violations).toBe(1); });
  it('plates topple when nobody washes', () => { const k = calm(); k.sim.dirty = RULES.plates; k.sim.eating[0] = 0.1; const ev = k.go(1); expect(ev.some((e) => e.t === 'topple')).toBe(true); expect(k.sim.violations).toBe(1); });
  it('one tap washes the lot', () => { const k = calm(); k.sim.dirty = 5; k.sim.tap('sink'); k.go(2); expect(k.sim.dirty).toBe(0); });
});
describe('trouble', () => {
  it.each(['rat', 'fire', 'power', 'glaze'] as const)('%s is announced, and one tap deals with it', (e) => { const k = calm(); k.sim.begin(e); k.go(1); expect(k.sim.trouble?.state).toBe('warn'); k.go(1); expect(k.sim.trouble?.state).toBe('on'); k.sim.tap(e === 'rat' ? 'rat' : k.sim.trouble!.spot); k.go(3); expect(k.sim.trouble).toBeNull(); expect(k.sim.power).toBe(true); expect(k.sim.violations).toBe(0); });
  it.each(['rat', 'fire'] as const)('%s costs a violation when ignored', (e) => { const k = calm(); k.sim.begin(e); k.go(14); expect(k.sim.violations).toBe(1); });
  it('nothing burns in the dark', () => { const k = calm(); k.sim.tap('dough'); k.go(6); k.sim.begin('power'); k.go(2); const i = k.sim.items[0], c = i.cook; k.go(5); expect(i.cook).toBe(c); });
});
describe('the room', () => {
  it('keeps neighbouring stations a thumb apart', () => { const s = [...COOKERS, ...SLOTS.board, ...SLOTS.fount, 'torch', 'sink', 'dough', 'veg', 'pasta', 'mould'] as const; for (const a of s) for (const b of s) if (a < b) expect(Math.hypot(SPOTS[a].x - SPOTS[b].x, SPOTS[a].z - SPOTS[b].z), `${a} ${b}`).toBeGreaterThanOrEqual(0.68); });
  it('has a seat for every ticket', () => expect(SEATS.length).toBe(RULES.tickets));
});
describe('management speak', () => {
  const lines = all([CHEF, INSPECTOR, BARNABY, DINER, END, SHIFTS, PROMPTS, PHOTOS]);
  it('has plenty to say', () => expect(all([CHEF, INSPECTOR, BARNABY, DINER]).length).toBeGreaterThanOrEqual(60));
  it.each(lines)('is 12 words or fewer: %s', (l) => expect(words(l)).toBeLessThanOrEqual(12));
  it('headlines are six words or fewer', () => { for (const h of [...END.win.headlines, ...END.lose.headlines]) expect(words(h)).toBeLessThanOrEqual(6); });
  it('has four of anything heard often', () => { for (const k of ['start', 'perfect', 'served', 'combo', 'slips'] as const) expect(CHEF[k].length).toBeGreaterThanOrEqual(4); });
});
