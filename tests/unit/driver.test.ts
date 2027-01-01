import { describe, expect, it } from 'vitest';
import { cityMap, progressOf, roadOf } from '../../src/games/driver/maps';
import { LAP } from '../../src/games/driver/track';
import { Dresser } from '../../src/games/driver/dress';
import { THINGS, spec } from '../../src/games/driver/things';
import { CRUISE, Sim, type Controls } from '../../src/games/driver/sim';
import { Thumb } from '../../src/games/driver/bot';
import { ALL_LINES, BACK, BLADES, CRASHES, DRIVER, JUDGES, LAW, RESULT, SHOPS } from '../../src/games/driver/lines';
import { defineSounds } from '../../src/games/driver/sounds';
import { render, type Layer } from '../../src/audio/synth';
import { clamp } from '../../src/core/math';

/** Close to a first go: late, wobbly, and prone to daydreaming. */
const CLUMSY = 0.1, CHASES = [0, 1] as const;
const run = (chase: 0 | 1, help: boolean, seed: number, skill: number): Sim => { const s = new Sim(chase, help, seed), b = new Thumb(seed, skill); while (s.state === 'run' && s.time < 240) { s.step(1 / 60, b.think(s, 1 / 60)); s.events.length = 0; } return s; };
const drive = (s: Sim, f: (s: Sim) => Controls, each: (s: Sim) => void = () => {}, limit = 240): Sim => { while (s.state === 'run' && s.time < limit) { s.step(1 / 60, f(s)); each(s); s.events.length = 0; } return s; };
const tidy = (s: Sim): Controls => ({ steer: clamp(-s.van.d * 0.2, -1, 1), drift: Math.abs(s.path.at(s.van.s + 5).k) > 0.014 });

describe('the roads', () => {
  it.each(CHASES)('chase %i is about ninety seconds of road that never crosses itself', (id) => {
    const m = cityMap(id), M = m.main; expect(m.finish / CRUISE).toBeGreaterThan(75); expect(m.finish / CRUISE).toBeLessThan(105);
    for (let a = 0; a < M.n; a += 6) for (let b = a + 120; b < M.n; b += 6) expect(Math.hypot(M.x[a] - M.x[b], M.z[a] - M.z[b])).toBeGreaterThan(M.w[a] + M.w[b] + 8);
  });
  it.each(CHASES)('chase %i: ways through leave and rejoin the main road exactly, and save distance', (id) => {
    const m = cityMap(id); m.cuts.forEach((c, i) => { for (const [s, at] of [[LAP, c.a], [c.path.length - LAP, c.b]]) { const p = c.path.at(s), q = m.main.at(at); expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(1.2); expect(Math.abs(p.y - q.y)).toBeLessThan(0.3); } expect(c.b - c.a - (c.path.length - 2 * LAP)).toBeGreaterThan(i ? 60 : 90); expect(progressOf(m, i + 1, c.path.length / 2)).toBeGreaterThan(c.a); });
  });
  it.each(CHASES)('chase %i: two or more doughnut stands on the drift line, and always room to pass', (id) => {
    const d = new Dresser(cityMap(id), false), main = d.things.filter((t) => t.road === 0), stands = main.filter((t) => t.kind === 'stand'); expect(stands.length).toBeGreaterThanOrEqual(4); for (const t of stands) { const f = d.map.main.at(t.s - 6); expect(Math.sign(t.d)).toBe(Math.sign(f.k)); }
    for (const t of d.things) { const f = roadOf(d.map, t.road).at(t.s); expect(Math.abs(t.d)).toBeLessThan(f.w); } const solid = main.filter((t) => spec(t.kind).solid); for (const t of solid) { const f = d.map.main.at(t.s); const near = solid.filter((q) => Math.abs(q.s - t.s) < 6); let gap = 0; for (let x = -f.w + 1; x < f.w - 1; x += 0.25) if (near.every((q) => Math.abs(q.d - x) > spec(q.kind).r + 1.1)) gap += 0.25; expect(gap).toBeGreaterThan(2); }
    expect(new Set(d.things.map((t) => t.kind)).size).toBeGreaterThan(14); expect(d.things.length).toBeGreaterThan(300);
  });
});
describe('driving', () => {
  it('a tidy beginner who drifts round corners gets away both times', () => { for (const c of CHASES) expect(drive(new Sim(c, false, 2), tidy).state).toBe('won'); });
  it('doing nothing at all gets you politely arrested, but not at once', () => { for (const c of CHASES) { const s = drive(new Sim(c, false, 1), () => ({ steer: 0, drift: false })); expect(s.state).toBe('lost'); expect(s.why).toBe('boxed'); expect(s.time).toBeGreaterThan(18); } });
  it('can be wrecked, and sheds its parts in order on the way', () => { const s = new Sim(0, false, 1), seen: number[] = []; for (let i = 0; i < 30 && s.state === 'run'; i++) { s.hurt(6); for (const e of s.events.splice(0)) if (e.type === 'hurt') seen.push(e.to); } expect(seen).toEqual([1, 2, 3, 4]); expect(s.state).toBe('lost'); expect(s.why).toBe('wrecked'); });
  it('never gets stuck, leaves the road or faces backwards, however it is driven', () => {
    for (let seed = 1; seed <= 24; seed++) { const s = new Sim((seed % 2) as 0 | 1, seed % 3 === 0, seed); let still = 0, last = s.prog, t = 0, steer = 0; drive(s, () => { if (s.time > t) { t = s.time + 0.3; steer = ((seed * 7919 + Math.floor(s.time * 3) * 104729) % 200) / 100 - 1; } return { steer, drift: Math.floor(s.time + seed) % 3 === 0 }; }, () => { const p = s.prog; still = p - last < 1 / 60 ? still + 1 / 60 : 0; last = p; expect(still).toBeLessThan(1.3); expect(Math.abs(s.van.rel)).toBeLessThan(1); expect(Math.abs(s.van.d)).toBeLessThan(s.path.at(s.van.s).w + 0.5); s.gap = Math.max(s.gap, 20); s.van.hp = 100; expect(Number.isFinite(s.van.x + s.van.z + s.gap)).toBe(true); }); expect(s.state).toBe('won'); }
  });
  it('drifting pays: a charged release boosts past cruising speed', () => { const s = new Sim(0, false, 1); let top = 0; drive(s, () => ({ steer: 0.2, drift: s.time < 2 && s.time > 1 }), () => { top = Math.max(top, s.van.v); }, 3.4); expect(top).toBeGreaterThan(CRUISE * 1.25); });
  it('reads the tuning menu live', () => { const t = { steering: 1, drift: 1, vanSpeed: 1 }, s = new Sim(0, false, 1, t); drive(s, () => ({ steer: 0, drift: false }), () => {}, 2); t.vanSpeed = 1.5; drive(s, () => ({ steer: 0, drift: false }), () => {}, 4); expect(s.van.v).toBeGreaterThan(CRUISE * 1.35); });
  it('the garage opens only with help, patches the van up and gains a big lead', () => { const go = (help: boolean) => { const s = new Sim(0, help, 3), c = s.map.cuts[0]; let garage = false, before = 0, after = 0, t0 = 0, t1 = 0; drive(s, tidy, (q) => { if (!t0) { q.van.hp = 100; q.gap = 40; } for (const e of q.events) if (e.type === 'garage') garage = true; if (!t0 && q.prog > c.a - 5) { t0 = q.time; before = q.gap; q.van.hp = 50; } if (!t1 && q.prog > c.b + 20) { t1 = q.time; after = q.gap; } }); return { garage, lead: after - before, took: t1 - t0 }; }; const a = go(false), b = go(true); expect(a.garage).toBe(false); expect(b.garage).toBe(true); expect(a.took - b.took).toBeGreaterThan(3); expect(b.lead - a.lead).toBeGreaterThan(25); });
  it('an open garage is nearly impossible to miss, and steering past it still works', () => {
    for (const c of CHASES) { let through = 0, met = 0; for (let i = 1; i <= 20; i++) { const s = new Sim(c, true, i), b = new Thumb(i, CLUMSY), cut = s.map.cuts[0]; while (s.state === 'run' && s.prog < cut.b) { s.step(1 / 60, b.think(s, 1 / 60)); for (const e of s.events.splice(0)) if (e.type === 'garage') through++; } if (s.state === 'run') met++; } expect(through).toBeGreaterThanOrEqual(met - 1);
      const s = new Sim(c, true, 1), cut = s.map.cuts[0], away = Math.sign(s.map.main.k[Math.floor(cut.a + 20)]); drive(s, (q) => (q.prog > cut.a - 12 && q.prog < cut.a + 40 ? { steer: away, drift: false } : tidy(q)), (q) => { q.van.hp = 100; if (q.prog > cut.a + 60 && q.prog < cut.b - 60) expect(q.van.road).toBe(0); }, 60); }
  });
  it('the long way round lets the law close in', () => { for (const c of CHASES) { const s = new Sim(c, false, 2), cut = s.map.cuts[0]; let a = 0, b = 0, said = 0; drive(s, (q) => ({ ...tidy(q), drift: false }), (q) => { if (q.prog < cut.a) { q.gap = 50; a = q.gap; } else if (q.prog < cut.b) b = q.gap; said += q.events.filter((e) => e.type === 'closing').length; }, 80); expect(b).toBeLessThan(a - 15); expect(said).toBe(1); } });
  it('a clumsy thumb wins more than half without help, more with it, and loses sometimes', () => {
    const rate = (help: boolean) => { const won = CHASES.map((c) => Array.from({ length: 50 }, (_, i) => run(c, help, i + 1, CLUMSY).state === 'won')), both = won[0].filter((w, i) => w && won[1][i]).length; return { first: won[0].filter(Boolean).length * 2, second: won[1].filter(Boolean).length * 2, both: both * 2 }; };
    const solo = rate(false), helped = rate(true); if (process.env.REPORT) console.log('win % over 50 seeds', { solo, helped }); expect(solo.both).toBeGreaterThanOrEqual(50); expect(solo.both).toBeLessThanOrEqual(82); expect(helped.both).toBeGreaterThan(solo.both + 15);
    expect(solo.first).toBeLessThanOrEqual(88); expect(helped.first).toBeGreaterThanOrEqual(solo.first + 7); expect(solo.both).toBeGreaterThanOrEqual(62);
  }, 60_000);
});
describe('writing', () => {
  it.each(ALL_LINES)('12 words or fewer: %s', (l) => expect(l.trim().split(/\s+/).length).toBeLessThanOrEqual(12));
  it('has plenty to say and never the same thing twice', () => { expect(ALL_LINES.length).toBeGreaterThan(80); expect(new Set(ALL_LINES).size).toBe(ALL_LINES.length); for (const k of [...Object.values(DRIVER), ...[LAW.chase, LAW.lunge, LAW.shunt, LAW.box, LAW.start]]) expect(k.length).toBeGreaterThanOrEqual(4); for (const h of [...RESULT.win, ...RESULT.lose]) expect(h.split(/\s+/).length).toBeLessThanOrEqual(6); });
  it('the Safecracker shouts from the back too', () => { for (const [who, text] of BACK) if (who === 'safecracker') expect(text).toBe(text.toUpperCase()); });
  it('crashes escalate, and every shop has a sign', () => { expect(CRASHES.length).toBeGreaterThanOrEqual(3); for (let i = 1; i < CRASHES.length; i++) expect(CRASHES[i].length).toBeGreaterThan(CRASHES[i - 1].length); expect(JUDGES.sets).toHaveLength(CRASHES.length); for (const s of SHOPS) expect(s).toHaveLength(16); for (const b of BLADES) expect(b).toHaveLength(16); });
  it('every offence has a name', () => { const laws = Object.values(THINGS).map((t) => t.law); expect(new Set(laws).size).toBe(laws.length); });
});
describe('sound', () => { const made = new Map<string, Layer[]>(); defineSounds({ define: (n: string, l: Layer[]) => void made.set(n, l) } as never); it.each([...made.keys()])('%s renders clean', (n) => { const out = render(made.get(n)!, 1); let peak = 0; for (const v of out) { if (!Number.isFinite(v)) throw new Error('bad sample'); peak = Math.max(peak, Math.abs(v)); } expect(peak).toBeGreaterThan(0.1); expect(peak).toBeLessThanOrEqual(1); expect(out.length / 44100).toBeLessThan(2.4); }); });
