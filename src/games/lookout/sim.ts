import { Rng } from '../../core/rng';
import { BEATS, LURKERS, RIVALS, THIRD, specOf, type Kind, type Move, type Rival, type RivalId, type Spec, type Species } from './cast';
import { DESK, DOORWAY, EDGE, H, KIOSK, PATCHES, SOLID, START, W, at, inside, patchAt, type Spot } from './town';

/** Rules of Lil' Wretches: walking, meeting, fighting, hiring. No drawing in here. */
export interface Wretch { id: Species; level: number; xp: number; hp: number }
export const TEAM = 3, BISCUITS = 6, TOP = 12, STEP = 1 / 60, PACE = 6.6;
export const spec = (w: Wretch): Spec => specOf(w.id);
export const maxHp = (w: Wretch): number => spec(w).hp + (w.level - 1) * 3;
export const hire = (id: Species, level: number): Wretch => { const w = { id, level, xp: 0, hp: 1 }; w.hp = maxHp(w); return w; };
export const movesOf = (w: Wretch): Move[] => spec(w).moves.slice(0, w.level >= THIRD ? 3 : 2);
export const needs = (level: number): number => 9 + level * 4;
export const matchup = (a: Kind | null, b: Kind): number => (!a ? 1 : BEATS[a] === b ? 1.6 : BEATS[b] === a ? 0.62 : 1);
/** Average damage before luck. */
export const force = (w: Wretch, move: Move, foe: Wretch): number => move.power * (3.6 + 1.3 * w.level) * spec(w).pow * matchup(move.kind, spec(foe).kind);
/** How tempted a wretch is by a form and a biscuit. */
export const hireChance = (w: Wretch, rate = 1, tries = 0): number => Math.min(0.97, Math.max(0.02, (0.2 + 0.72 * (1 - w.hp / maxHp(w)) ** 0.8 + tries * 0.1) * rate));

export type Side = 'us' | 'them';
export type Choice = { do: 'move'; i: number } | { do: 'hire' } | { do: 'swap'; i: number } | { do: 'run' };
export type BattleEvent =
  | { k: 'send'; side: Side; i: number } | { k: 'move'; side: Side; move: Move } | { k: 'hit'; side: Side; dmg: number; mult: number; hp: number; recoil?: boolean }
  | { k: 'heal'; side: Side; by: number; hp: number } | { k: 'mood'; side: Side; twist: 'gloom' | 'brace' } | { k: 'faint'; side: Side }
  | { k: 'offer'; ok: boolean; wobbles: number } | { k: 'xp'; i: number; by: number } | { k: 'level'; i: number; level: number; move?: Move } | { k: 'end'; how: 'won' | 'lost' | 'hired' | 'fled' };
/** Seconds each thing takes on screen when nobody is hurrying. The view uses these too. */
export const TIME: Record<BattleEvent['k'] | 'think' | 'open' | 'text', number> = { send: 0.75, move: 0.5, hit: 0.6, heal: 0.7, mood: 0.6, faint: 0.75, offer: 5.2, xp: 0.3, level: 1.1, end: 0.5, think: 2.6, open: 2.1, text: 2.4 };

/** One fight, wild or otherwise. The player always moves first: it is that sort of app. */
export class Battle {
  us = 0; them = 0; need: 'act' | 'pick' | 'over' = 'act'; result: 'won' | 'lost' | 'hired' | 'fled' | null = null; tries = 0; turns = 0; /** Test hook: the next offer is accepted. */ sure = false;
  readonly gloom = { us: false, them: false }; readonly brace = { us: false, them: false }; private readonly seen: Set<number>; private readonly mended = new Set<Wretch>();
  constructor(readonly team: Wretch[], readonly foes: Wretch[], readonly rival: Rival | null, private readonly rng: Rng, private readonly rate: () => number) { this.us = Math.max(0, team.findIndex((w) => w.hp > 0)); this.seen = new Set([this.us]); }
  /** Moves that can be used now. Mending works once per fight. */
  usable(w: Wretch, i: number): boolean { const m = movesOf(w)[i]; return !!m && !(m.twist === 'heal' && this.mended.has(w)); }
  get me(): Wretch { return this.team[this.us]; }
  /** Odds of a yes right now, with the live tuning applied. */
  get chance(): number { return hireChance(this.foe, this.rate(), this.tries); }
  get foe(): Wretch { return this.foes[this.them]; }
  private who(s: Side): Wretch { return s === 'us' ? this.me : this.foe; }

  private strike(side: Side, move: Move, out: BattleEvent[]): void {
    const other: Side = side === 'us' ? 'them' : 'us', a = this.who(side), b = this.who(other); out.push({ k: 'move', side, move });
    if (move.twist === 'heal') { this.mended.add(a); const by = Math.min(maxHp(a) - a.hp, Math.round(maxHp(a) * move.power)); a.hp += by; out.push({ k: 'heal', side, by, hp: a.hp }); return; }
    const mult = matchup(move.kind, spec(b).kind), dmg = Math.max(1, Math.round(force(a, move, b) * this.rng.range(0.86, 1.14) * (this.gloom[side] ? 0.68 : 1) * (this.brace[other] ? 0.5 : 1) * (side === 'them' ? 0.86 : 1)));
    this.brace[other] = false; b.hp = Math.max(0, b.hp - dmg); out.push({ k: 'hit', side: other, dmg, mult, hp: b.hp });
    if (move.twist === 'gloom' && b.hp > 0 && !this.gloom[other]) { this.gloom[other] = true; out.push({ k: 'mood', side: other, twist: 'gloom' }); }
    if (move.twist === 'brace') { this.brace[side] = true; out.push({ k: 'mood', side, twist: 'brace' }); }
    if (move.twist === 'recoil') { const r = Math.min(a.hp - 1, Math.round(maxHp(a) * 0.12)); if (r > 0) { a.hp -= r; out.push({ k: 'hit', side, dmg: r, mult: 1, hp: a.hp, recoil: true }); } }
    if (b.hp <= 0) out.push({ k: 'faint', side: other });
  }
  /** Play one turn. Returns everything that happened, in order. */
  act(c: Choice): BattleEvent[] {
    const out: BattleEvent[] = []; if (this.need === 'over') return out;
    if (this.need === 'pick') { if (c.do !== 'swap' || !this.canSwap(c.i)) return out; this.us = c.i; this.seen.add(c.i); this.gloom.us = this.brace.us = false; this.need = 'act'; out.push({ k: 'send', side: 'us', i: c.i }); return out; }
    this.turns++;
    if (c.do === 'run') { if (this.rival) return out; this.finish('fled', out); return out; }
    if (c.do === 'hire') {
      if (this.rival) return out; const p = this.chance, ok = this.rng.chance(p) || this.sure; this.tries++;
      out.push({ k: 'offer', ok, wobbles: ok ? 2 : this.rng.int(1, 2) }); if (ok) { this.reward(out, 0.8); this.finish('hired', out); return out; }
    } else if (c.do === 'swap') { if (!this.canSwap(c.i)) return out; this.us = c.i; this.seen.add(c.i); this.gloom.us = this.brace.us = false; out.push({ k: 'send', side: 'us', i: c.i }); }
    else { if (!this.usable(this.me, c.i)) { this.turns--; return out; } const move = movesOf(this.me)[c.i]; this.strike('us', move, out); if (this.foe.hp <= 0) { this.down(out); return out; } }
    this.strike('them', this.reply(), out); if (this.me.hp <= 0) { if (this.team.some((w) => w.hp > 0)) this.need = 'pick'; else this.finish('lost', out); }
    return out;
  }
  canSwap(i: number): boolean { return i !== this.us && !!this.team[i] && this.team[i].hp > 0; }
  private down(out: BattleEvent[]): void { this.reward(out, 1); this.gloom.them = this.brace.them = false; if (this.them < this.foes.length - 1) { this.them++; out.push({ k: 'send', side: 'them', i: this.them }); } else this.finish('won', out); }
  private finish(how: NonNullable<Battle['result']>, out: BattleEvent[]): void { this.need = 'over'; this.result = how; out.push({ k: 'end', how }); }
  /** Everyone learns. Whoever turned up learns more, and juniors catch up fast. */
  private reward(out: BattleEvent[], k: number): void {
    const f = this.foe; this.team.forEach((w, i) => {
      if (w.level >= TOP) return; const by = Math.max(1, Math.round((5 + f.level * 2.2) * k * Math.min(2.4, Math.max(0.3, f.level / w.level)) * (this.rival ? 1.1 : 1) * (this.seen.has(i) ? 1 : 0.75)));
      w.xp += by; if (this.seen.has(i)) out.push({ k: 'xp', i, by }); while (w.level < TOP && w.xp >= needs(w.level)) { w.xp -= needs(w.level); w.level++; if (w.hp > 0) w.hp = Math.min(maxHp(w), w.hp + 3); out.push({ k: 'level', i, level: w.level, move: w.level === THIRD ? spec(w).moves[2] : undefined }); }
    });
  }
  private reply(): Move {
    const f = this.foe, ms = movesOf(f).filter((_, i) => this.usable(f, i)), wits = this.rival?.wits ?? 0.2; if (!this.rng.chance(wits)) { const plain = ms.filter((m) => m.twist !== 'heal' || f.hp < maxHp(f) * 0.6); return this.rng.pick(plain); }
    const heal = ms.find((m) => m.twist === 'heal'); if (heal && f.hp < maxHp(f) * 0.35 && this.rng.chance(0.5)) return heal;
    return ms.filter((m) => m.twist !== 'heal').sort((a, b) => force(f, b, this.me) - force(f, a, this.me))[0];
  }
}

export interface Lurker { n: number; id: Species; level: number; x: number; y: number; /** Previous tile and hop progress, for drawing. */ px: number; py: number; hop: number; wait: number; away: number }
export type WalkEvent = { k: 'meet'; lurker: Lurker } | { k: 'rival'; rival: Rival } | { k: 'heal' } | { k: 'train' } | { k: 'signal' } | { k: 'sign'; text: number } | { k: 'bonus' } | { k: 'step' };
const DIRS: Array<[number, number]> = [[0, 1], [1, 0], [0, -1], [-1, 0]];

/** The whole game on the phone. The screen draws it, a bot can play it, and it packs into a few numbers. */
export class Game {
  staff: Wretch[] = [hire('trodd', 3)]; /** Indices into `staff`, up to three. */ team: number[] = [0];
  biscuits = BISCUITS; beaten = new Set<RivalId>(); trained = false; gone = new Set<number>(); seconds = 0; hires = 0; faints = 0; fights = 0; loaded = false;
  // where we are: whole tiles, plus progress from the last one
  x = START.x; y = START.y; px = START.x; py = START.y; t = 1; dir = 1; path: number[] = []; goal: Spot | null = null; private poke: Spot | null = null;
  lurkers: Lurker[] = []; battle: Battle | null = null; private met: Lurker | null = null; private fought: RivalId | null = null; safe = 0;
  constructor(readonly rng: Rng, private readonly rate: () => number = () => 1, /** Wi-Fi: does the nice bit load? */ readonly signal = false) { LURKERS.forEach((_, n) => this.lurk(n, 0)); }

  get crew(): Wretch[] { return this.team.map((i) => this.staff[i]); }
  owns(id: Species): boolean { return this.staff.some((w) => w.id === id); }
  get next(): Rival | null { return RIVALS.find((r) => !this.beaten.has(r.id)) ?? null; }
  get won(): boolean { return this.beaten.has('inspector'); }
  rivalAt(r: Rival): [number, number] { return this.beaten.has(r.id) ? r.aside : [r.x, r.y]; }
  get standing(): boolean { return this.t >= 1 && !this.path.length; }

  // ---- lurkers ----
  private lurk(n: number, away: number): void {
    const L = LURKERS[n], p = PATCHES[L.patch]; if (this.gone.has(n)) return; const fresh = L.who.filter((id) => !this.owns(id)); const id = this.rng.pick(fresh.length && this.rng.chance(0.8) ? fresh : L.who);
    let x = 0, y = 0, tries = 0; do { x = this.rng.int(p.x0, p.x1); y = this.rng.int(p.y0, p.y1); } while (++tries < 30 && (Math.abs(x - this.x) + Math.abs(y - this.y) < 5 || this.lurkers.some((o) => o.n !== n && o.x === x && o.y === y)));
    const l: Lurker = { n, id, level: this.rng.int(...L.level), x, y, px: x, py: y, hop: 1, wait: this.rng.range(0.4, 1.6), away }; this.lurkers = [...this.lurkers.filter((o) => o.n !== n), l];
  }
  /** Lurkers in the part of town that has not loaded are not there. */
  present(l: Lurker): boolean { return l.away <= 0 && (this.signal || l.x < EDGE); }
  private stir(dt: number): void {
    for (const l of this.lurkers) {
      if (l.away > 0) { l.away -= dt; if (l.away <= 0) this.lurk(l.n, 0); continue; }
      l.hop = Math.min(1, l.hop + dt * 4.5); l.wait -= dt; if (l.wait > 0 || l.hop < 1) continue; l.wait = this.rng.range(0.5, 1.5);
      const p = PATCHES[LURKERS[l.n].patch], near = patchAt(this.x, this.y) === LURKERS[l.n].patch, keen = near && this.safe <= 0 && this.rng.chance(0.7); let [dx, dy] = this.rng.pick(DIRS); if (keen) { const a = this.x - l.x, b = this.y - l.y; if (Math.abs(a) > Math.abs(b)) { dx = Math.sign(a); dy = 0; } else { dx = 0; dy = Math.sign(b); } l.wait *= 0.6; }
      const x = l.x + dx, y = l.y + dy; if (x < p.x0 || x > p.x1 || y < p.y0 || y > p.y1 || this.lurkers.some((o) => o !== l && o.away <= 0 && o.x === x && o.y === y)) continue; l.px = l.x; l.py = l.y; l.x = x; l.y = y; l.hop = 0;
    }
  }

  // ---- walking ----
  blocked(x: number, y: number): boolean { if (!inside(x, y) || SOLID[at(x, y)]) return true; if (x >= EDGE && !this.signal) return true; return RIVALS.some((r) => { const [a, b] = this.rivalAt(r); return a === x && b === y; }); }
  /** Head for a tile. Things that cannot be stood on are walked up to and prodded. */
  walkTo(tx: number, ty: number): boolean {
    tx = Math.max(0, Math.min(W - 1, Math.round(tx))); ty = Math.max(0, Math.min(H - 1, Math.round(ty))); if (tx >= EDGE && !this.signal) { tx = EDGE; ty = Math.max(DOORWAY.y - 1, Math.min(DOORWAY.y + 1, ty)); } const sx = this.x, sy = this.y, from = new Int32Array(W * H).fill(-1), q = [at(sx, sy)]; from[q[0]] = q[0];
    for (let i = 0; i < q.length; i++) { const cx = q[i] % W, cy = (q[i] / W) | 0; for (const [dx, dy] of DIRS) { const x = cx + dx, y = cy + dy; if (this.blocked(x, y) || from[at(x, y)] >= 0) continue; from[at(x, y)] = q[i]; q.push(at(x, y)); } }
    const want = at(tx, ty); let end = -1; this.poke = null;
    if (from[want] >= 0) end = want; else { let best = Infinity; for (const c of q) { const dx = (c % W) - tx, dy = ((c / W) | 0) - ty, d = dx * dx + dy * dy; if (d < best) { best = d; end = c; } } if (best <= 2.01) this.poke = { x: tx, y: ty }; }
    const path: number[] = []; for (let c = end; c !== from[c]; c = from[c]) path.unshift(c); this.path = path; this.goal = { x: end % W, y: (end / W) | 0 }; if (!path.length && !this.poke && this.t >= 1 && this.x === KIOSK.x && this.y === KIOSK.y) { this.px = this.x; this.py = this.y; this.t = 0.5; } return true;
  }
  stop(): void { this.path = []; this.goal = null; this.poke = null; }
  step(dt: number, pace = 1): WalkEvent[] {
    const out: WalkEvent[] = []; if (this.battle) return out; this.seconds += dt; this.safe = Math.max(0, this.safe - dt); this.stir(dt);
    if (this.t < 1) { this.t = Math.min(1, this.t + dt * PACE * pace); if (this.t >= 1) this.arrive(out); }
    if (this.t >= 1 && !out.some((e) => e.k !== 'step')) {
      const n = this.path.shift(); if (n !== undefined) { const x = n % W, y = (n / W) | 0; if (this.blocked(x, y)) { this.stop(); return out; } this.px = this.x; this.py = this.y; this.x = x; this.y = y; this.t = 0; this.face(x - this.px, y - this.py); }
      else if (this.poke) { const p = this.poke; this.goal = null; this.poke = null; this.face(p.x - this.x, p.y - this.y); this.prod(p.x, p.y, out); } else this.goal = null;
    }
    if (this.safe <= 0 && !out.some((e) => e.k !== 'step')) for (const l of this.lurkers) if (this.present(l) && l.x === this.x && l.y === this.y && l.hop > 0.5 && this.t > 0.45) { this.stop(); out.push({ k: 'meet', lurker: l }); break; }
    return out;
  }
  private face(dx: number, dy: number): void { this.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 0 : 2; }
  private arrive(out: WalkEvent[]): void {
    out.push({ k: 'step' }); if (this.x === KIOSK.x && this.y === KIOSK.y && !this.path.length) { this.rest(); out.push({ k: 'heal' }); } else if (this.x === DESK.x && this.y === DESK.y && !this.trained) { this.train(); this.stop(); out.push({ k: 'train' }); }
    if (this.x >= EDGE && !this.loaded) { this.loaded = true; out.push({ k: 'bonus' }); }
  }
  private prod(x: number, y: number, out: WalkEvent[]): void {
    const r = RIVALS.find((q) => { const [a, b] = this.rivalAt(q); return a === x && b === y; }); if (r) { out.push({ k: 'rival', rival: r }); return; }
    if (x >= EDGE && !this.signal) { out.push({ k: 'signal' }); return; } out.push({ k: 'sign', text: at(x, y) });
  }
  rest(): void { for (const w of this.staff) w.hp = maxHp(w); this.biscuits = BISCUITS; }
  /** A slideshow. Everyone gains two levels and loses an afternoon. */
  train(): void { this.trained = true; for (const w of this.staff) { w.level = Math.min(TOP, w.level + 2); w.xp = 0; w.hp = maxHp(w); } }

  // ---- fighting ----
  meet(l: Lurker): Battle { this.met = l; this.fought = null; return this.start([hire(l.id, l.level)], null); }
  /** The inspector insists on a full team of three. */
  ready(r: Rival): boolean { return r.id !== 'inspector' || this.staff.length >= TEAM; }
  challenge(r: Rival): Battle { this.met = null; this.fought = r.id; return this.start(r.team.map(([id, lv]) => hire(id, lv)), r); }
  private start(foes: Wretch[], r: Rival | null): Battle { this.stop(); this.fights++; return (this.battle = new Battle(this.crew, foes, r, this.rng, this.rate)); }
  act(c: Choice): BattleEvent[] { const b = this.battle; if (!b) return []; if (c.do === 'hire') { if (this.biscuits <= 0 || this.owns(b.foe.id) || b.rival) return []; this.biscuits--; } return b.act(c); }
  /** Tidy up after a fight. 'over' means the inspector won and the run ends. */
  settle(): 'won' | 'lost' | 'hired' | 'fled' | 'over' | 'champion' {
    const b = this.battle!; this.battle = null; this.safe = 1.6; const how = b.result ?? 'fled';
    if (how === 'hired') { this.hires++; const w = hire(b.foe.id, b.foe.level); this.staff.push(w); if (this.team.length < TEAM) this.team.push(this.staff.length - 1); }
    if (this.met) { const n = this.met.n, L = LURKERS[n]; if (L.once && how !== 'lost') { this.gone.add(n); } if (how !== 'lost') { this.lurk(n, how === 'fled' ? 6 : 28); } }
    for (const w of this.crew) if (w.hp <= 0 && how !== 'lost') w.hp = Math.max(1, Math.round(maxHp(w) * 0.25));
    if (how === 'won' && this.fought) { this.beaten.add(this.fought); if (this.fought === 'inspector') return 'champion'; }
    if (how === 'lost') { this.faints++; const inspector = this.fought === 'inspector'; this.rest(); this.x = this.px = KIOSK.x; this.y = this.py = KIOSK.y; this.t = 1; this.dir = 0; if (inspector) return 'over'; }
    return how;
  }
  /** Put a staff member in a team slot, swapping places if they are already in it. */
  assign(slot: number, who: number): void { const was = this.team.indexOf(who); if (!this.staff[who] || slot > this.team.length || slot >= TEAM) return; if (was >= 0) { if (slot >= this.team.length) return; this.team[was] = this.team[slot]; } this.team[slot] = who; }

  // ---- saving ----
  /** Everything worth keeping, as a handful of numbers. */
  pack(): Record<string, number> {
    const o: Record<string, number> = { checkpoint: 1, pos: this.y * 100 + this.x, beat: RIVALS.reduce((a, r, i) => a + (this.beaten.has(r.id) ? 1 << i : 0), 0), team: this.team.reduce((a, i) => a * 10 + i + 1, 0), staff: this.staff.length, misc: this.biscuits + (this.trained ? 10 : 0) + (this.loaded ? 20 : 0), secs: Math.round(this.seconds), tally: this.faints * 100 + this.hires };
    this.staff.forEach((w, i) => { o[`w${i}`] = ((SPECIES.indexOf(w.id) * 100 + w.level) * 100 + Math.min(99, w.xp)) * 100 + Math.max(1, Math.round((w.hp / maxHp(w)) * 99)); }); return o;
  }
  /** Read it back. Anything odd is ignored rather than trusted. */
  unpack(o: Record<string, number | undefined>): boolean {
    if (!o.checkpoint) return false; const n = Math.floor(o.staff ?? 0), list: Wretch[] = [];
    for (let i = 0; i < Math.min(8, n); i++) { const v = Math.floor(o[`w${i}`] ?? -1), id = SPECIES[Math.floor(v / 1e6)]; if (v < 0 || !id || list.some((w) => w.id === id)) continue; const w: Wretch = { id, level: Math.min(TOP, Math.max(1, Math.floor(v / 1e4) % 100)), xp: Math.floor(v / 100) % 100, hp: 1 }; w.hp = Math.max(1, Math.round(((v % 100) / 99) * maxHp(w))); list.push(w); }
    if (!list.length) return false; this.staff = list; const t = String(Math.floor(o.team ?? 1)).split('').map((c) => Number(c) - 1).filter((i, k, a) => list[i] && a.indexOf(i) === k).slice(0, TEAM); this.team = t.length ? t : [0];
    RIVALS.forEach((r, i) => { if (Math.floor(o.beat ?? 0) & (1 << i)) this.beaten.add(r.id); }); const misc = Math.floor(o.misc ?? BISCUITS); this.biscuits = Math.min(BISCUITS, Math.max(0, misc % 10)); this.trained = misc % 20 >= 10; this.loaded = misc >= 20; this.seconds = Math.max(0, o.secs ?? 0); this.faints = Math.floor((o.tally ?? 0) / 100); this.hires = Math.floor(o.tally ?? 0) % 100;
    const p = Math.floor(o.pos ?? 0), x = p % 100, y = Math.floor(p / 100); if (inside(x, y) && !this.blocked(x, y)) { this.x = this.px = x; this.y = this.py = y; } this.t = 1; this.lurkers = []; LURKERS.forEach((_, i) => this.lurk(i, 0)); this.safe = 1; return true;
  }
}
const SPECIES: Species[] = ['trodd', 'mope', 'crustin', 'rustle', 'james', 'brewd', 'clogg', 'scone'];
