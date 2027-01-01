import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/games/safecracker/levels';
import { LINES, RESULT, ROBOT, SHUTTER, SIGNS } from '../../src/games/safecracker/lines';
import { PAR } from '../../src/games/safecracker/levels';
import { Puzzle, TRAY, apply, bend, parse, trace, type Dir, type LevelDef, type Move } from '../../src/games/safecracker/sim';
import { advise, prove, routes } from '../../src/games/safecracker/solver';
import { Rng } from '../../src/core/rng';
import { defineSounds } from '../../src/games/safecracker/sounds';
import { render, type Layer } from '../../src/audio/synth';

const def = (rows: string[], tray = ''): LevelDef => ({ id: 't', teaches: '', rows, tray });
/** A thumb that follows the light most of the time and pokes at random the rest. Returns seconds and moves taken. */
function casual(puzzle: Puzzle, rng: Rng, focus: number): { seconds: number; moves: number; alarms: number } {
  const L = puzzle.level, known = routes(L); let seconds = 4;
  while (!puzzle.solved && puzzle.moves < 400) {
    seconds += rng.range(1.5, 4.5); const good = advise(L, puzzle.pieces, known); let m: Move = good!.move;
    if (!rng.chance(focus)) { const p = rng.pick(puzzle.pieces); m = p.loose && rng.chance(0.6) ? { kind: 'place', id: p.id, to: rng.pick([...L.sockets, TRAY]) } : { kind: 'turn', id: p.id }; }
    const c = puzzle.play(m); if (c?.alarm) seconds += 1.2;
  }
  return { seconds, moves: puzzle.moves, alarms: puzzle.alarms };
}

describe('light', () => {
  it('bends at right angles and back again', () => { for (const t of [0, 1] as const) for (const d of [0, 1, 2, 3] as Dir[]) { const out = bend(d, t); expect((out - d + 4) % 2).toBe(1); expect(bend(((out + 2) % 4) as Dir, t)).toBe((d + 2) % 4); } });
  it('runs to a lock and lights it', () => { const L = parse(def(['.......', '.......', '>.....*', '.......', '.......'])), t = trace(L, L.pieces); expect(t.solved).toBe(true); expect(t.segs).toHaveLength(1); });
  it('splits in two, and both halves count', () => { const L = parse(def(['...*...', '.......', '>..x..*', '.......', '.......'])), t = trace(L, L.pieces); expect(t.lit.size).toBe(2); expect(t.solved).toBe(true); });
  it('stops at walls and never solves while a clock is lit', () => { const L = parse(def(['...!...', '.......', '>..x..*', '.......', '.......'])), t = trace(L, L.pieces); expect(t.lit.size).toBe(1); expect(t.tripped.size).toBe(1); expect(t.solved).toBe(false); expect(trace(parse(def(['.......', '.......', '>.#...*', '.......', '.......'])), []).solved).toBe(false); });
  it('copes with loops', () => { const L = parse(def(['.......', '.x.\\...', '>x.....', '.\\./...', '.......'])); expect(trace(L, L.pieces).segs.length).toBeLessThan(40); });
});
describe('playing', () => {
  it('undoes everything, back to the start, for ever', () => {
    const p = new Puzzle(LEVELS[5]), rng = new Rng(4), start = JSON.stringify(p.pieces); let n = 0;
    for (let i = 0; i < 200; i++) { const q = rng.pick(p.pieces), m: Move = q.loose && rng.chance(0.5) ? { kind: 'place', id: q.id, to: rng.pick(p.level.sockets) } : { kind: 'turn', id: q.id }; if (p.play(m)) n++; if (p.solved) break; }
    expect(n).toBeGreaterThan(0); if (!p.solved) { while (p.undo()); expect(JSON.stringify(p.pieces)).toBe(start); }
  });
  it('swaps when dropped on a piece and refuses nonsense', () => { const L = parse(LEVELS[2]), [a, b] = L.pieces.filter((p) => p.loose), one = apply(L, L.pieces, { kind: 'place', id: a.id, to: L.sockets[0] })!, two = apply(L, one, { kind: 'place', id: b.id, to: L.sockets[0] })!; expect(two[b.id].at).toBe(L.sockets[0]); expect(two[a.id].at).toBe(TRAY); expect(apply(L, L.pieces, { kind: 'place', id: a.id, to: 1 })).toBeNull(); const bolted = L.pieces.find((p) => !p.loose)!; expect(apply(L, L.pieces, { kind: 'place', id: bolted.id, to: L.sockets[0] })).toBeNull(); });
  it('counts an alarm once, and loses nothing', () => { const d = def(['...!...', '.......', '>../..*', '.......', '.......']), p = new Puzzle(d); expect(p.trace.tripped.size).toBe(1); p.play({ kind: 'turn', id: 0 }); const c = p.play({ kind: 'turn', id: 0 })!; expect(c.alarm).toBe(true); expect(p.alarms).toBe(1); expect(p.canUndo).toBe(true); });
  it('restart can itself be undone', () => { const p = new Puzzle(LEVELS[3]); p.play({ kind: 'turn', id: 0 }); const was = JSON.stringify(p.pieces); p.restart(); expect(JSON.stringify(p.pieces)).not.toBe(was); p.undo(); expect(JSON.stringify(p.pieces)).toBe(was); });
});
describe('eight safes', () => {
  it('there are eight, and only the hard ones take a spare mirror', () => { expect(LEVELS).toHaveLength(8); expect(LEVELS.filter((l) => l.hard).map((l) => l.id)).toEqual(['combo', 'finale']); });
  LEVELS.forEach((l, i) => {
    it(`safe ${i + 1} (${l.id}) is solvable with no help, by brute force`, () => { const L = parse(l), p = prove(L); expect(p.solvable).toBe(true); expect(p.moves).toBe(PAR[i]); const start = trace(L, L.pieces); expect(start.solved).toBe(false); expect(start.tripped.size).toBe(0); if (i) expect(p.moves).toBeGreaterThanOrEqual(2); expect(p.routes).toBeGreaterThanOrEqual(1); expect(p.routes).toBeLessThanOrEqual(3); expect(advise(L, L.pieces)!.left).toBe(p.moves); });
    it(`safe ${i + 1}: hints always lead out, from any mess`, () => { const rng = new Rng(i + 1); for (let k = 0; k < 25; k++) { const p = new Puzzle(l, k % 2 === 1); for (let n = 0; n < 12 && !p.solved; n++) { const q = rng.pick(p.pieces); p.play(q.loose && rng.chance(0.7) ? { kind: 'place', id: q.id, to: rng.pick([...p.level.sockets, TRAY]) } : { kind: 'turn', id: q.id }); } const known = routes(p.level); let n = 0; while (!p.solved && n++ < 20) p.play(advise(p.level, p.pieces, known)!.move); expect(p.solved).toBe(true); } });
  });
  it('gets harder gently', () => { for (let i = 1; i < 8; i++) expect(PAR[i]).toBeGreaterThanOrEqual(PAR[i - 1]); });
  it('asks for a little more each time, up to the first hard safe', () => { const time = LEVELS.slice(0, 7).map((l, i) => { let s = 0; for (let k = 0; k < 50; k++) s += casual(new Puzzle(l), new Rng(k * 17 + i), 0.45).seconds; return s / 50; }); for (let i = 1; i < 7; i++) expect(time[i]).toBeGreaterThan(time[i - 1]); expect(time[2]).toBeGreaterThan(40); expect(time[6]).toBeLessThan(75); });
  it('the middle safes have one answer and send the light a long way', () => { for (const l of LEVELS.slice(1, 6)) { const p = new Puzzle(l), known = routes(p.level); expect(known).toHaveLength(1); while (!p.solved) p.play(advise(p.level, p.pieces, known)!.move); const far = p.trace.segs.reduce((n, s) => n + Math.abs(s.x1 - s.x0) + Math.abs(s.y1 - s.y0), 0); expect(far).toBeGreaterThan(13); } });
  it('the faceplate opens a really easier way', () => { for (const l of LEVELS.filter((x) => x.hard)) { const alone = prove(parse(l)), helped = prove(parse(l, true)); expect(helped.solvable).toBe(true); expect(alone.moves - helped.moves).toBeGreaterThanOrEqual(2); expect(helped.routes).toBeGreaterThan(alone.routes); } });
  it('cannot be solved by mashing', () => { LEVELS.slice(2).forEach((l) => { const d = prove(parse(l), true).density; expect(d).toBeLessThan(0.06); }); });
  it('a casual player gets through every safe, 50 times out of 50', () => {
    const report = LEVELS.map((l, i) => { const run = (help: boolean) => { let s = 0, m = 0, a = 0; for (let k = 0; k < 50; k++) { const p = new Puzzle(l, help), r = casual(p, new Rng(k * 17 + i), 0.45); expect(p.solved).toBe(true); s += r.seconds; m += r.moves; a += r.alarms; } return { s: s / 50, m: m / 50, a: a / 50 }; }; const x = run(false), y = run(true); return `${i + 1} ${l.id}: par ${PAR[i]}, ${x.s.toFixed(0)}s ${x.m.toFixed(1)} moves ${x.a.toFixed(2)} alarms; with help ${y.s.toFixed(0)}s ${y.m.toFixed(1)} moves`; });
    if (process.env.REPORT) console.log(report.join('\n'));
  });
});
describe('writing', () => {
  const loud = [...Object.values(LINES).flat().filter((l) => !(LINES.muscleLong as readonly string[]).includes(l)), ...RESULT.quip, ...RESULT.clean], all = [...loud, ...LINES.muscleLong, ...Object.values(ROBOT).flat(), ...SIGNS, ...SHUTTER];
  it.each(all)('12 words or fewer: %s', (l) => expect(l.trim().split(/\s+/).length).toBeLessThanOrEqual(12));
  it.each(loud)('the Safecracker only has capitals: %s', (l) => expect(l).toBe(l.toUpperCase()));
  it('has enough of everything', () => { expect(all.length).toBeGreaterThan(40); expect(LINES.alarm.length).toBeGreaterThanOrEqual(8); for (const k of ['lock', 'solved', 'another', 'alarm', 'hintTurn', 'hintPlace', 'hintLift'] as const) expect(LINES[k].length).toBeGreaterThanOrEqual(4); for (const h of RESULT.headline) expect(h.split(/\s+/).length).toBeLessThanOrEqual(6); });
});
describe('sound', () => { const made = new Map<string, Layer[]>(); defineSounds({ define: (n: string, l: Layer[]) => void made.set(n, l) } as never); it.each([...made.keys()])('%s renders clean', (n) => { const out = render(made.get(n)!, 1); let peak = 0; for (const v of out) { if (!Number.isFinite(v)) throw new Error('bad sample'); peak = Math.max(peak, Math.abs(v)); } expect(peak).toBeGreaterThan(0.1); expect(peak).toBeLessThanOrEqual(1); expect(out.length / 44100).toBeLessThan(2.2); }); });
