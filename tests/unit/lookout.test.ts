import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { render } from '../../src/audio/synth';
import { Bot, playRun, playToWin } from '../../src/games/lookout/bot';
import { BEATS, KINDS, LURKERS, RIVALS, SPECS } from '../../src/games/lookout/cast';
import { ALL_LINES, LINES, REFUSED, RESULT, REVIEWS, SIGNS } from '../../src/games/lookout/lines';
import { Battle, Game, TEAM, hire, hireChance, matchup, maxHp, movesOf } from '../../src/games/lookout/sim';
import { SOUNDBOX } from '../../src/games/lookout/sounds';
import { DESK, DOORWAY, EDGE, GROUND, KIOSK, PATCHES, PROPS, SOLID, START, W, at } from '../../src/games/lookout/town';

const many = (wifi: boolean, n = 50, focus = 0.6) => Array.from({ length: n }, (_, i) => playRun(new Game(new Rng(i + 1), () => 1, wifi), new Bot(new Rng(i + 999), focus)));
const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / a.length;
const reach = (g: Game): Set<number> => { const seen = new Set([at(g.x, g.y)]), q = [...seen]; while (q.length) { const c = q.pop()!; for (const d of [1, -1, W, -W]) { const n = c + d; if (!seen.has(n) && !g.blocked(n % W, (n / W) | 0)) { seen.add(n); q.push(n); } } } return seen; };

describe('kinds', () => {
  it('go round in a ring', () => { for (const k of KINDS) { expect(matchup(k, BEATS[k])).toBeGreaterThan(1.3); expect(matchup(BEATS[k], k)).toBeLessThan(0.8); expect(matchup(k, k)).toBe(1); expect(matchup(null, k)).toBe(1); } expect(new Set(KINDS.map((k) => BEATS[k])).size).toBe(3); });
  it('eight wretches, three moves each, every one of them hireable somewhere', () => { expect(SPECS).toHaveLength(8); const wild = new Set(LURKERS.flatMap((l) => l.who)); for (const s of SPECS) { expect(s.moves).toHaveLength(3); expect(s.id === 'trodd' || wild.has(s.id)).toBe(true); expect(s.moves.some((m) => m.kind === s.kind)).toBe(true); } expect(movesOf(hire('mope', 4))).toHaveLength(2); expect(movesOf(hire('mope', 5))).toHaveLength(3); });
});
describe('town', () => {
  it('opens up one rival at a time', () => { const g = new Game(new Rng(1)); const a = reach(g); expect(a.has(at(KIOSK.x, KIOSK.y))).toBe(true); expect(a.has(at(24, 12))).toBe(false); g.beaten.add('bus'); const b = reach(g); expect(b.has(at(DOORWAY.x, DOORWAY.y))).toBe(true); expect(b.has(at(12, 5))).toBe(false); g.beaten.add('nan'); expect(reach(g).has(at(12, 5))).toBe(true); });
  it('keeps the nice bit shut without a signal, and everything in it reachable with one', () => { const g = new Game(new Rng(1)); g.beaten.add('bus'); expect([...reach(g)].some((c) => c % W >= EDGE)).toBe(false); const h = new Game(new Rng(1), () => 1, true); h.beaten.add('bus'); const r = reach(h); expect(r.has(at(DESK.x, DESK.y))).toBe(true); for (const p of PATCHES.slice(4)) expect(r.has(at(p.x0, p.y0))).toBe(true); });
  it('never buries a patch, a mat or the start under a prop', () => { for (const p of PATCHES) for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) { expect(SOLID[at(x, y)]).toBe(0); expect(['"', '*']).toContain(GROUND[at(x, y)]); } for (const s of [KIOSK, DESK, START]) expect(SOLID[at(s.x, s.y)]).toBe(0); expect(PROPS.filter((p) => p.kind === 'sign')).toHaveLength(SIGNS.length); });
  it('reports the edge of the signal when it is touched', () => { const g = new Game(new Rng(2)); g.beaten.add('bus'); g.x = g.px = 27; g.y = g.py = 12; g.safe = 99; g.walkTo(36, 9); const seen: string[] = []; for (let i = 0; i < 200; i++) seen.push(...g.step(1 / 60).map((e) => e.k)); expect(seen).toContain('signal'); });
});
describe('fights', () => {
  const fight = (rival = false) => new Battle([hire('trodd', 5), hire('mope', 5)], [hire('crustin', 4)], rival ? RIVALS[0] : null, new Rng(3), () => 1);
  it('always ends, and says so once', () => { for (let s = 0; s < 60; s++) { const b = new Battle([hire('trodd', 4), hire('mope', 4)], [hire('james', 5), hire('rustle', 5)], RIVALS[0], new Rng(s), () => 1); const bot = new Bot(new Rng(s)), g = new Game(new Rng(s)); let ends = 0, n = 0; while (b.need !== 'over' && n++ < 200) ends += b.act(bot.fight(g, b)).filter((e) => e.k === 'end').length; expect(ends).toBe(1); expect(['won', 'lost']).toContain(b.result); } });
  it('tempts tired wretches more, and listens to the tuning', () => { const w = hire('mope', 5), fresh = hireChance(w); w.hp = 3; expect(hireChance(w)).toBeGreaterThan(fresh + 0.4); expect(hireChance(w, 0.25)).toBeLessThan(0.3); expect(hireChance(w, 4)).toBeGreaterThan(0.95); });
  it('will not let you poach, run from a rival, or mend twice', () => { const b = fight(true); expect(b.act({ do: 'hire' })).toHaveLength(0); expect(b.act({ do: 'run' })).toHaveLength(0); b.me.hp = 5; expect(b.act({ do: 'move', i: 2 }).some((e) => e.k === 'heal')).toBe(true); if (b.need === 'act' && b.me.id === 'trodd') expect(b.act({ do: 'move', i: 2 })).toHaveLength(0); });
  it('needs three staff for the inspector', () => { const g = new Game(new Rng(1)), r = RIVALS[2]; expect(g.ready(r)).toBe(false); g.staff.push(hire('mope', 3), hire('james', 3)); expect(g.ready(r)).toBe(true); });
});
describe('saving', () => {
  it('packs into numbers and comes back the same', () => { const g = new Game(new Rng(5), () => 1, true); g.staff.push(hire('mope', 6), hire('scone', 9), hire('james', 4)); g.team = [2, 0, 3]; g.staff[1].hp = 7; g.staff[2].xp = 21; g.beaten.add('bus'); g.trained = true; g.biscuits = 2; g.x = 24; g.y = 12; const o = g.pack(); for (const v of Object.values(o)) expect(Number.isFinite(v)).toBe(true); const h = new Game(new Rng(6), () => 1, true); expect(h.unpack(o)).toBe(true); expect(h.staff.map((w) => [w.id, w.level, w.xp])).toEqual(g.staff.map((w) => [w.id, w.level, w.xp])); expect(Math.abs(h.staff[1].hp - 7)).toBeLessThanOrEqual(1); expect([h.team, [...h.beaten], h.trained, h.biscuits, h.x, h.y]).toEqual([[2, 0, 3], ['bus'], true, 2, 24, 12]); });
  it('ignores everything without a checkpoint, and survives nonsense', () => { const g = new Game(new Rng(5)); g.staff.push(hire('mope', 6)); const o: Record<string, number> = g.pack(); delete o.checkpoint; const h = new Game(new Rng(6)); expect(h.unpack(o)).toBe(false); expect(h.staff).toHaveLength(1); const k = new Game(new Rng(6)); k.unpack({ checkpoint: 1, staff: 3, w0: 99e9, w1: -4, w2: 1049999, team: 987654, pos: 4300, misc: 99, beat: 255 }); expect(k.team.every((i) => k.staff[i])).toBe(true); expect(k.biscuits).toBeLessThanOrEqual(6); expect(k.blocked(k.x, k.y)).toBe(false); });
});
describe('a thumb on a sofa', () => {
  const alone = many(false), helped = many(true), rate = (r: typeof alone) => r.filter((x) => x.won).length / r.length;
  it('wins without help, wins more with it, and can lose', () => { expect(rate(alone)).toBeGreaterThan(0.45); expect(rate(alone)).toBeLessThan(0.85); expect(rate(helped)).toBeGreaterThan(rate(alone) + 0.1); });
  it('never gets stuck, and no fight drags', () => { for (const r of [...alone, ...helped]) { expect(r.seconds).toBeLessThan(1500); expect(r.longest).toBeLessThan(110); } });
  it('takes about the time it should', () => { const t = mean(Array.from({ length: 30 }, (_, i) => playToWin(new Game(new Rng(i + 1)), new Bot(new Rng(i + 999))).minutes)); expect(t).toBeGreaterThan(5); expect(t).toBeLessThan(14); });
  it('reaches the inspector with a full team', () => { for (const r of alone) if (r.won) expect(r.staff).toBeGreaterThanOrEqual(TEAM); expect(maxHp(hire('trodd', 1))).toBe(19); });
});
describe('words and noises', () => {
  it('keeps every line to twelve words', () => { const all = ALL_LINES(); expect(all.length).toBeGreaterThan(60); for (const l of all) expect(l.split(/\s+/).length, l).toBeLessThanOrEqual(12); for (const h of [...RESULT.won.heads, ...RESULT.lost.heads]) expect(h.split(/\s+/).length, h).toBeLessThanOrEqual(6); });
  it('has enough variety where it is heard often', () => { for (const k of ['mutter', 'duringGag', 'caught'] as const) expect(LINES[k].length).toBeGreaterThanOrEqual(4); expect(REFUSED.length).toBeGreaterThanOrEqual(4); expect(REVIEWS.length).toBeGreaterThanOrEqual(8); });
  it('renders every chip sound without clipping', () => { for (const [n, l] of Object.entries(SOUNDBOX)) { const s = render(l, 1); let peak = 0; let bad = 0; for (const v of s) { if (!Number.isFinite(v)) bad++; peak = Math.max(peak, Math.abs(v)); } expect(bad, n).toBe(0); expect(peak, n).toBeGreaterThan(0.04); expect(peak, n).toBeLessThanOrEqual(1); } });
});
