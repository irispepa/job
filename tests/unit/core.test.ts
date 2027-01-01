import { describe, expect, it } from 'vitest';
import { freshSave, parseSave, Save, type Store } from '../../src/core/save';
import { GAME_IDS } from '../../src/core/types';
import { LINKS, LINK_IDS, linkFrom, linkInto } from '../../src/links/links';
import { Links } from '../../src/links/registry';
import { COMBINATION, DIGITS, ORDER } from '../../src/core/combination';
import { Bag, Rng } from '../../src/core/rng';
import { AFTER, ALL_DONE, BICKER, ON_TAP, SAFE_LINES, SETTLED } from '../../src/hideout/lines';
import { nextJob } from '../../src/core/route';
import { syllables } from '../../src/audio/voice';
import { render } from '../../src/audio/synth';
import { SOUNDS } from '../../src/audio/sounds';

const memory = (): Store & { map: Map<string, string> } => { const map = new Map<string, string>(); return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) }; };
const words = (s: string) => s.trim().split(/\s+/).length;

describe('save', () => {
  it('survives a round trip', () => { const m = memory(), a = new Save(m); a.change((d) => { d.won.driver = true; d.cash = 320; d.favors.push('wifi'); d.notes['safecracker.solved'] = 4; d.worn.muscle = { outfit: 'opera', hat: 'goose' }; d.returnTo = 'driver'; }); expect(new Save(m).data).toEqual(a.data); });
  it.each([null, '', 'nonsense', '[]', '{"version":99}', '{"version":1,"returnTo":"the moon","trail":["moon",4]}', '{"version":1,"won":5,"cash":"lots","favors":["fake"],"worn":{"muscle":null},"last":{"game":"nope"}}'])('never crashes on %s', (t) => { const d = parseSave(t); expect(d.cash).toBe(0); expect(d.favors).toEqual([]); expect(d.won).toEqual(freshSave().won); expect(d.worn.muscle.outfit).toBe('default'); expect(d.last).toBeNull(); expect(d.returnTo).toBeNull(); expect(d.trail).toEqual([]); });
  it('reset keeps settings', () => { const s = new Save(memory()); s.change((d) => { d.settings.music = 0.1; d.cash = 9; }); s.reset(); expect(s.data.cash).toBe(0); expect(s.data.settings.music).toBe(0.1); });
  it('keeps playing when storage is blocked', () => { const s = new Save({ getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => {} }); expect(() => s.change((d) => { d.cash = 5; })).not.toThrow(); });
});
describe('links', () => {
  it('each crew member helps exactly one other, in one loop', () => { expect(new Set(LINK_IDS.map((i) => LINKS[i].from)).size).toBe(5); expect(new Set(LINK_IDS.map((i) => LINKS[i].to)).size).toBe(5); let at = ORDER[0]; for (let i = 0; i < 5; i++) { expect(linkFrom(at).to).toBe(ORDER[(i + 1) % 5]); at = linkFrom(at).to; } });
  it('winning grants the favor once and the right game sees it', () => { const s = new Save(memory()), l = new Links(s); expect(l.grantFrom('driver')?.id).toBe('wifi'); expect(l.grantFrom('driver')).toBeNull(); expect(l.viewFor('lookout').active).toBe(true); for (const g of GAME_IDS) if (g !== 'lookout') expect(l.viewFor(g).active).toBe(false); expect(linkInto('lookout').id).toBe('wifi'); });
});
describe('combination', () => {
  it('reads 1-2-0-2-7 in order', () => { expect(ORDER.map((i) => DIGITS[i]).join('')).toBe('12027'); expect(COMBINATION).toBe('12027'); expect(new Set(ORDER).size).toBe(5); });
  it('always suggests exactly one unfinished job', () => { const won = freshSave().won; for (let i = 0; i < 5; i++) { const n = nextJob(won)!; expect(won[n]).toBe(false); won[n] = true; } expect(nextJob(won)).toBeNull(); });
});
describe('writing', () => {
  const all = [...BICKER.flat(), ...SETTLED.flat(), ...SAFE_LINES.flat(), ...ALL_DONE].map((l) => l[1]).concat(Object.values(AFTER).flatMap((a) => [...a.won, ...a.lost]), Object.values(ON_TAP).flat(), LINK_IDS.flatMap((i) => [...LINKS[i].offer, ...LINKS[i].active]));
  it.each(all)('is 12 words or fewer: %s', (l) => expect(words(l)).toBeLessThanOrEqual(12));
});
describe('random and sound', () => {
  it('bags never repeat back to back', () => { const b = new Bag([1, 2, 3, 4], new Rng(3)); let last = 0; for (let i = 0; i < 400; i++) { const x = b.draw(); expect(x).not.toBe(last); last = x; } });
  it('is repeatable from a seed', () => { const a = new Rng(5), b = new Rng(5); for (let i = 0; i < 50; i++) expect(a.next()).toBe(b.next()); });
  it('speech has a beat for every word', () => { expect(syllables('Mirror, signal, something, go.', 7).length).toBeGreaterThanOrEqual(4); });
  it.each(Object.keys(SOUNDS))('%s renders clean audio', (n) => { const s = render(SOUNDS[n as keyof typeof SOUNDS], 1); let peak = 0; for (const v of s) { if (!Number.isFinite(v)) throw new Error('bad sample'); peak = Math.max(peak, Math.abs(v)); } expect(peak).toBeGreaterThan(0.05); expect(peak).toBeLessThanOrEqual(1); });
});
