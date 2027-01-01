import { clamp, ease, smooth } from '../../core/math';
import { Rng } from '../../core/rng';
import { ACTS, BH, GROUND, MID, beast, small, type Act } from './beasts';
import { THIRD, type Kind, type Species } from './cast';
import { text, width } from './font';
import { HIRED, INSPECTING, REFUSED } from './lines';
import { bust } from './people';
import { Pad, SH, SW, biscuit, kindColor, kindIcon, type Host } from './pad';
import { C, Pix, R, grain, type Ink } from './pix';
import { TIME, hireChance, matchup, maxHp, movesOf, needs, spec, type Battle, type BattleEvent, type Choice, type Game, type Side, type Wretch } from './sim';

const FLOOR = 94, PANEL = 104, XS: Record<Side, number> = { us: 58, them: 198 };
interface Doll { w: Wretch; hp: number; shown: number; level: number; xp: number; act: Act; frame: number; x: number; y: number; flash: number; here: boolean; sx: number; sy: number; gloom: boolean; brace: boolean; fade: number }
interface Bit { x: number; y: number; vx: number; vy: number; t: number; life: number; c: Ink; s: number; g: number }
interface Pop { s: string; x: number; y: number; t: number; c: Ink; big: number; life: number }
type Menu = 'moves' | 'swap' | 'pick' | null;
export type Place = 'street' | 'nice' | 'canteen';

/** One fight on screen. The rules have already decided; this tells it well. */
export class FightView {
  private us: Doll; private them: Doll; private queue: BattleEvent[] = []; private e: BattleEvent | { k: 'open' } | null = { k: 'open' }; private t = 0; private fired = new Set<number>(); private caption = ''; private bits: Bit[] = []; private pops: Pop[] = []; private rng = new Rng(5);
  private shake = 0; private punch: Side | null = null; private dark = 0; private clock = 0; private env = { y: 0, flap: 0, stamp: 0, tilt: 0, show: false }; private form = 0; private stampS = 0; private menu: Menu = null; private remark = ''; private remarkT = 0; private sendN = 0; private card: { w: Wretch; line: string } | null = null; private lastMove: Kind | null = null; private teach = '';
  hurry = 1; over = false;
  constructor(private readonly pad: Pad, private readonly game: Game, private readonly b: Battle, private readonly host: Host, private readonly place: Place) {
    this.us = this.doll(b.me, 'us'); this.them = this.doll(b.foe, 'them'); this.us.here = false; this.them.here = false; host.play(b.rival ? 'chipRival' : 'chipMeet', { gain: 0.6 });
  }
  private doll(w: Wretch, s: Side): Doll { return { w, hp: w.hp, shown: w.hp, level: w.level, xp: w.xp, act: 'idle', frame: 0, x: XS[s], y: FLOOR, flash: 0, here: true, sx: 1, sy: 1, gloom: false, brace: false, fade: 0 }; }
  get waiting(): boolean { return !this.e && !this.queue.length && !!this.menu; }
  get choosing(): Menu { return this.waiting ? this.menu : null; }
  /** What is on screen right now, for tests and pictures. */
  get beat(): string { return this.e ? `${this.e.k}:${this.t.toFixed(2)}` : this.menu ?? 'idle'; }

  private choose(c: Choice): void { if (!this.waiting) return; const ev = this.game.act(c); if (!ev.length) { this.host.play('chipNo', { gain: 0.5 }); return; } this.menu = null; this.queue = ev; this.hurry = 1; this.teach = ''; this.update(1 / 60); }
  /** Tap anywhere while things are happening to get on with it. */
  nudge(): void { if (!this.waiting) this.hurry = 2.6; }

  // ---- telling it ----
  private at(k: number, fn: () => void): void { if (this.t >= k && !this.fired.has(k)) { this.fired.add(k); fn(); } }
  private other(s: Side): Side { return s === 'us' ? 'them' : 'us'; }
  private name(s: Side): string { return spec(this[s].w).name; }
  private burst(x: number, y: number, n: number, cs: Ink[], v = 90, up = 40, g = 260, size = 2): void { for (let i = 0; i < n; i++) { const a = this.rng.range(0, 6.28), s = this.rng.range(0.3, 1) * v; this.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7 - up, t: 0, life: this.rng.range(0.3, 0.75), c: this.rng.pick(cs), s: this.rng.chance(0.4) ? size + 1 : size, g }); } }
  private pop(s: string, x: number, y: number, c: Ink, big = 1, life = 0.9): void { this.pops.push({ s, x, y, t: 0, c, big, life }); }

  /** True when the picture has changed. */
  update(dt: number): boolean {
    const d0 = dt; dt *= this.e?.k === 'offer' ? Math.min(this.hurry, 1.7) : this.hurry; this.clock += d0;
    for (const d of [this.us, this.them]) { d.flash = Math.max(0, d.flash - d0); const k = d.hp - d.shown; d.shown = Math.abs(k) < 0.15 ? d.hp : d.shown + k * Math.min(1, d0 * 9); } this.shake = Math.max(0, this.shake - d0 * 5); this.remarkT = Math.max(0, this.remarkT - dt);
    for (const p of this.bits) { p.t += d0; p.vy += p.g * d0; p.x += p.vx * d0; p.y += p.vy * d0; if (p.y > FLOOR + 6 && p.vy > 0) { p.y = FLOOR + 6; p.vy *= -0.3; p.vx *= 0.5; } } this.bits = this.bits.filter((p) => p.t < p.life); for (const p of this.pops) p.t += d0; this.pops = this.pops.filter((p) => p.t < p.life);
    if (this.e) { this.t += dt; if (this.run()) this.e = null; return true; } if (this.queue.length) { this.e = this.queue.shift()!; this.t = 0; this.fired.clear(); this.run(); return true; }
    if (!this.menu && !this.over) { if (this.b.need === 'over') this.over = true; else { this.menu = this.b.need === 'pick' ? 'pick' : 'moves'; this.hurry = 1; this.caption = ''; this.lesson(); } return true; }
    return this.bits.length > 0 || this.pops.length > 0 || this.us.shown !== this.us.hp || this.them.shown !== this.them.hp || this.shake > 0;
  }
  private lesson(): void { const h = this.host; this.teach = ''; if (this.menu !== 'moves') return; if (!h.seen('lookout.move')) { const fit = movesOf(this.b.me).map((m) => (m.kind ? matchup(m.kind, spec(this.b.foe).kind) : 1)); this.teach = fit.some((k) => k > 1.2) ? 'Green arrow:\nhits hard' : fit.some((k) => k < 0.8) ? 'Red arrow:\nhits soft' : 'Pick any\nmove'; } else if (!this.b.rival && !this.game.owns(this.b.foe.id) && this.game.biscuits > 0 && !h.seen('lookout.hire') && hireChance(this.b.foe) > 0.45) this.teach = 'It is tired.\nOffer a job!'; }

  /** Advance the current beat. True when it is finished. */
  private run(): boolean {
    const e = this.e!, t = this.t, { us, them, host } = this;
    switch (e.k) {
      case 'open': {
        const r = this.b.rival, name = r ? r.name : spec(this.b.foe).name, lag = r ? 0.5 : 0; this.caption = r ? `${name} wants a fight.` : this.game.owns(this.b.foe.id) ? `Another ${name}. Awkward.` : `A wretch! It is ${name}.`;
        this.at(0.45 + lag, () => { them.here = true; host.play('chipHop', { gain: 0.4 }); if (!r) this.burst(XS.them, FLOOR - 4, 16, ['leaf', 'teal', 'mint'], 110, 60); }); this.at(0.75 + lag, () => { us.here = true; host.play('chipHop', { gain: 0.4, rate: 0.85 }); }); this.arrive(them, t - 0.45 - lag, 1); this.arrive(us, t - 0.75 - lag, -1); if (t > 0.9 && !r) this.caption = spec(this.b.foe).line; return t > (r ? 1.85 : TIME.open + 0.6);
      }
      case 'send': { const d = this[e.side]; this.at(0.001, () => { const w = e.side === 'us' ? this.b.team[e.i] : this.b.foes[e.i]; Object.assign(d, this.doll(w, e.side)); this.caption = e.side === 'us' ? `In you go, ${spec(w).name}.` : `Next up: ${spec(w).name}.`; host.play('chipHop', { gain: 0.5 }); if (e.side === 'them' && this.b.rival?.id === 'inspector') { this.remark = INSPECTING[Math.min(INSPECTING.length - 1, e.i)]; this.remarkT = 1.9; this.sendN = e.i; } }); this.arrive(d, t, e.side === 'us' ? -1 : 1); return t > TIME.send + (this.b.rival?.id === 'inspector' && e.side === 'them' ? 1.1 : 0); }
      case 'move': {
        const d = this[e.side], s = e.side === 'us' ? 1 : -1; this.at(0.001, () => { this.caption = `${this.name(e.side)}: ${e.move.name}`; this.lastMove = e.move.kind; host.play('chipWind', { gain: 0.4 }); });
        if (e.move.twist === 'heal') { d.act = 'idle'; d.sy = 1 + Math.sin(t * 24) * 0.05; return t > TIME.move * 0.6; }
        const k = t / TIME.move; if (k < 0.66) { d.act = 'wind'; d.frame = k < 0.25 ? 0 : 1; d.x = XS[e.side] - s * smooth(k / 0.5) * 12; } else { d.act = 'lunge'; d.frame = 0; const q = (k - 0.66) / 0.34; d.x = XS[e.side] + s * (-12 + q * q * 74); d.y = FLOOR - Math.sin(q * Math.PI * 0.7) * 10; } this.punch = e.side; return k >= 1;
      }
      case 'hit': return this.hit(e, t);
      case 'heal': { const d = this[e.side]; this.at(0.001, () => { d.hp = e.hp; d.act = 'cheer'; host.play('chipHeal', { gain: 0.5 }); this.pop(e.by ? `+${e.by}` : 'FULL', d.x, FLOOR - 62, 'mint', 2); }); this.at(0.1, () => this.burst(d.x, FLOOR - 24, 12, ['mint', 'cream', 'leaf'], 50, 60, -40)); d.frame = Math.floor(t * 8); d.sy = 1 + Math.sin(t * 20) * 0.06 * (1 - t / TIME.heal); if (t > TIME.heal) { d.act = 'idle'; d.sy = 1; return true; } return false; }
      case 'mood': { const d = this[e.side]; this.at(0.001, () => { if (e.twist === 'gloom') { d.gloom = true; this.pop('GLOOMY', d.x, FLOOR - 64, 'fog'); host.play('chipGloom', { gain: 0.5 }); this.caption = `${this.name(e.side)} feels low. Hits softer.`; } else { d.brace = true; this.pop('BRACED', d.x, FLOOR - 64, 'cream'); host.play('chipWind', { gain: 0.5, rate: 0.7 }); this.caption = `${this.name(e.side)} is ready for it.`; } }); return t > TIME.mood + 0.25; }
      case 'faint': { const d = this[e.side]; this.at(0.001, () => { this.caption = e.side === 'us' ? `${this.name(e.side)} has gone home.` : `${this.name(e.side)} has clocked off.`; d.act = 'faint'; host.play('chipFaint', { gain: 0.55 }); }); d.frame = Math.min(3, Math.floor(t / 0.11)); this.at(0.33, () => { this.shake = 0.5; host.jolt(0.25); this.burst(d.x, FLOOR, 10, ['cream', 'fog'], 60, 20, 60); }); if (t > TIME.faint - 0.25) d.fade = clamp((t - TIME.faint + 0.25) / 0.25); if (t > TIME.faint) { d.here = false; return true; } return false; }
      case 'offer': return this.offer(e.ok, e.wobbles, t);
      case 'xp': { if (e.i !== this.b.us) return true; this.at(0.001, () => { us.xp += e.by; host.play('chipXp', { gain: 0.3 }); this.pop(`+${e.by}`, 40, 42, 'lemon'); }); return t > TIME.xp; }
      case 'level': { if (this.card) return true; const w = this.b.team[e.i], mine = e.i === this.b.us && us.here; this.at(0.001, () => { this.caption = `${spec(w).name} is level ${e.level} now.`; if (mine) { us.level = e.level; us.xp = 0; us.hp = Math.min(maxHp({ ...us.w, level: e.level }), us.hp + 3); us.act = 'cheer'; } host.play('chipLevel', { gain: 0.55 }); host.jolt(0.18); this.pop(mine ? 'LEVEL UP' : `${spec(w).name} UP`, mine ? us.x : 128, mine ? FLOOR - 74 : 52, 'lemon', mine ? 2 : 1, 1.1); this.burst(mine ? us.x : 128, mine ? FLOOR - 30 : 56, 18, ['lemon', 'cream', 'mustard'], 100, 70, 120); }); if (mine) us.frame = Math.floor(t * 7); if (e.move && t > 0.6) this.caption = `${spec(w).name} learned ${e.move.name}!`; const done = t > (mine ? TIME.level : 0.55) + (e.move ? 0.9 : 0); if (done && mine) us.act = 'idle'; return done; }
      case 'end': { if (e.how === 'hired') return true; this.at(0.001, () => { this.caption = e.how === 'won' ? 'You win. Nobody claps.' : e.how === 'lost' ? 'Everyone has gone home.' : 'You left. Quickly.'; host.play(e.how === 'won' ? 'chipWin' : e.how === 'lost' ? 'chipLose' : 'chipHop', { gain: 0.6 }); if (e.how === 'fled') us.here = false; if (e.how === 'won') us.act = 'cheer'; }); us.frame = Math.floor(t * 6); return t > TIME.end + 0.5; }
    }
  }
  private arrive(d: Doll, t: number, side: number): void { if (t < 0) return; const k = clamp(t / 0.34); d.x = (d === this.us ? XS.us : XS.them) + side * (1 - k) * 70; d.y = FLOOR - Math.sin(k * Math.PI) * 22; const s = clamp((t - 0.34) / 0.3); d.sy = k < 1 ? 1.12 : 1 - Math.sin(s * Math.PI) * 0.22 * (1 - s * 0.4); d.sx = 2 - d.sy; if (s >= 1) d.sx = d.sy = 1; }

  private hit(e: BattleEvent & { k: 'hit' }, t: number): boolean {
    const d = this[e.side], from = this[this.other(e.side)], s = e.side === 'them' ? 1 : -1, size = e.mult > 1.2 ? 1 : e.mult < 0.8 ? 0.45 : 0.7;
    if (e.recoil) { this.at(0.001, () => { d.hp = e.hp; d.flash = 0.1; this.pop(`-${e.dmg}`, d.x, FLOOR - 56, 'coral'); this.caption = `${this.name(e.side)} overdid it.`; this.host.play('chipHit', { gain: 0.35, rate: 1.3 }); }); return t > TIME.hit * 0.8; }
    this.at(0.001, () => {
      d.hp = e.hp; d.flash = 0.09; d.act = 'hurt'; d.brace = false; this.shake = 0.5 + size * 0.7; this.host.freeze(Math.round(2 + size * 4)); this.host.jolt(0.3 + size * 0.5, s); this.host.play(e.mult > 1.2 ? 'chipBig' : 'chipHit', { gain: 0.5 + size * 0.3, rate: e.mult < 0.8 ? 0.75 : 1 });
      const k = this.lastMove, cs: Ink[] = k ? [...kindColor[k], 'white'] : ['cream', 'steel', 'white']; this.burst(d.x - s * 12, FLOOR - 32, 8 + Math.round(size * 18), cs, 90 + size * 90, 50, k === 'sticky' ? 120 : 300, size > 0.9 ? 3 : 2);
      this.pop(String(e.dmg), d.x - s * 40, FLOOR - 40, e.mult > 1.2 ? 'lemon' : e.mult < 0.8 ? 'fog' : 'white', e.mult > 1.2 ? 3 : 2, 0.95); if (e.mult > 1.2) this.caption = `${spec(d.w).kind === 'crispy' ? 'Soggy ruins crispy' : spec(d.w).kind === 'sticky' ? 'Crumbs ruin sticky' : 'Sticky soaks up soggy'}!`; else if (e.mult < 0.8) this.caption = 'It barely noticed.';
    });
    const k = t / TIME.hit, rec = Math.exp(-t * 7) * Math.cos(t * 16); d.x = XS[e.side] + s * (size * 20 * Math.min(1, t * 24) * rec); d.frame = k < 0.35 ? 0 : 1; d.sx = 1 + Math.exp(-t * 12) * 0.25 * Math.cos(t * 34); d.sy = 2 - d.sx;
    if (this.punch) { const back = smooth(clamp(t / 0.28)), fs = this.punch === 'us' ? 1 : -1; from.act = t < 0.16 ? 'lunge' : 'idle'; from.frame = 1; from.x = XS[this.punch] + fs * 62 * (1 - back); from.y = FLOOR - Math.sin(back * Math.PI) * 8; }
    if (k > 0.75 && d.hp > 0) d.act = 'idle'; if (k < 1) return false; d.x = XS[e.side]; d.sx = d.sy = 1; if (d.hp > 0) d.act = 'idle'; from.x = XS[this.other(e.side)]; from.y = FLOOR; from.act = 'idle'; this.punch = null; return true;
  }

  /** The big one. Form, biscuit, envelope, stamp, wobble, wobble, hold your breath. */
  private offer(ok: boolean, wobbles: number, t: number): boolean {
    const { them, host, env } = this, hold = 1.72 + wobbles * 0.56, end = hold + (ok ? 0.72 : 0.3);
    this.at(0.001, () => { this.caption = `Dear ${this.name('them')}...`; host.moment('offer'); host.play('chipPaper', { gain: 0.6 }); Object.assign(env, { show: true, y: 44, flap: 0, stamp: 0, tilt: 0 }); });
    if (t < 1.08) { this.form = ease.out(clamp(t / 0.26)); env.y = t < 0.94 ? 44 - 18 * ease.back(clamp((t - 0.42) / 0.28)) : 26 * (1 - clamp((t - 0.94) / 0.12)); } if (t < 0.72) { them.act = t > 0.16 ? 'keen' : 'idle'; them.frame = Math.floor(t * 9); } this.at(0.3, () => host.play('chipHop', { gain: 0.35, rate: 1.4 }));
    if (t >= 0.72 && t < 0.92) { const k = smooth((t - 0.72) / 0.2); them.act = 'keen'; them.sy = 1 + k * 0.3; them.sx = 1 - k * 0.2; them.y = FLOOR - k * 16; } else if (t >= 0.92 && t < 1.08) { const k = ((t - 0.92) / 0.16) ** 2; them.sy = 1.3 - k * 1.1; them.sx = 0.8 - k * 0.1; them.y = FLOOR - 16 + k * 8; them.act = 'hurt'; }
    this.at(1.08, () => { them.here = false; this.form = 0; env.flap = 1; host.moment('shut'); host.play('chipShut', { gain: 0.8 }); this.shake = 0.7; this.burst(XS.them, FLOOR - 26, 10, ['cream', 'sand', 'white'], 90, 50); });
    if (t > 1.08 && t < 1.3) env.tilt = 0.18 * Math.cos((t - 1.08) * 40) * (1 - (t - 1.08) / 0.22); else if (t < 1.8) env.tilt = 0;
    if (t > 1.2 && t < 1.42) this.stampS = smooth((t - 1.2) / 0.22) ** 2; this.at(1.42, () => { env.stamp = 1; host.moment('stamp'); host.play('chipStamp', { gain: 1 }); host.play('stamp', { gain: 0.5 }); this.shake = 1.2; this.burst(XS.them, FLOOR - 18, 16, ['rose', 'glaze', 'cream'], 130, 30); }); if (t > 1.42) this.stampS = Math.max(0, 1 - (t - 1.46) / 0.16); if (t > 1.42 && t < 1.6) env.y = Math.sin(((t - 1.42) / 0.18) * Math.PI) * 4;
    for (let i = 0; i < wobbles; i++) { const a = 1.8 + i * 0.56, q = (t - a) / 0.42; this.at(a, () => { host.moment('wobble'); host.play('chipWobble', { gain: 0.6, rate: 1 + i * 0.12 }); this.caption = i ? '...and one biscuit...' : 'One form...'; }); if (q >= 0 && q < 1) env.tilt = Math.sin(q * Math.PI * 3) * 0.3 * (1 - q) * (i ? -1 : 1); }
    if (t > hold) { this.dark = Math.min(1, (t - hold) / 0.3); this.at(hold, () => { this.caption = '. . .'; if (ok) host.moment('breath'); }); env.tilt = t > hold + 0.2 ? Math.sin(t * 60) * 0.02 : 0; }
    if (!ok) { this.at(end, () => { env.show = false; them.here = true; them.sx = them.sy = 1; host.moment('refused'); host.play('chipRip', { gain: 0.8 }); this.shake = 0.9; this.caption = this.rng.pick(REFUSED).replace('{w}', this.name('them')); this.burst(XS.them, FLOOR - 24, 26, ['cream', 'sand', 'white', 'rose'], 150, 60, 130, 3); }); if (t > end) { const k = clamp((t - end) / 0.4); this.dark = 0; them.y = FLOOR - Math.sin(k * Math.PI) * 18; them.act = k < 0.6 ? 'lunge' : 'idle'; } return t > end + 1.35; }
    this.at(end, () => { env.show = false; this.stampS = 0; them.here = true; them.act = 'cheer'; them.sx = them.sy = 1; this.card = { w: them.w, line: this.rng.pick(HIRED) }; host.moment('caught'); host.play('chipCaught', { gain: 1 }); host.mark('lookout.hire'); this.shake = 1.6; this.burst(XS.them, FLOOR - 30, 60, ['lemon', 'cream', 'glaze', 'mint', 'mustard'], 230, 70, 200, 3); });
    if (t > end) { const k = t - end; this.dark = 0; this.us.here = false; them.x = XS.them + (128 - XS.them) * ease.back(clamp(k / 0.4)); them.y = FLOOR - 4 - Math.abs(Math.sin(k * 6)) * 12 * Math.exp(-k * 0.7); them.frame = Math.sin(k * 6) > 0.2 ? 1 : 0; if (this.rng.chance(0.3)) this.bits.push({ x: this.rng.range(20, 236), y: -4, vx: this.rng.range(-14, 14), vy: this.rng.range(20, 60), t: 0, life: 2, c: this.rng.pick(['dough', 'sand', 'crust']), s: 3, g: 60 }); }
    return t > end + 2.6;
  }

  // ---- drawing ----
  draw(): void {
    const { pad } = this, g = pad.g, amp = this.shake * 4, n = Math.round(this.clock * 60), ox = amp ? Math.round((grain(n, 1) - 0.5) * amp * 2) : 0, oy = amp ? Math.round((grain(n, 2) - 0.5) * amp) : 0, won = !!this.card; g.save(); g.beginPath(); g.rect(0, 0, SW, PANEL); g.clip(); g.translate(ox, oy); g.drawImage(backdrop(this.place), 0, 0);
    if (won) this.glory(); if (this.dark) { g.globalAlpha = this.dark * 0.82; pad.fill('ink', -9, -9, SW + 18, SH); g.globalAlpha = 1; }
    if (this.env.show && !this.env.flap) this.envelope(true); for (const s of ['them', 'us'] as Side[]) { const d = this[s]; if (d.here && !(this.dark && s === 'us')) this.figure(d, s === 'them'); } this.envelope(false); for (const p of this.bits) { g.globalAlpha = p.t > p.life * 0.7 ? 0.6 : 1; pad.fill(p.c, p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); } g.globalAlpha = 1;
    for (const p of this.pops) { const k = p.t / p.life, up = ease.out(clamp(p.t / 0.25)) * 12 + k * 4, grow = p.t < 0.05 ? p.big + 1 : p.big; text(g, p.s, clamp(p.x, 26, SW - 26), p.y - up, p.c, { edge: 'ink', big: grow, align: 'c' }); } g.restore();
    const intro = this.e?.k === 'open' && !!this.b.rival && this.t < 1.35; if (!won && !intro) { this.tag(this.us, 3, true); this.tag(this.them, SW - 109, false); } if (this.remarkT > 0) this.say(); if (intro) this.intro(); this.panel();
  }
  private figure(d: Doll, flip: boolean): void {
    const { pad } = this, g = pad.g, f = d.act === 'idle' ? Math.floor(pad.tick / 2 + (flip ? 2 : 0)) % 4 : d.frame, img = beast(d.w.id, d.act, f, flip, d.flash > 0 ? 'white' : null), w = img.width * d.sx, h = BH * d.sy, x = d.x - MID * d.sx, y = d.y - GROUND * d.sy; g.globalAlpha = 0.3 * (1 - d.fade); const sw = 46 * d.sx * clamp(1 - (FLOOR - d.y) / 80, 0.4, 1); pad.fill('ink', d.x - sw / 2, FLOOR - 1, sw, 3); pad.fill('ink', d.x - sw / 2 + 4, FLOOR - 2, sw - 8, 5); g.globalAlpha = 1 - d.fade; g.drawImage(img, Math.round(x), Math.round(y + d.fade * 8), Math.round(w), Math.round(h)); g.globalAlpha = 1;
    if (d.gloom) { const cx = Math.round(d.x), cy = Math.round(d.y - 62 * d.sy); pad.fill('slate', cx - 9, cy, 18, 4); pad.fill('slate', cx - 6, cy - 3, 12, 4); pad.fill('steel', cx - 6, cy - 2, 7, 2); for (let i = 0; i < 3; i++) pad.fill('sky', cx - 6 + i * 6, cy + 5 + ((pad.tick + i * 2) % 4) * 2, 1, 2); } if (d.brace) { g.globalAlpha = 0.5; pad.fill('cream', d.x + (flip ? -36 : 34), d.y - 46, 3, 44); g.globalAlpha = 1; }
  }
  private tag(d: Doll, x: number, mine: boolean): void {
    const { pad } = this, g = pad.g, top = maxHp({ ...d.w, level: d.level }); pad.paper(x, 2, 106, 28); g.drawImage(kindIcon(spec(d.w).kind), x + 4, 4); text(g, spec(d.w).name, x + 20, 4, 'ink'); text(g, `L${d.level}`, x + 101, 4, 'crust', { align: 'r' }); const k = d.shown / top; pad.bar(x + 20, 17, 48, k, k > 0.5 ? 'leaf' : k > 0.25 ? 'mustard' : 'tomato', 'plum', 5); text(g, `${Math.ceil(d.shown)}/${top}`, x + 101, 14, 'ink', { align: 'r' }); if (mine) pad.fill('sky', x + 20, 24, Math.round(48 * clamp(d.xp / needs(d.level))), 1);
  }
  private say(): void { const { pad } = this, g = pad.g, k = ease.back(clamp((1.9 - this.remarkT) / 0.25)) * (this.remarkT < 0.2 ? this.remarkT / 0.2 : 1); g.drawImage(bust('inspector', this.sendN > 1 ? 'cross' : 'calm', (pad.tick >> 2) & 1), Math.round(SW - 72 * k), PANEL - 72); pad.paper(38, 42 + (1 - k) * 60, 148, 30); pad.words(this.remark, 46, 46 + (1 - k) * 60, 134); }
  private intro(): void { const { pad, t } = this, g = pad.g, r = this.b.rival!, k = ease.back(clamp(t / 0.3)) * (t > 1.1 ? 1 - clamp((t - 1.1) / 0.2) : 1); if (k <= 0) return; for (let i = 0; i < 7; i++) pad.fill(i % 2 ? 'rose' : 'glaze', SW - k * (150 + i * 6 + (i % 2) * 14), i * 15, 260, 15); g.drawImage(bust(r.id, 'smug'), Math.round(SW - 90 * k), PANEL - 72); pad.fill('ink', SW - k * 186, 34, 200, 21); text(g, r.name, SW - 186 * k + 10, 40, 'lemon'); text(g, 'versus you', SW - 186 * k + 16 + width(r.name), 40, 'cream'); g.drawImage(beast(this.b.me.id, 'wind', 0, false), Math.round(-76 + 90 * k), PANEL - 66); }
  private glory(): void { const { pad } = this, g = pad.g; pad.fill('rose', -9, -9, SW + 18, 120); g.fillStyle = C.glaze; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + this.clock * 0.7, b = a + Math.PI / 12; g.beginPath(); g.moveTo(128, 62); g.lineTo(128 + Math.cos(a) * 220, 62 + Math.sin(a) * 220); g.lineTo(128 + Math.cos(b) * 220, 62 + Math.sin(b) * 220); g.fill(); } text(g, 'HIRED!', 128, 3 + Math.round(Math.sin(this.clock * 5) * 2), 'lemon', { big: 3, edge: 'ink', align: 'c' }); pad.fill('ink', 76, FLOOR - 2, 104, 5); pad.fill('cream', 78, FLOOR - 3, 100, 4); }
  /** `back` is the open flap, drawn behind whoever is climbing in. */
  private envelope(back: boolean): void {
    const { pad, env } = this, g = pad.g, x = XS.them, y = FLOOR + 2, w = 62, h = 38;
    if (env.show) { g.save(); g.translate(x, y + Math.round(env.y)); g.rotate(env.tilt); g.strokeStyle = C.ink; g.lineWidth = 1; if (back) { g.fillStyle = C.sand; g.beginPath(); g.moveTo(-w / 2, -h); g.lineTo(0, -h * 1.66); g.lineTo(w / 2, -h); g.closePath(); g.fill(); g.stroke(); pad.fill('dough', -w / 2, -h, w, 12); } else { pad.fill('ink', -w / 2 - 1, -h - (env.flap ? 1 : 0), w + 2, h + 2); pad.fill('paper', -w / 2, -h, w, h); g.fillStyle = C.sand; g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(0, -h * 0.55); g.lineTo(w / 2, 0); g.fill(); if (env.flap) { g.fillStyle = C.cream; g.beginPath(); g.moveTo(-w / 2, -h); g.lineTo(0, -h * 0.38); g.lineTo(w / 2, -h); g.closePath(); g.fill(); g.stroke(); } if (env.stamp) { g.rotate(-0.16); pad.fill('rose', -21, -25, 42, 15); pad.fill('cream', -19, -23, 38, 11); text(g, 'OFFER', 0, -22, 'rose', { align: 'c' }); } } g.restore(); }
    if (back) return; if (this.form > 0 && !env.flap) { const fx = x - 100 + this.form * 48; pad.paper(fx - 13, FLOOR - 36, 24, 31, 'white', 'fog'); for (let i = 0; i < 4; i++) pad.fill('steel', fx - 9, FLOOR - 30 + i * 5, i === 3 ? 8 : 15, 1); pad.fill('tomato', fx - 9, FLOOR - 12, 6, 2); g.drawImage(biscuit(), Math.round(fx + 2), FLOOR - 14 + Math.round(Math.sin(this.t * 20))); }
    if (this.stampS > 0) { const k = this.stampS, yy = this.t < 1.46 ? -50 + k * (FLOOR - 24) : FLOOR - 74 - (1 - k) * 60; g.globalAlpha = 0.3; pad.fill('ink', x - 22 * k, FLOOR - 16, 44 * k, 6); g.globalAlpha = 1; pad.fill('ink', x - 8, yy, 16, 32); pad.fill('crust', x - 7, yy, 14, 31); pad.fill('dough', x - 5, yy, 4, 31); pad.fill('ink', x - 23, yy + 30, 46, 15); pad.fill('tomato', x - 22, yy + 31, 44, 9); pad.fill('coral', x - 22, yy + 31, 44, 2); pad.fill('rose', x - 22, yy + 40, 44, 4); }
  }

  /** Bottom third: big buttons when it is your turn, words when it is not. */
  private panel(): void {
    const { pad, b } = this, g = pad.g; pad.fill('ink', 0, PANEL, SW, SH - PANEL); pad.fill('dusk', 0, PANEL + 1, SW, 1); pad.fill('night', 0, PANEL + 2, SW, SH - PANEL - 2);
    if (this.card) { const s = spec(this.card.w); pad.paper(6, PANEL + 5, SW - 12, 46); g.drawImage(kindIcon(s.kind), 14, PANEL + 11); text(g, `${s.name}  L${this.card.w.level}`, 31, PANEL + 12, 'ink'); text(g, this.card.line, SW - 14, PANEL + 12, 'rose', { align: 'r' }); text(g, s.line, 14, PANEL + 28, 'cocoa'); return; }
    if (!this.waiting) { pad.paper(6, PANEL + 7, SW - 12, 42); pad.words(this.caption, 128, PANEL + (width(this.caption) > SW - 34 ? 17 : 22), SW - 34, 'ink', 'c'); return; }
    if (this.menu === 'moves') {
      const ms = movesOf(b.me); ms.forEach((m, i) => { const fit = m.kind ? matchup(m.kind, spec(b.foe).kind) : 1, can = b.usable(b.me, i); pad.button(`m${i}`, m.name, 3 + i * 84, PANEL + 3, 82, 26, can ? () => { this.host.mark('lookout.move'); this.choose({ do: 'move', i }); } : null, { icon: kindIcon(m.kind), mark: fit > 1.2 ? 1 : fit < 0.8 ? -1 : 0, color: m.kind ? (m.kind === 'soggy' ? 'ice' : m.kind === 'crispy' ? 'lemon' : 'blush') : 'cream', low: m.kind ? (m.kind === 'soggy' ? 'sky' : m.kind === 'crispy' ? 'mustard' : 'glaze') : 'sand' }); }); if (ms.length < 3) text(g, `at level ${THIRD}`, 212, PANEL + 12, 'lilac', { align: 'c' });
      const own = this.game.owns(b.foe.id), chance = hireChance(b.foe, 1, b.tries), none = this.game.biscuits <= 0, y = PANEL + 29; if (!b.rival) pad.button('hire', own ? 'ALREADY HIRED' : none ? 'NO BISCUITS' : `OFFER JOB: ${chance > 0.8 ? 'KEEN' : chance > 0.55 ? 'TEMPTED' : chance > 0.35 ? 'UNSURE' : 'PROUD'}`, 3, y, 139, 26, own || none ? null : () => this.choose({ do: 'hire' }), { color: 'mint', low: 'leaf', icon: biscuit() }); else pad.words(b.rival.id === 'inspector' ? 'No job offers. He is watching.' : 'They already have a job.', 9, y + 2, 134, 'fog');
      const spare = b.team.some((_, i) => b.canSwap(i)); pad.button('swap', 'SWAP', 144, y, 54, 26, spare ? () => { this.menu = 'swap'; this.host.play('chipTap', { gain: 0.4 }); } : null); pad.button('run', b.rival ? 'NO EXIT' : 'LEAVE', 200, y, 53, 26, b.rival ? null : () => this.choose({ do: 'run' }));
      if (this.teach) { const bob = (pad.tick >> 2) & 1; pad.paper(86, 36 + bob, 84, 32, 'lemon', 'mustard'); pad.words(this.teach, 128, 40 + bob, 80, 'ink', 'c'); }
      return;
    }
    const pick = this.menu === 'pick', list = b.team.map((w, i) => ({ w, i })).filter(({ i }) => i !== b.us), cw = pick ? 124 : 94; if (pick) { pad.paper(66, PANEL - 17, 124, 17, 'lemon', 'mustard'); text(g, 'Who goes in next?', 128, PANEL - 13, 'ink', { align: 'c' }); }
    list.forEach(({ w, i }, n) => { const x = 3 + n * (cw + 2), y = PANEL + 3, can = b.canSwap(i); pad.button(`p${i}`, '', x, y, cw, 51, can ? () => this.choose({ do: 'swap', i }) : null); g.globalAlpha = can ? 1 : 0.5; g.drawImage(small(w.id), x + 2, y + 8); g.globalAlpha = 1; text(g, spec(w).name, x + 41, y + 6, 'ink'); text(g, `L${w.level}`, x + 41, y + 18, 'crust'); g.drawImage(kindIcon(spec(w).kind), x + 58, y + 16); pad.bar(x + 42, y + 35, cw - 50, w.hp / maxHp(w), w.hp > maxHp(w) / 2 ? 'leaf' : 'mustard'); });
    if (!pick) pad.button('back', 'BACK', SW - 59, PANEL + 3, 56, 51, () => { this.menu = 'moves'; this.host.play('chipTap', { gain: 0.4 }); }, { color: 'blush', low: 'glaze' });
  }
}
const sets = new Map<string, HTMLCanvasElement>();
/** Where the fight is: painted once. */
function backdrop(place: Place): HTMLCanvasElement {
  let c = sets.get(place); if (c) return c; const p = new Pix(SW, PANEL);
  if (place === 'canteen') { for (let y = 0; y < 70; y++) for (let x = 0; x < SW; x++) { const r = (y / 6) | 0, o = (x + (r % 2) * 7) % 14; p.px(x, y, y % 6 === 5 || o === 13 ? 'glaze' : grain(((x + (r % 2) * 7) / 14) | 0, r, 3) > 0.8 ? 'cream' : 'blush'); } for (const x of [20, 74, 128, 182]) { p.box(x, 30, 40, 27, 'cream').box(x + 2, 32, 36, 23, 'lemon').box(x + 19, 32, 2, 23, 'cream'); p.part(R.dark, (q) => { q.oval(x + 12, 50, 5, 5); q.oval(x + 28, 50, 5, 5); }, { deep: 0 }); } for (let i = 0; i < 33; i++) p.part(R.gum, (q) => q.oval(i * 8, 26, 5, 3 + ((i * 5) % 5)), { deep: 1 }); p.box(0, 68, SW, 4, 'rose').box(0, 72, SW, 1, 'ink'); for (let y = 73; y < PANEL; y++) for (let x = 0; x < SW; x++) { const d = (y - 73) / 31, u = (x - 128) / (1 + d * 1.2), v = d * d * 5 + d * 3; p.px(x, y, (Math.floor((u + 400) / 12) + Math.floor(v)) % 2 ? 'white' : 'fog'); } } else {
    const nice = place === 'nice', bands: Ink[] = nice ? ['lilac', 'glaze', 'blush', 'cream'] : ['dusk', 'lilac', 'blush', 'cream']; for (let y = 0; y < 64; y++) for (let x = 0; x < SW; x++) { const v = (y / 64) * 4 - 0.5, i = Math.floor(v), f = v - i, q = f > 0.5 + (((x + y * 2) % 4) - 1.5) * 0.13 ? i + 1 : i; p.px(x, y, bands[clamp(q, 0, 3)]); }
    for (let i = 0; i < 22; i++) { const w = 9 + grain(i, 1) * 14, h = 14 + grain(i, 2) * 26, x = i * 12 - 4; p.box(x, 62 - h, w, h, nice ? 'rose' : 'dusk'); for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) if (grain(i * 3 + a, b, 5) > 0.55 && a * 4 + 5 < w && b * 6 + 6 < h) p.box(x + 2 + a * 4, 65 - h + b * 6, 2, 3, 'lemon'); } p.part(nice ? R.gum : R.hedge, (q) => { for (let i = 0; i < 20; i++) q.oval(i * 14, 64 - (i % 3) * 2, 11, 9); q.box(0, 64, SW, 14, 'ink'); }, { deep: 4 });
    for (let y = 74; y < PANEL; y++) for (let x = 0; x < SW; x++) { const n = grain(x >> 1, y); p.px(x, y, nice ? ((x + y * 2) % 24 === 0 || (x - y * 2 + 400) % 24 === 0 ? 'glaze' : (((x + y * 2) / 24) | 0) % 2 ? 'blush' : 'cream') : y < 77 ? 'moss' : n > 0.9 ? 'mint' : n < 0.1 ? 'teal' : 'leaf'); }
    for (const x of [XS.us, XS.them]) { p.oval(x, FLOOR, 46, 8, nice ? 'glaze' : 'teal'); p.oval(x, FLOOR - 1, 44, 7, nice ? 'cream' : 'paper'); for (let i = -5; i < 6; i++) { const q = Math.sqrt(Math.max(0, 1 - (i / 5.6) ** 2)); p.box(x + i * 8, FLOOR - 1 - Math.round(q * 6), 1, Math.round(q * 11), nice ? 'blush' : 'sand'); } }
  } sets.set(place, (c = p.canvas())); return c;
}
export const strikeSets = (): void => sets.clear();
/** Paint one frame of each pose ahead of time. */
export const warmFrames = (ids: Species[]): void => { for (const id of ids) for (const a of Object.keys(ACTS) as Act[]) for (const flip of [false, true]) beast(id, a, 0, flip); for (const q of ['street', 'nice', 'canteen'] as Place[]) backdrop(q); };
