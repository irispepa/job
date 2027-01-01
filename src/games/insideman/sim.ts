import type { Rng } from '../../core/rng';
import { COOKERS, CRATE_OF, MENU, RECIPES, SEATS, SLOTS, SPOTS, isCrate, type Crate, type Recipe, type Slot, type Spot, type Step, type Verb } from './layout';

/** The rules of the kitchen. Fingers move food at once; the Inside Man then hurries over and does the work, in the order you asked. */
export type Why = 'burnt' | 'late' | 'wrong' | 'plates' | 'rat' | 'fire';
export type EventKind = 'rat' | 'fire' | 'power' | 'glaze';
export type Phase = 'raw' | 'gold' | 'done' | 'smoke' | 'burnt';
export interface Item { id: number; recipe: Recipe; /** Which step of the recipe it is on, or the number of steps when finished. */ step: number; state: 'held' | 'fly' | 'wait' | 'work' | 'cook' | 'ready' | 'burnt'; spot: Spot; from: Spot; /** Seconds in this state. */ t: number; cook: number; /** Lifted straight off the heat. */ hot: boolean; perfect: boolean; seat: number; order: number }
export interface Order { id: number; recipe: Recipe; seat: number; left: number; max: number; /** The dish on its way to this diner. */ item: number }
export interface Job { verb: Verb; spot: Spot; item: number; /** Where he stands for it. */ stand: number; /** What he is looking at. */ aim: number; dur: number; /** Moments within the job, 0 to 1, when something lands. */ beats: readonly number[] }
export interface Trouble { kind: EventKind; t: number; /** Telegraph first, then trouble, then it is being dealt with. */ state: 'warn' | 'on' | 'handled'; spot: Spot; left: number; max: number }
export type Ev =
  | { t: 'order'; order: Order } | { t: 'lift'; item: Item } | { t: 'send'; item: Item } | { t: 'land'; item: Item } | { t: 'putback'; item: Item }
  | { t: 'start'; job: Job } | { t: 'beat'; job: Job; n: number } | { t: 'finish'; job: Job }
  | { t: 'phase'; item: Item; phase: Phase } | { t: 'notyet'; spot: Spot } | { t: 'full'; spot: Spot; spots: readonly Spot[] }
  | { t: 'slam'; item: Item; order: Order; perfect: boolean; combo: number } | { t: 'dirty'; n: number } | { t: 'topple' } | { t: 'clean'; n: number } | { t: 'binned'; item: Item }
  | { t: 'violation'; why: Why; n: number; recipe: Recipe | null } | { t: 'favor'; why: Why; recipe: Recipe | null }
  | { t: 'trouble'; kind: EventKind; spot: Spot } | { t: 'trouble-on'; kind: EventKind; spot: Spot } | { t: 'trouble-end'; kind: EventKind; spot: Spot; good: boolean }
  | { t: 'shift-over' } | { t: 'lost' } | { t: 'won' };
export interface Tune { kitchenTimers: number }
export interface Stats { served: number; perfect: number; best: number; violations: number; forgiven: number }

export const RULES = { shift: 115, violations: 3, tickets: 4, gold: 1.8, done: 3.1, smoke: 2.3, fly: 0.24, speed: 6.6, accel: 46, eat: 3.6, plates: 6, grace: 3, lastOrders: 11 } as const;
const SHIFTS = [
  { gap: 9, patience: 36, first: ['tower', 'tower', 'soup'] as Recipe[], trouble: [['rat', 52], ['glaze', 84]] as Array<[EventKind, number]> },
  { gap: 6.2, patience: 31, first: ['lasagna', 'tower'] as Recipe[], trouble: [['fire', 27], ['power', 58], ['rat', 88]] as Array<[EventKind, number]> },
  { gap: 4.4, patience: 26, first: ['pudding', 'soup'] as Recipe[], trouble: [['glaze', 21], ['fire', 45], ['rat', 69], ['power', 92]] as Array<[EventKind, number]> },
] as const;
const WORK: Record<Verb, { dur: number; beats: readonly number[] }> = {
  drop: { dur: 0.2, beats: [0.5] }, chop: { dur: 0.72, beats: [0.2, 0.42, 0.64, 0.86] }, layer: { dur: 0.72, beats: [0.25, 0.55, 0.85] }, glaze: { dur: 0.62, beats: [0.3] }, flambe: { dur: 0.86, beats: [0.34, 0.62] },
  serve: { dur: 0.66, beats: [0.6] }, wash: { dur: 0.5, beats: [0.2, 0.5, 0.8] }, douse: { dur: 0.6, beats: [0.2] }, fuse: { dur: 0.3, beats: [0.6] }, taste: { dur: 0.45, beats: [0.6] },
};
export const cookPhase = (item: Item, k: number): Phase => { const over = item.cook - (MENU[item.recipe].steps[item.step]?.cook ?? Infinity); return over < 0 ? 'raw' : over < RULES.gold * k ? 'gold' : over < (RULES.gold + RULES.done) * k ? 'done' : over < (RULES.gold + RULES.done + RULES.smoke) * k ? 'smoke' : 'burnt'; };

export class Sim {
  /** Seconds of this shift left. */
  clock: number = RULES.shift; time = 0; orders: Order[] = []; items: Item[] = []; jobs: Job[] = []; dirty = 0; violations = 0; favorUsed = false; combo = 0; trouble: Trouble | null = null; power = true; events: Ev[] = [];
  over: 'shift' | 'win' | 'lose' | null = null;
  man = { x: 0.6, v: 0, face: 1 as -1 | 1, job: null as Job | null, t: 0, idle: 0 };
  /** Seconds each diner keeps eating. */
  readonly eating = [0, 0, 0, 0]; readonly stats: Stats = { served: 0, perfect: 0, best: 0, violations: 0, forgiven: 0 }; readonly history: Array<{ why: Why; recipe: Recipe | null }> = [];
  /** First ever dish: the customer is patient and the oil waits, until it is served. */
  gentle = false;
  private ids = 1; private nextIn = 1.4; private served = 0; private ordered = 0; private bag: Recipe[] = []; private plan: Array<[EventKind, number]>; private grace = 0; private k = 1; private lastPhase = new Map<number, Phase>(); private seatTurn = 0;

  constructor(private readonly rng: Rng, readonly shift: number, readonly help: boolean, stats?: Stats) { if (stats) Object.assign(this.stats, stats); this.plan = SHIFTS[shift].trouble.map(([k, at]) => [k, at + rng.range(-4, 4)]); }
  private emit(e: Ev): void { this.events.push(e); }
  get(id: number): Item | undefined { return this.items.find((i) => i.id === id); }
  at(spot: Spot): Item | undefined { return this.items.find((i) => i.spot === spot && i.state !== 'held'); }
  unlocked(r: Recipe): boolean { return MENU[r].from <= this.shift; }
  stepOf(i: Item): Step | undefined { return MENU[i.recipe].steps[i.step]; }
  phase(i: Item): Phase { return i.state === 'burnt' ? 'burnt' : cookPhase(i, this.k); }
  /** Where the dial's zones start and end, as fractions of the whole dial. */
  dial(i: Item): { now: number; gold: number; done: number; smoke: number } { const c = this.stepOf(i)?.cook ?? 1, all = c + (RULES.gold + RULES.done + RULES.smoke) * this.k; return { now: Math.min(1, i.cook / all), gold: c / all, done: (c + RULES.gold * this.k) / all, smoke: (c + (RULES.gold + RULES.done) * this.k) / all }; }
  private onFire(s: Spot): boolean { return this.trouble?.kind === 'fire' && this.trouble.spot === s && this.trouble.state !== 'warn'; }

  // ---- what a finger can do ----
  /** Places this dish can go next. Empty when everywhere is full. */
  targets(i: Item): Spot[] {
    if (i.state === 'burnt') return ['bin']; const s = this.stepOf(i); if (!s) return this.ticketFor(i.recipe) ? ['pass'] : [];
    return SLOTS[s.at].filter((q) => !this.taken(q, i.id) && !this.onFire(q));
  }
  private taken(s: Slot, but = -1): boolean { return this.items.some((i) => i.id !== but && (i.spot === s || (i.state === 'held' && i.from === s))); }
  ticketFor(r: Recipe): Order | undefined { return this.orders.filter((o) => o.recipe === r && !o.item).sort((a, b) => a.left - b.left)[0]; }
  /** Put a finger on something. Returns the food now in hand, if any. */
  lift(spot: Spot): Item | null {
    if (this.over) return null;
    if (isCrate(spot)) { const r = CRATE_OF[spot]; if (!this.unlocked(r)) return null; const i: Item = { id: this.ids++, recipe: r, step: 0, state: 'held', spot, from: spot, t: 0, cook: 0, hot: false, perfect: true, seat: -1, order: 0 }; this.items.push(i); this.emit({ t: 'lift', item: i }); return i; }
    const i = this.at(spot); if (!i || this.onFire(spot)) return null;
    if (i.state === 'cook' && this.phase(i) === 'raw') { this.emit({ t: 'notyet', spot }); return null; }
    if (i.state !== 'ready' && i.state !== 'cook' && i.state !== 'burnt') return null;
    i.from = spot; i.hot = i.state === 'cook'; i.state = i.state === 'burnt' ? 'burnt' : 'held'; this.emit({ t: 'lift', item: i }); return i;
  }
  /** Let go. With no target the food finds its own way, as a tap does. */
  drop(i: Item, to: Spot | null | 'auto'): boolean {
    if (!this.items.includes(i)) return false; if (i.state !== 'held' && i.state !== 'burnt') return false;
    if (i.state === 'burnt') { if (to === null) return false; this.items.splice(this.items.indexOf(i), 1); i.t = 0; this.emit({ t: 'binned', item: i }); return true; }
    const cooked = i.hot, was = i.step; if (cooked) i.step++; const open = this.targets(i); let dest: Spot | undefined;
    if (to === 'auto') dest = this.nearest(open, i.from); else if (to) { dest = open.find((s) => s === to) ?? (this.sameArea(to, open) ? this.nearest(open, i.from) : undefined); if (!dest && to === 'pass' && !this.stepOf(i)) { this.wrong(i); return true; } }
    if (!dest) { i.step = was; if (to === 'auto') this.emit({ t: 'full', spot: i.from, spots: this.wanted(i, cooked) }); this.back(i); return false; }
    if (cooked) { const ph = cookPhase({ ...i, step: was }, this.k); if (ph !== 'gold') i.perfect = false; }
    this.send(i, dest); return true;
  }
  private wanted(i: Item, cooked: boolean): readonly Spot[] { const s = MENU[i.recipe].steps[i.step + (cooked ? 1 : 0)]; return s ? SLOTS[s.at] : ['pass']; }
  private sameArea(to: Spot, open: Spot[]): boolean { return open.some((s) => s.replace(/\d$/, '') === to.replace(/\d$/, '')); }
  private nearest(list: Spot[], from: Spot): Spot | undefined { const x = SPOTS[from].x; return [...list].sort((a, b) => Math.abs(SPOTS[a].x - x) - Math.abs(SPOTS[b].x - x))[0]; }
  private back(i: Item): void { if (isCrate(i.from)) this.items.splice(this.items.indexOf(i), 1); else { i.state = i.hot ? 'cook' : 'ready'; i.spot = i.from; } this.emit({ t: 'putback', item: i }); }
  private send(i: Item, to: Spot): void {
    i.state = 'fly'; i.spot = to; i.t = 0; this.lastPhase.delete(i.id); const s = this.stepOf(i);
    if (to === 'pass') { const o = this.ticketFor(i.recipe)!; o.item = i.id; i.order = o.id; i.seat = o.seat; this.push('serve', to, i.id, false, SEATS[o.seat] + (SEATS[o.seat] > 0 ? -0.6 : 0.6)); } else { i.cook = 0; this.push(s!.work ?? 'drop', to, i.id); }
    this.emit({ t: 'send', item: i });
  }
  /** Finished food that nobody asked for. The robots are polite about it. The inspector is not. */
  private wrong(i: Item): void { this.items.splice(this.items.indexOf(i), 1); this.emit({ t: 'binned', item: i }); this.break('wrong', i.recipe); }
  /** One tap on anything: take it where it obviously goes. */
  tap(spot: Spot | 'rat'): void {
    if (this.over) return; const e = this.trouble;
    if (e && e.state === 'on') {
      if (spot === 'rat' && e.kind === 'rat') { this.endTrouble(true); return; }
      if (e.kind !== 'rat' && spot === e.spot) { e.state = 'handled'; this.push(e.kind === 'fire' ? 'douse' : e.kind === 'power' ? 'fuse' : 'taste', e.spot, 0, true); return; }
    }
    if (spot === 'rat' || spot === 'fuse' || spot === 'glaze' || spot === 'bin' || spot === 'pass') return;
    if (spot === 'sink') { if (this.dirty && !this.jobs.some((j) => j.verb === 'wash') && this.man.job?.verb !== 'wash') this.push('wash', 'sink', 0); return; }
    const i = this.lift(spot); if (i) this.drop(i, 'auto');
  }
  private push(verb: Verb, spot: Spot, item: number, urgent = false, stand = SPOTS[spot].stand): void { const w = WORK[verb], j: Job = { verb, spot, item, stand, aim: verb === 'serve' ? SEATS[this.get(item)!.seat] : SPOTS[spot].x, dur: w.dur, beats: w.beats }; if (urgent) this.jobs.unshift(j); else this.jobs.push(j); }

  // ---- time ----
  step(dt: number, tune: Tune): void {
    this.events = []; if (this.over) return; this.k = tune.kitchenTimers; const k = this.k; this.time += dt; this.grace = Math.max(0, this.grace - dt); if (!this.gentle) this.clock = Math.max(0, this.clock - dt);
    this.takeOrders(dt); this.cooking(dt); this.hurry(dt); this.diners(dt); this.troubles(dt);
    for (const o of this.orders) { if (o.item || this.gentle) continue; o.left -= (dt / k) * (this.power ? 1 : 0.45); if (o.left <= 0) { if (this.grace > 0) { o.left = 0.01; continue; } this.orders.splice(this.orders.indexOf(o), 1); for (const q of this.orders) q.left = Math.min(q.max, q.left + q.max * 0.15); this.break('late', o.recipe); break; } }
    if (!this.over && this.clock <= 0 && !this.jobs.some((j) => j.verb === 'serve') && this.man.job?.verb !== 'serve') { this.over = this.shift >= SHIFTS.length - 1 ? 'win' : 'shift'; this.emit({ t: this.over === 'win' ? 'won' : 'shift-over' }); }
  }
  private takeOrders(dt: number): void {
    const S = SHIFTS[this.shift]; if (this.clock < RULES.lastOrders) return; if (this.gentle && this.ordered >= 1) return; this.nextIn -= dt; if (!this.orders.length) this.nextIn = Math.min(this.nextIn, 1.5); if (this.nextIn > 0) return;
    const seats = SEATS.map((_, i) => i).filter((i) => !this.orders.some((o) => o.seat === i) && !this.eating[i] && !this.items.some((q) => q.spot === 'pass' && q.seat === i)); if (!seats.length || this.orders.length >= (this.shift ? RULES.tickets : 3)) return;
    if (!this.bag.length) this.bag = this.rng.shuffle(RECIPES.filter((r) => this.unlocked(r)).flatMap((r) => (MENU[r].from === this.shift && this.shift ? [r, r] : [r])));
    const recipe = S.first[this.ordered] ?? this.bag.pop()!, seat = seats[this.seatTurn++ % seats.length]; this.ordered++; const max = S.patience + (this.ordered <= 2 ? 10 : 0), o: Order = { id: this.ids++, recipe, seat, left: max, max, item: 0 };
    this.orders.push(o); this.nextIn = S.gap * this.rng.range(0.82, 1.18) * (this.ordered <= 2 ? 1.25 : 1); this.emit({ t: 'order', order: o });
  }
  private cooking(dt: number): void {
    for (const i of [...this.items]) {
      i.t += dt; if (i.state === 'fly' && i.t >= RULES.fly) { i.state = 'wait'; i.t = 0; this.emit({ t: 'land', item: i }); }
      if (i.state !== 'cook') continue; if (this.power && !this.onFire(i.spot)) { i.cook += dt; if (this.gentle) i.cook = Math.min(i.cook, this.stepOf(i)!.cook! + RULES.gold * this.k * 0.5); }
      const p = this.phase(i); if (p === (this.lastPhase.get(i.id) ?? 'raw')) continue;
      if (p === 'burnt') { if (this.grace > 0) { i.cook -= dt; continue; } i.state = 'burnt'; i.perfect = false; this.lastPhase.set(i.id, p); this.emit({ t: 'phase', item: i, phase: p }); this.break('burnt', i.recipe); } else { this.lastPhase.set(i.id, p); this.emit({ t: 'phase', item: i, phase: p }); }
    }
  }
  /** The Inside Man: one job at a time, as fast as his knees allow. */
  private hurry(dt: number): void {
    const m = this.man; if (!m.job) { const j = this.jobs.shift(); if (!j) { m.v = 0; m.idle += dt; return; } m.job = j; m.t = -1; m.idle = 0; }
    const j = m.job, item = j.item ? this.get(j.item) : undefined; if (j.item && !item) { m.job = null; return; }
    const P = SPOTS[j.spot], goal = j.stand, d = goal - m.x;
    if (m.t < 0) {
      if (Math.abs(d) > 0.03) { const want = Math.sign(d) * Math.min(RULES.speed, Math.sqrt(2 * RULES.accel * Math.abs(d)) * 0.8); m.v += Math.max(-RULES.accel * dt, Math.min(RULES.accel * dt, want - m.v)); const s = m.v * dt; m.x = Math.abs(s) >= Math.abs(d) && Math.sign(s) === Math.sign(d) ? goal : m.x + s; if (Math.abs(goal - m.x) > 0.03) return; }
      m.x = goal; m.v = 0; m.face = P.face; if (item && item.state === 'fly') return; m.t = 0; if (item) { item.state = 'work'; item.t = 0; } this.emit({ t: 'start', job: j }); return;
    }
    const a = m.t / j.dur; m.t += dt; const b = m.t / j.dur; j.beats.forEach((q, n) => { if (a < q && b >= q) { this.emit({ t: 'beat', job: j, n }); if (j.verb === 'serve') this.slam(item!); } });
    if (m.t < j.dur) return; m.job = null; this.emit({ t: 'finish', job: j });
    if (j.verb === 'wash') { const n = this.dirty; this.dirty = 0; this.emit({ t: 'clean', n }); } else if (j.verb === 'douse' || j.verb === 'fuse' || j.verb === 'taste') { if (j.verb === 'taste') for (const o of this.orders) o.left = Math.min(o.max, o.left + o.max * 0.4); this.endTrouble(true); }
    else if (item && j.verb === 'drop') { item.state = 'cook'; item.t = 0; item.cook = 0; } else if (item && j.verb !== 'serve') { item.state = 'ready'; item.step++; item.t = 0; }
  }
  private slam(i: Item): void {
    const o = this.orders.find((q) => q.id === i.order)!; this.orders.splice(this.orders.indexOf(o), 1); this.items.splice(this.items.indexOf(i), 1); this.combo = i.perfect ? this.combo + 1 : 0; this.served++; this.stats.served++; if (i.perfect) this.stats.perfect++; this.stats.best = Math.max(this.stats.best, this.combo);
    this.eating[o.seat] = RULES.eat; if (this.gentle) { this.gentle = false; this.nextIn = 2.2; } this.emit({ t: 'slam', item: i, order: o, perfect: i.perfect, combo: this.combo });
    if (this.man.job) this.man.job = { ...this.man.job, item: 0 };
  }
  private diners(dt: number): void {
    for (let s = 0; s < 4; s++) { if (!this.eating[s]) continue; this.eating[s] = Math.max(0, this.eating[s] - dt); if (this.eating[s]) continue; this.dirty++;
      if (this.dirty > RULES.plates) { if (this.grace > 0) { this.dirty = RULES.plates; } else { this.dirty = 0; this.emit({ t: 'topple' }); this.jobs = this.jobs.filter((j) => j.verb !== 'wash'); this.break('plates', null); continue; } } this.emit({ t: 'dirty', n: this.dirty }); }
  }
  private troubles(dt: number): void {
    const e = this.trouble, k = this.k;
    if (!e) { const n = this.plan[0]; if (!n || RULES.shift - this.clock < n[1] || this.clock < 9) return; this.plan.shift(); this.begin(n[0]); return; }
    e.t += dt; if (e.state === 'warn') { if (e.t < 1.4) return; e.state = 'on'; e.t = 0; if (e.kind === 'power') this.power = false; this.emit({ t: 'trouble-on', kind: e.kind, spot: e.spot }); return; }
    if (e.state === 'handled') return; e.left -= dt / k; if (e.left > 0) return; if (this.grace > 0 && (e.kind === 'rat' || e.kind === 'fire')) { e.left = 0.01; return; }
    if (e.kind === 'glaze') for (const o of this.orders) if (!o.item) o.left = Math.max(3, o.left - o.max * 0.12);
    const kind = e.kind; this.endTrouble(kind === 'power'); if (kind === 'rat' || kind === 'fire') this.break(kind, null);
  }
  /** Start some trouble. Also used by tests and the debug menu. */
  begin(kind: EventKind): void {
    if (this.trouble) return; const busy = COOKERS.filter((s) => !this.taken(s) && (s.startsWith('oven') ? this.shift > 0 : true)), spot: Spot = kind === 'fire' ? this.rng.pick(busy.length ? busy : COOKERS) : kind === 'power' ? 'fuse' : kind === 'glaze' ? 'glaze' : 'bin', max = kind === 'rat' ? 8 : kind === 'fire' ? 9 : kind === 'power' ? 13 : 8.5;
    this.trouble = { kind, t: 0, state: 'warn', spot, left: max, max }; this.emit({ t: 'trouble', kind, spot });
  }
  private endTrouble(good: boolean): void { const e = this.trouble; if (!e) return; if (e.kind === 'power') this.power = true; this.trouble = null; this.emit({ t: 'trouble-end', kind: e.kind, spot: e.spot, good }); }
  /** The inspector writes something down, unless he owes the Lookout one. */
  break(why: Why, recipe: Recipe | null): void {
    if (this.over) return; this.grace = RULES.grace; this.history.push({ why, recipe }); if (why !== 'late') this.combo = 0;
    if (this.help && !this.favorUsed) { this.favorUsed = true; this.stats.forgiven++; this.emit({ t: 'favor', why, recipe }); return; }
    this.violations++; this.stats.violations++; this.emit({ t: 'violation', why, n: this.violations, recipe }); if (this.violations >= RULES.violations) { this.over = 'lose'; this.emit({ t: 'lost' }); }
  }
  crateOf(r: Recipe): Crate { return MENU[r].crate; }
}
export const SHIFT_COUNT = SHIFTS.length;
