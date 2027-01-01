import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { freshSave } from '../../src/core/save';
import { ORDER } from '../../src/core/combination';
import * as LINES from '../../src/finale/lines';
import { Dial, HEAVE, MARKS, TARGETS, TUNE, Wheel, gap, lean, swept, type DialEvent } from '../../src/finale/sim';
import { Script, type Scene } from '../../src/finale/script';
import { summarise } from '../../src/finale/summary';

const dt = 1 / 60, all = (o: unknown): string[] => (typeof o === 'string' ? [o] : Array.isArray(o) ? o.flatMap(all) : o && typeof o === 'object' ? Object.values(o).flatMap(all) : []);
/** A thumb that sees where the dial was a moment ago, turns at a human speed, wobbles, lifts now and then, and stops roughly in the right place. */
function thumb(seed: number, o: { way?: 1 | -1; slop?: number; speed?: number } = {}): { seconds: number; locks: number[]; dial: Dial } {
  const r = new Rng(seed), d = new Dial(), slop = o.slop ?? 1.1, speed = o.speed ?? 30, locks: number[] = [], lag: number[] = []; let t = 0, v = 0, lift = 0, miss = r.range(-slop, slop);
  for (; d.phase !== 'done' && t < 90; t += dt) {
    lag.push(d.reading); const seen = lag[Math.max(0, lag.length - 14)];
    let e = gap(seen + miss, d.targetMark); if (o.way && Math.abs(e) > 8 && Math.sign(e) !== o.way) e += o.way * MARKS;
    if (lift > 0) { lift -= dt; if (d.held) d.release(); } else { if (!d.held) d.grab(); const want = Math.max(-speed, Math.min(speed, e * 4)); v += (want - v) * 0.16; d.drag(v * dt + r.range(-0.12, 0.12)); if (r.chance(0.004)) { lift = r.range(0.15, 0.5); miss = r.range(-slop, slop); } }
    d.step(dt); for (const ev of d.drain()) { if (ev.kind === 'lock') locks.push(ev.index); if (ev.kind === 'next') miss = r.range(-slop, slop); }
  }
  return { seconds: t, locks, dial: d };
}
const idle = (d: Dial, s: number): DialEvent[] => { const out: DialEvent[] = []; for (let i = 0; i < s * 60; i++) { d.step(dt); out.push(...d.drain()); } return out; };

describe('the dial', () => {
  it('spells 1 2 0 2 7', () => expect(TARGETS).toEqual([1, 2, 0, 2, 7]));
  it('opens for fifty clumsy thumbs without anybody stepping in', () => { const runs = Array.from({ length: 50 }, (_, i) => thumb(i + 1)); for (const r of runs) { expect(r.locks).toEqual([0, 1, 2, 3, 4]); expect(r.seconds).toBeLessThan(45); } const mean = runs.reduce((a, r) => a + r.seconds, 0) / 50; console.log(`dial: ${mean.toFixed(1)} s on average, worst ${Math.max(...runs.map((r) => r.seconds)).toFixed(1)} s`); expect(mean).toBeLessThan(25); });
  it('does not mind which way round you go', () => { for (const way of [1, -1] as const) for (let s = 1; s < 9; s++) expect(thumb(s, { way }).locks.length).toBe(5); });
  it('forgives a very sloppy thumb', () => { for (let s = 1; s < 12; s++) expect(thumb(s, { slop: 2, speed: 55 }).locks.length).toBe(5); });
  it('cannot get stuck, even if nobody touches it', () => { const d = new Dial(), ev = idle(d, 110); expect(ev.filter((e) => e.kind === 'hint').length).toBe(5); expect(ev.filter((e) => e.kind === 'nudge').length).toBe(5); expect(d.phase).toBe('done'); });
  it('also rescues somebody who spins it forever', () => { const d = new Dial(); d.grab(); let n = 0; for (let i = 0; i < 60 * 60 * 4 && d.phase !== 'done'; i++) { d.drag(2); d.step(dt); n += d.drain().filter((e) => e.kind === 'nudge').length; } expect(d.phase).toBe('done'); expect(n).toBe(5); });
  it('follows the thumb 1:1 away from the number', () => { const d = new Dial(); d.grab(); const a = d.reading; for (let i = 0; i < 20; i++) { d.drag(0.5); d.step(dt); } expect(d.reading - a).toBeCloseTo(10, 5); });
  it('answers on the first step, and never hops when picked up', () => { const d = new Dial(); for (let k = 0; k < 40; k++) { d.reading = k * 1.3; const a = d.reading; d.grab(); d.step(dt); expect(Math.abs(d.reading - a)).toBeLessThan(0.02); d.release(); d.jump(0); } d.reading = 20; d.grab(); d.drag(1); d.step(dt); expect(d.reading).toBeCloseTo(21, 3); });
  it('leans smoothly and always forwards', () => { let last = -Infinity; for (let e = -4; e <= 4; e += 0.05) { const shown = e - lean(e); expect(shown).toBeGreaterThanOrEqual(last - 1e-9); last = shown; } expect(lean(0.9)).toBeGreaterThan(0.6); expect(lean(TUNE.magnet)).toBe(0); });
  it('carries on turning when let go, then stops', () => { const d = new Dial(); d.reading = 20; d.grab(); for (let i = 0; i < 20; i++) { d.drag(-0.8); d.step(dt); } d.release(); const a = d.reading; for (let i = 0; i < 12; i++) d.step(dt); expect(a - d.reading).toBeGreaterThan(4); });
  it('will not lock while flying past', () => { const d = new Dial(); d.reading = 30; d.grab(); let locks = 0; for (let i = 0; i < 40; i++) { d.drag(-1.2); d.step(dt); locks += d.drain().filter((e) => e.kind === 'lock').length; } expect(locks).toBe(0); });
  it('ticks once per mark at thumb speed, and says when a number goes by', () => { const d = new Dial(); d.reading = 20.5; d.grab(); const ev: DialEvent[] = []; for (let i = 0; i < 100; i++) { d.drag(0.1); d.step(dt); ev.push(...d.drain()); } const t = ev.filter((e) => e.kind === 'tick'); expect(t.length).toBe(10); expect(t.filter((e) => e.kind === 'tick' && e.major).length).toBe(2); });
});

describe('the wheel', () => {
  const spin = (way: number, perStep = 0.09): { w: Wheel; n: number; heaves: number; creaks: number } => { const w = new Wheel(); w.grab(); let n = 0, heaves = 0, creaks = 0; while (!w.done && n < 3000) { w.drag(way * perStep); w.step(dt); n++; for (const e of w.drain()) { if (e.kind === 'heave') heaves++; if (e.kind === 'creak') creaks++; } } return { w, n, heaves, creaks }; };
  it('takes a few heaves, either way round', () => { for (const way of [1, -1]) { const r = spin(way); expect(r.heaves).toBe(HEAVE.stages); expect(r.creaks).toBeGreaterThan(8); expect(r.n / 60).toBeGreaterThan(1.5); expect(r.n / 60).toBeLessThan(6); expect(Math.sign(r.w.angle)).toBe(way); } });
  it('sags back a little when let go, but keeps every finished heave', () => { const w = new Wheel(); w.grab(); while (w.stage < 1) { w.drag(0.1); w.step(dt); } for (let i = 0; i < 50; i++) { w.drag(0.05); w.step(dt); } const e = w.effort; w.release(); for (let i = 0; i < 60; i++) w.step(dt); expect(w.effort).toBeLessThan(e); expect(w.stage).toBe(1); });
  it('is finished for you if you leave it', () => { const w = new Wheel(); for (let i = 0; i < 60 * 40 && !w.done; i++) w.step(dt); expect(w.done).toBe(true); });
  it('measures a thumb going round, on the dial and well off it', () => { const a = 0.1, r = 90; expect(swept(r, 0, r * Math.cos(a), r * Math.sin(a), 90)).toBeCloseTo(a, 2); expect(swept(300, 0, 300, 20, 90)).toBeCloseTo(20 / 100.8, 1); expect(Math.abs(swept(2, 0, 2, 6, 90))).toBeLessThan(0.2); });
});

describe('scenes', () => {
  const log: string[] = []; function* demo(): Scene { log.push('a'); yield 1; log.push('b'); yield { hold: 1 }; log.push('c'); let go = false; setTimeout(() => { go = true; }); yield () => go || log.includes('ok'); log.push('d'); }
  it('wait, hurry, hold and depend', () => { const s = new Script(); s.run(demo()); expect(log).toEqual(['a']); s.hurry(); s.update(dt); expect(log).toEqual(['a', 'b']); expect(s.hurry()).toBe(false); s.update(0.5); expect(log.length).toBe(2); s.update(0.6); expect(log[2]).toBe('c'); s.update(5); expect(log.length).toBe(3); log.push('ok'); s.update(dt); expect(log.at(-1)).toBe('d'); expect(s.running).toBe(false); });
});

describe('words', () => {
  const said = all(LINES).filter((s) => !(ORDER as readonly string[]).includes(s)), words = (s: string): number => s.trim().split(/\s+/).length;
  it('are short', () => { expect(said.length).toBeGreaterThan(80); for (const s of said) expect(words(s), s).toBeLessThanOrEqual(12); });
  it('keep the Safecracker loud and everyone else not', () => { const loud = [LINES.CLAIMS.safecracker.says, ...all(LINES.HELP.safecracker), LINES.GIFTS.safecracker.says]; const pairs = (o: unknown): Array<[string, string]> => (Array.isArray(o) ? (o.length === 2 && (ORDER as readonly unknown[]).includes(o[0]) ? [o as [string, string]] : o.flatMap(pairs)) : o && typeof o === 'object' ? Object.values(o).flatMap(pairs) : []); for (const [who, s] of pairs(LINES)) if (who === 'safecracker') loud.push(s); else expect(s, s).not.toBe(s.toUpperCase()); expect(loud.length).toBeGreaterThan(15); for (const s of loud) expect(s, s).toBe(s.toUpperCase()); });
  it('never run dry while somebody hunts for a number', () => { for (const id of ORDER) expect(LINES.HELP[id].nag.length).toBeGreaterThanOrEqual(4); });
});

describe('the summary', () => {
  it('copes with a save that has done nothing', () => { const s = summarise(freshSave()); expect(s.title).toBeTruthy(); expect(s.losses.length).toBe(5); expect(s.rows.length).toBe(4); });
  it('adds up, and notices things', () => {
    const d = freshSave(); d.earned = 1234; for (const id of ORDER) d.plays[id] = 3; d.losses.driver = 2; d.losses.muscle = 1; d.favors = ['wifi', 'lasagna']; d.owned = ['hat.cone', 'muscle.opera']; let s = summarise(d); expect(s.earned).toBe(1234); expect(s.rows.map((r) => r.value)).toEqual(['15', '3', '2 of 5', '1']); const seen = new Set([s.title]);
    d.owned.push('hat.goose'); s = summarise(d); expect(s.title).toBe('Goose Management'); d.owned = []; d.losses.driver = 30; seen.add(summarise(d).title); d.losses = freshSave().losses; seen.add(summarise(d).title); expect(seen.size).toBe(3);
    for (const t of [s.quip, s.title, ...s.losses.map((l) => l.note)]) expect(t.split(/\s+/).length).toBeLessThanOrEqual(12);
  });
});
