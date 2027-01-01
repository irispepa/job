import { COLS, ROWS, STEP_X, STEP_Y, TRAY, apply, bend, trace, type Dir, type Kind, type Level, type Move, type Piece, type Turn } from './sim';

/** What a cell must hold for a route to work. Null means it must be clear. */
type Need = { kind: Kind; turn: Turn } | null;
export type Route = Map<number, Need>;

/**
 * Every way to light all the locks without waking a sensor. Follows the beam and only decides what is in a
 * socket when light actually reaches it, so it takes a few milliseconds even on the finale.
 */
export function routes(level: Level): Route[] {
  const out: Route[] = [], bolted = new Map<number, Piece>(), pool = { mirror: 0, splitter: 0 }, e = level.emitter;
  for (const p of level.pieces) if (p.loose) pool[p.kind]++; else bolted.set(p.at, p);
  const walk = (queue: Array<[number, Dir]>, seen: Set<number>, need: Route, left: { mirror: number; splitter: number }, lit: Set<number>): void => {
    queue = [...queue]; seen = new Set(seen); lit = new Set(lit);
    while (queue.length) {
      const [at, dir] = queue.shift()!; if (seen.has(at * 4 + dir)) continue; seen.add(at * 4 + dir);
      let x = at % COLS, y = Math.floor(at / COLS);
      for (;;) {
        x += STEP_X[dir]; y += STEP_Y[dir]; if (x < 0 || y < 0 || x >= COLS || y >= ROWS) break;
        const i = y * COLS + x, c = level.cells[i]; if (c === 'wall' || c === 'emitter') break; if (c === 'sensor') return; if (c === 'lock') { lit.add(i); break; }
        const b = bolted.get(i); if (!b && c !== 'socket') continue;
        if (!need.has(i)) { // undecided: try each thing it could hold
          const here = y * COLS + x - STEP_X[dir] - STEP_Y[dir] * COLS, retry: Array<[number, Dir]> = [[here, dir], ...queue], open = new Set(seen); open.delete(here * 4 + dir);
          if (b) for (const turn of [0, 1] as Turn[]) walk(retry, open, new Map(need).set(i, { kind: b.kind, turn }), left, lit);
          else {
            walk(retry, open, new Map(need).set(i, null), left, lit);
            for (const kind of ['mirror', 'splitter'] as Kind[]) if (left[kind]) for (const turn of [0, 1] as Turn[]) walk(retry, open, new Map(need).set(i, { kind, turn }), { ...left, [kind]: left[kind] - 1 }, lit);
          }
          return;
        }
        const n = need.get(i); if (!n) continue;
        if (n.kind === 'splitter') queue.push([i, dir]); queue.push([i, bend(dir, n.turn)]); break;
      }
    }
    if (lit.size === level.locks.length) out.push(need);
  };
  walk([[e.at, e.dir]], new Set(), new Map(), pool, new Set());
  return out;
}

interface Plan { cost: number; moves: Move[] }
/** Cheapest way from here to one route, and the moves still to make. */
function plan(level: Level, pieces: readonly Piece[], route: Route, best: number): Plan | null {
  const slots = [...route].filter(([i, n]) => n && level.cells[i] === 'socket') as Array<[number, NonNullable<Need>]>, clear = new Set([...route].filter(([, n]) => !n).map(([i]) => i)), loose = pieces.filter((p) => p.loose);
  const fixed: Move[] = []; for (const p of pieces) if (!p.loose) { const n = route.get(p.at); if (n && n.turn !== p.turn) fixed.push({ kind: 'turn', id: p.id }); }
  let found: Plan | null = null;
  const assign = (k: number, used: Set<number>, moves: Move[]): void => {
    if (moves.length >= (found?.cost ?? best)) return;
    if (k === slots.length) { const all = [...moves]; for (const p of loose) if (!used.has(p.id) && clear.has(p.at)) all.push({ kind: 'place', id: p.id, to: TRAY }); if (all.length < (found?.cost ?? best)) found = { cost: all.length, moves: all }; return; }
    const [at, n] = slots[k];
    for (const p of loose) if (p.kind === n.kind && !used.has(p.id)) { const add: Move[] = []; if (p.at !== at) add.push({ kind: 'place', id: p.id, to: at }); if (p.turn !== n.turn) add.push({ kind: 'turn', id: p.id }); assign(k + 1, new Set(used).add(p.id), [...moves, ...add]); }
  };
  assign(0, new Set(), fixed); return found;
}

/** Moves left and the next one to make. The Safecracker's hints come from here, and so does the bot. */
export function advise(level: Level, pieces: readonly Piece[], known: Route[] = routes(level)): { left: number; move: Move } | null {
  let best: Plan | null = null; for (const r of known) { const p = plan(level, pieces, r, best?.cost ?? Infinity); if (p) best = p; }
  if (!best || !best.moves.length) return null;
  // put things where they go before turning them, and prefer moves that do not disturb a piece already in place
  const place = best.moves.find((m) => m.kind === 'place' && m.to !== TRAY && !pieces.some((p) => p.at === m.to)) ?? best.moves.find((m) => m.kind === 'place');
  const turn = best.moves.find((m) => m.kind === 'turn' && pieces[m.id].at !== TRAY);
  return { left: best.cost, move: turn ?? place ?? best.moves[0] };
}

const key = (pieces: readonly Piece[]): string => { const loose: string[] = []; let s = ''; for (const p of pieces) if (p.loose) loose.push(`${p.kind[0]}${p.at},${p.turn}`); else s += p.turn; return s + loose.sort().join('|'); };
export interface Proof { solvable: boolean; /** Fewest moves from the start. */ moves: number; /** Different paths the light can take. */ routes: number; states: number; /** Share of states reached that are solved. */ density: number }
/** Brute force, used by the tests: try every reachable arrangement, nearest first. Shares no logic with `routes`. */
export function prove(level: Level, whole = false): Proof {
  let layer = [level.pieces.map((p) => ({ ...p }))], depth = 0, best = trace(level, level.pieces).solved ? 0 : -1, solved = 0; const seen = new Set([key(level.pieces)]);
  while (layer.length && (whole || best < 0)) {
    depth++; const next: Piece[][] = [];
    for (const s of layer) for (const p of s) {
      const options: Move[] = [{ kind: 'turn', id: p.id }]; if (p.loose) { for (const to of level.sockets) options.push({ kind: 'place', id: p.id, to }); options.push({ kind: 'place', id: p.id, to: TRAY }); }
      for (const m of options) { const n = apply(level, s, m); if (!n) continue; const k = key(n); if (seen.has(k)) continue; seen.add(k); if (trace(level, n).solved) { solved++; if (best < 0) best = depth; } next.push(n); }
    }
    layer = next;
  }
  return { solvable: best >= 0, moves: best, routes: routes(level).length, states: seen.size, density: solved / seen.size };
}
