/** Rules of the safe: a grid, a beam, and things that bend it. No three.js, no DOM. */
export const COLS = 7, ROWS = 5;
/** East, north, west, south. Row 0 is the top. */
export type Dir = 0 | 1 | 2 | 3;
export const STEP_X = [1, 0, -1, 0] as const, STEP_Y = [0, -1, 0, 1] as const;
export type Kind = 'mirror' | 'splitter';
/** 0 leans like a slash, 1 like a backslash. */
export type Turn = 0 | 1;
export const bend = (d: Dir, t: Turn): Dir => (t === 0 ? ([1, 0, 3, 2] as const)[d] : ([3, 2, 1, 0] as const)[d]);
/** Where a piece is when it is not on the board. */
export const TRAY = -1;

export interface Piece { id: number; kind: Kind; turn: Turn; /** Cell index, or TRAY. */ at: number; /** Can be picked up. Bolted pieces only turn. */ loose: boolean; /** The Muscle's faceplate. */ face: boolean }
export type Cell = 'empty' | 'socket' | 'wall' | 'lock' | 'sensor' | 'emitter';
export interface LevelDef {
  id: string; /** One idea each. */ teaches: string; rows: string[]; /** Loose pieces in the tray: m is a mirror, s a splitter. */ tray: string; /** True where a spare mirror would help. */ hard?: boolean;
}
export interface Level { def: LevelDef; cells: Cell[]; emitter: { at: number; dir: Dir }; locks: number[]; sensors: number[]; sockets: number[]; pieces: Piece[] }

/*
 * Map letters. Nothing: .  Socket: o  Wall: #  Lock: *  Sensor: !  Laser: > ^ < v
 * Bolted mirror: / \   Bolted splitter: x (leans /)  X (leans \)
 * Loose mirror already in a socket: a (leans /)  b (leans \)   Loose splitter: c  d
 */
export function parse(def: LevelDef, help = false): Level {
  const cells: Cell[] = [], locks: number[] = [], sensors: number[] = [], sockets: number[] = [], pieces: Piece[] = []; let emitter: Level['emitter'] | null = null;
  const put = (kind: Kind, turn: Turn, at: number, loose: boolean, face = false) => pieces.push({ id: pieces.length, kind, turn, at, loose, face });
  if (def.rows.length !== ROWS) throw new Error(`${def.id}: wrong height`);
  def.rows.forEach((row, y) => { if (row.length !== COLS) throw new Error(`${def.id}: wrong width in row ${y}`); [...row].forEach((c, x) => {
    const i = y * COLS + x; let cell: Cell = 'empty';
    if (c === 'o') cell = 'socket'; else if (c === '#') cell = 'wall'; else if (c === '*') { cell = 'lock'; locks.push(i); } else if (c === '!') { cell = 'sensor'; sensors.push(i); }
    else if ('>^<v'.includes(c)) { cell = 'emitter'; emitter = { at: i, dir: '>^<v'.indexOf(c) as Dir }; }
    else if (c === '/' || c === '\\') put('mirror', c === '/' ? 0 : 1, i, false); else if (c === 'x' || c === 'X') put('splitter', c === 'x' ? 0 : 1, i, false);
    else if ('abcd'.includes(c)) { cell = 'socket'; put(c < 'c' ? 'mirror' : 'splitter', c === 'a' || c === 'c' ? 0 : 1, i, true); }
    else if (c !== '.') throw new Error(`${def.id}: unknown letter ${c}`);
    if (cell === 'socket') sockets.push(i); cells.push(cell);
  }); });
  for (const c of def.tray) put(c === 's' ? 'splitter' : 'mirror', 0, TRAY, true);
  if (help && def.hard) put('mirror', 0, TRAY, true, true);
  if (!emitter) throw new Error(`${def.id}: no laser`);
  return { def, cells, emitter, locks, sensors, sockets, pieces };
}

/** One straight run of light. Coordinates are cells; whole numbers are cell centres. */
export interface Seg { x0: number; y0: number; x1: number; y1: number; dir: Dir; /** Distance travelled before this run began. */ from: number; /** 1, halved at each splitter. */ power: number; end: 'piece' | 'lock' | 'wall' | 'edge' | 'sensor' }
export interface Trace { segs: Seg[]; /** Lock cell to distance travelled on arrival. */ lit: Map<number, number>; tripped: Map<number, number>; solved: boolean; length: number }

export function trace(level: Level, pieces: readonly Piece[]): Trace {
  const on = new Map<number, Piece>(); for (const p of pieces) if (p.at >= 0) on.set(p.at, p);
  const segs: Seg[] = [], lit = new Map<number, number>(), tripped = new Map<number, number>(), seen = new Set<number>(), e = level.emitter; let length = 0;
  const queue: Array<{ at: number; dir: Dir; from: number; power: number }> = [{ at: e.at, dir: e.dir, from: 0, power: 1 }];
  while (queue.length) {
    const q = queue.shift()!, key = q.at * 4 + q.dir; if (seen.has(key)) continue; seen.add(key);
    let x = q.at % COLS, y = Math.floor(q.at / COLS), n = 0; const x0 = x, y0 = y, dx = STEP_X[q.dir], dy = STEP_Y[q.dir];
    const done = (ex: number, ey: number, end: Seg['end']) => { const len = Math.abs(ex - x0) + Math.abs(ey - y0); segs.push({ x0, y0, x1: ex, y1: ey, dir: q.dir, from: q.from, power: q.power, end }); length = Math.max(length, q.from + len); return q.from + len; };
    for (;;) {
      const px = x, py = y; x += dx; y += dy; n++;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) { done(px + dx * 0.5, py + dy * 0.5, 'edge'); break; }
      const i = y * COLS + x, c = level.cells[i], p = on.get(i);
      if (c === 'wall' || c === 'emitter') { done(x - dx * 0.4, y - dy * 0.4, 'wall'); break; }
      if (c === 'lock') { const d = done(x - dx * 0.2, y - dy * 0.2, 'lock'); if (!lit.has(i) || lit.get(i)! > d) lit.set(i, d); break; }
      if (c === 'sensor') { const d = done(x - dx * 0.25, y - dy * 0.25, 'sensor'); if (!tripped.has(i)) tripped.set(i, d); break; }
      if (p) {
        const d = done(x, y, 'piece'), split = p.kind === 'splitter', power = split ? q.power * 0.72 : q.power;
        if (split) queue.push({ at: i, dir: q.dir, from: d, power }); queue.push({ at: i, dir: bend(q.dir, p.turn), from: d, power }); break;
      }
    }
  }
  return { segs, lit, tripped, solved: lit.size === level.locks.length && tripped.size === 0, length };
}

export type Move = { kind: 'turn'; id: number } | { kind: 'place'; id: number; to: number };
/** Apply a move to a list of pieces. Dropping onto a loose piece swaps the two. Returns null if it is not allowed. */
export function apply(level: Level, pieces: readonly Piece[], m: Move): Piece[] | null {
  const p = pieces[m.id]; if (!p) return null; const next = pieces.map((q) => ({ ...q }));
  if (m.kind === 'turn') { next[m.id].turn = p.turn ? 0 : 1; return next; }
  if (!p.loose || m.to === p.at) return null;
  if (m.to !== TRAY) { if (level.cells[m.to] !== 'socket') return null; const there = next.find((q) => q.at === m.to); if (there) there.at = p.at; }
  next[m.id].at = m.to; return next;
}

/** What just happened, for the scene to act out. */
export interface Change { trace: Trace; newlyLit: number[]; wentDark: number[]; alarm: boolean; solved: boolean }

/** One puzzle in play. There is no way to lose: alarms are embarrassing and nothing more. */
export class Puzzle {
  readonly level: Level; pieces: Piece[]; trace: Trace; moves = 0; alarms = 0; private past: Piece[][] = [];
  constructor(def: LevelDef, help = false) { this.level = parse(def, help); this.pieces = this.level.pieces.map((p) => ({ ...p })); this.trace = trace(this.level, this.pieces); }
  get solved(): boolean { return this.trace.solved; }
  get canUndo(): boolean { return this.past.length > 0 && !this.solved; }
  /** Undo never runs out and never costs a move. */
  undo(): Change | null { const p = this.canUndo ? this.past.pop() : undefined; return p ? this.set(p) : null; }
  restart(): Change | null { if (this.solved || this.same(this.level.pieces)) return null; this.past.push(this.pieces); return this.set(this.level.pieces.map((p) => ({ ...p }))); }
  play(m: Move): Change | null { if (this.solved) return null; const next = apply(this.level, this.pieces, m); if (!next) return null; this.past.push(this.pieces); this.moves++; return this.set(next); }
  /** Where the light would go, without doing it. `to` of null lifts the piece off the board. */
  preview(id: number, to: number | null): Trace { const next = this.pieces.map((p) => ({ ...p })); const from = next[id].at; if (to !== null && to >= 0) { const there = next.find((q) => q.at === to && q.id !== id); if (there) there.at = from; } next[id].at = to ?? TRAY; return trace(this.level, next); }
  private same(a: readonly Piece[]): boolean { return a.every((p, i) => p.at === this.pieces[i].at && p.turn === this.pieces[i].turn); }
  private set(next: Piece[]): Change {
    const old = this.trace; this.pieces = next; const t = (this.trace = trace(this.level, next));
    const alarm = [...t.tripped.keys()].some((k) => !old.tripped.has(k)); if (alarm) this.alarms++;
    return { trace: t, newlyLit: [...t.lit.keys()].filter((k) => !old.lit.has(k)), wentDark: [...old.lit.keys()].filter((k) => !t.lit.has(k)), alarm, solved: t.solved };
  }
}
