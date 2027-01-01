import { describe, expect, it } from 'vitest';
import { BOSS, MUSCLE, OUT, PROMPTS, ROBOT, WON } from '../../src/games/muscle/lines';
import { PROPS, ROOMS, SOLIDS } from '../../src/games/muscle/layout';
import { Field, clear, inside, slide } from '../../src/games/muscle/nav';
import { Sim, SPEC, type Cmd } from '../../src/games/muscle/sim';
import { Rng } from '../../src/core/rng';
import { TUNE, run } from './muscle.balance';

const words = (s: string): number => s.trim().split(/\s+/).length;
const all = (o: unknown): string[] => (typeof o === 'string' ? [o] : Array.isArray(o) ? o.flatMap(all) : o && typeof o === 'object' ? Object.values(o).flatMap(all) : []);
const still: Cmd = { mx: 0, my: 0, lx: 0, ly: 0, swap: false, busy: false };

describe('the raid, played by clumsy thumbs', () => {
  const fifty = Array.from({ length: 50 }, (_, i) => run(i + 1)), plain = fifty.slice(0, 24), helped = Array.from({ length: 24 }, (_, i) => run(i + 1, { help: true }));
  it('always ends', () => { for (const r of [...plain, ...helped]) expect(r.over).not.toBeNull(); });
  it('can be won without help', () => expect(plain.filter((r) => r.won).length).toBeGreaterThanOrEqual(8));
  it('spreads the danger beyond the turret room', () => { const lost = [0, 0, 0, 0]; for (const r of fifty) if (!r.won) lost[r.room]++; const all = lost.reduce((a, b) => a + b); if (process.env.REPORT) console.log('lost per room over 50 seeds, no help', lost); expect(lost[1]).toBeGreaterThanOrEqual(2); expect(lost[2] / all).toBeLessThan(0.75); expect(all).toBeGreaterThanOrEqual(8); expect(all).toBeLessThanOrEqual(17); });
  it('can be lost', () => expect(plain.filter((r) => !r.won).length).toBeGreaterThanOrEqual(2));
  it('is easier and quicker with help', () => { const w = (l: typeof plain) => l.filter((r) => r.won).length; expect(w(helped)).toBeGreaterThan(w(plain)); const t = (l: typeof plain) => l.filter((r) => r.won).reduce((a, r) => a + r.time, 0) / w(l); expect(t(helped)).toBeLessThan(t(plain)); });
  it('can be picked up again from any floor', () => { for (const start of [1, 2, 3] as const) expect([1, 2, 3, 4, 5, 6].some((s) => run(s, { start }).won)).toBe(true); });
  it('plays the same from the same seed', () => { const a = run(5), b = run(5); expect(a.time).toBe(b.time); expect(a.sim.stats).toEqual(b.sim.stats); });
});
describe('the building', () => {
  it('has room to stand wherever something arrives', () => { for (const r of ROOMS) { for (const [x, z] of r.dinners) expect(SOLIDS.some((b) => inside(b, x, z, 0.1)), `${r.name} dinner ${x},${z}`).toBe(false); for (const w of r.waves) for (const s of w.list) if (s.at) expect(SOLIDS.some((b) => inside(b, s.at![0], s.at![1], SPEC[s.type].r)), `${r.name} ${s.type} ${s.at}`).toBe(false); } });
  it('lets everything be walked to from the door', () => { for (const r of ROOMS) { const f = new Field(), o = { x: 0, z: 0 }; f.map(r.id, SOLIDS, 0.44); f.aim(0, r.enter - (r.id ? 3.4 : 0)); for (const [x, z] of r.dinners) expect(f.step(x, z, o), `${r.name} ${x},${z}`).toBeLessThan(900); const g = new Field(); g.map(r.id, SOLIDS, 0.52); g.aim(0, r.enter - (r.id ? 3.4 : 0)); for (const h of r.hatches) expect(g.step(h.x + h.dir * 1.9, h.z, o), `${r.name} hatch`).toBeLessThan(900); } });
  it('has plenty to break', () => { for (const r of ROOMS) expect(PROPS.filter((p) => p.room === r.id).length).toBeGreaterThanOrEqual(9); });
  it('never lets a walker through a wall', () => { const p = { x: 5, z: 9 }; for (let i = 0; i < 400; i++) { p.x += 0.12; slide(p, 0.42, SOLIDS); } expect(p.x).toBeLessThan(8); expect(clear(0, 9, 20, 9, SOLIDS, 1)).toBe(false); });
});
describe('fair play', () => {
  const start = (): Sim => { const s = new Sim(new Rng(1)); for (let i = 0; i < 70; i++) s.step(still, TUNE); return s; };
  it('every robot winds up for at least 0.7 seconds', () => { for (const t of ['greeter', 'usher', 'bouncer'] as const) expect(SPEC[t].wind).toBeGreaterThanOrEqual(0.7); });
  it('a hug misses someone who steps aside', () => { const s = start(), r = s.robots[0], busy = (q: string) => q === 'windup' || q === 'attack'; r.state = 'chase'; r.cd = 0; r.x = 3; r.z = -1.2; s.p.x = 3; s.p.z = -3.5; s.p.yaw = Math.PI; s.cool = 99; let hurt = 0; for (let i = 0; i < 90; i++) { s.step({ ...still, mx: busy(r.state) ? 1 : 0 }, TUNE); hurt += s.events.filter((e) => e.t === 'hurt').length; } expect(hurt).toBe(0); });
  it('a hug lands on someone who does not', () => { const s = start(), r = s.robots[0]; r.state = 'chase'; r.cd = 0; r.x = 3; r.z = -1.2; s.p.x = 3; s.p.z = -3.5; s.p.yaw = Math.PI; s.cool = 99; let hurt = 0; for (let i = 0; i < 120; i++) { s.step(still, TUNE); hurt += s.events.filter((e) => e.t === 'hurt').length; } expect(hurt).toBeGreaterThan(0); });
  it('a tray stops mash until it is knocked away', () => { const s = start(); const b = (s as unknown as { spawn(q: unknown): typeof s.robots[0] }).spawn({ type: 'bouncer', at: [0, 4], yaw: 0 }); s.robots = [b]; b.state = 'idle'; s.p.x = 0; s.p.z = 8; s.p.yaw = 0; for (let i = 0; i < 50; i++) s.step(still, TUNE); expect(b.hp).toBe(b.max); expect(b.tray).toBeLessThan(SPEC.bouncer.tray); });
  it('the pan sends post back', () => { const s = start(); s.robots = []; const r = (s as unknown as { spawn(q: unknown): typeof s.robots[0] }).spawn({ type: 'usher', at: [0, 2.4], yaw: 0 }); r.state = 'recover'; r.t = -99; s.p.x = 3.2; s.p.z = 8.6; s.p.yaw = 0; s.p.weapon = 'pan'; const g = (s as unknown as { spawn(q: unknown): typeof s.robots[0] }).spawn({ type: 'greeter', at: [3.2, 6.6], yaw: 0 }); g.state = 'recover'; g.t = -99; s.shots.push({ kind: 'stamp', x: 3.2, y: 1.25, z: 4.9, vx: 0, vz: 8.2, t: 0, live: true, back: false, by: 'stamp', dmg: 11, id: 1 }); let back = 0; for (let i = 0; i < 40; i++) { s.step(still, TUNE); back += s.events.filter((e) => e.t === 'return').length; } expect(back).toBe(1); });
  it('reads robot health every step', () => { const soft = run(3, { tune: { ...TUNE, enemyHealth: 0.4 } }), hard = run(3, { tune: { ...TUNE, enemyHealth: 2.5 } }); expect(soft.sim.stats.time).not.toBe(hard.sim.stats.time); expect(soft.won).toBe(true); });
});
describe('manners', () => {
  const lines = all([MUSCLE, ROBOT, BOSS, OUT, WON, PROMPTS]);
  it.each(lines)('is 12 words or fewer: %s', (l) => expect(words(l)).toBeLessThanOrEqual(12));
  it('headlines are six words or fewer', () => { for (const h of [...WON.headlines, ...OUT.lose.headlines]) expect(words(h)).toBeLessThanOrEqual(6); });
  it('has at least four of anything heard often', () => { for (const l of [MUSCLE.start, MUSCLE.compliment, ROBOT.greet, ROBOT.hug, ROBOT.stamp, ROBOT.shove, ROBOT.hit, ROBOT.flat, ROBOT.lift]) expect(l.length).toBeGreaterThanOrEqual(4); expect(lines.length).toBeGreaterThan(80); });
});

describe('nowhere is out of reach', () => {
  const spots: Array<[number, number, number, number]> = [[7.4, -1.06, 5.2, -3.2], [7.4, -8.3, 5.2, -6.2], [-7.4, -1.06, -5.2, -3.2], [7.4, 3.6, 5.2, 6], [-7.5, 5, -4, 3], [0, -9.5, 1, -2], [6.4, -9.9, 3, -8]];
  for (const type of ['greeter', 'bouncer'] as const) it.each(spots)(`a ${type} reaches somebody standing at %f, %f beside the furniture`, (px, pz, rx, rz) => {
    const sim = new Sim(new Rng(3), false, 0), inner = sim as unknown as { robots: Array<{ x: number; z: number; state: string }>; wave: number; spawn(s: unknown): void }; inner.robots.length = 0; inner.wave = 99; inner.spawn({ type, at: [rx, rz] }); inner.robots[0].state = 'chase'; let hits = 0;
    for (let i = 0; i < 30 * 60; i++) { Object.assign(sim.p, { x: px, z: pz, hp: 70 }); sim.step(still, TUNE); hits += sim.events.filter((e) => e.t === 'hurt').length; }
    expect(hits).toBeGreaterThanOrEqual(3);
  });
});
