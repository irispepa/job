import type { Rng } from '../../core/rng';
import { LURKERS } from './cast';
import { Battle, TEAM, TIME, force, hireChance, maxHp, movesOf, type BattleEvent, type Choice, type Game } from './sim';
import { DESK, KIOSK, type Spot } from './town';

/** Plays like somebody on a sofa: mostly sensible, often not. */
export class Bot {
  /** `focus` is how often it picks the good move. */
  constructor(private readonly rng: Rng, readonly focus = 0.6) {}
  private target = -1;
  /** Where to tap next on the map. */
  walk(g: Game): Spot {
    const crew = g.crew, fit = crew.reduce((a, w) => a + w.hp / maxHp(w), 0) / crew.length, next = g.next!, [rx, ry] = g.rivalAt(next), best = Math.max(...crew.map((w) => w.level)), foe = Math.max(...next.team.map(([, l]) => l));
    if (fit < 0.5 || (g.biscuits === 0 && g.staff.length < TEAM)) return KIOSK;
    const green = g.staff.length < TEAM ? next.id !== 'bus' || g.staff.length < 2 : best < foe - 2;
    const nice = g.signal && g.beaten.has('bus') && g.beaten.has('nan');
    if (nice && !g.trained) return DESK;
    if (green || (nice && g.staff.length < 5 && !g.owns('scone'))) {
      const open = g.lurkers.filter((l) => { const p = LURKERS[l.n].patch; if (p >= 4) return nice && g.present(l); if (!green) return false; if (p === 3) return g.beaten.has('nan'); return g.present(l) && (p === 0 || g.beaten.has('bus')); });
      let t = open.find((l) => l.n === this.target); if (!t && open.length) { t = open.sort((a, b) => (g.owns(a.id) ? 20 : 0) + Math.abs(a.x - g.x) + Math.abs(a.y - g.y) - ((g.owns(b.id) ? 20 : 0) + Math.abs(b.x - g.x) + Math.abs(b.y - g.y)))[0]; this.target = t.n; } if (t) return { x: t.x, y: t.y };
    }
    if (next.id === 'inspector' && fit < 0.85) return KIOSK; return { x: rx, y: ry };
  }
  fight(g: Game, b: Battle = g.battle!): Choice {
    const r = this.rng; if (b.need === 'pick') { const can = b.team.map((_, i) => i).filter((i) => b.canSwap(i)); return { do: 'swap', i: r.chance(this.focus) ? can.sort((x, y) => this.best(b, y) - this.best(b, x))[0] : r.pick(can) }; }
    if (!b.rival && !g.owns(b.foe.id) && g.biscuits > 0 && hireChance(b.foe, 1, b.tries) > (b.me.hp < maxHp(b.me) * 0.35 ? 0.3 : 0.55)) return { do: 'hire' };
    const ms = movesOf(b.me); if (!r.chance(this.focus)) { const i = r.int(0, ms.length - 1); return { do: 'move', i: b.usable(b.me, i) ? i : 0 }; }
    const heal = ms.findIndex((m) => m.twist === 'heal'); if (heal >= 0 && b.usable(b.me, heal) && b.me.hp < maxHp(b.me) * 0.35) return { do: 'move', i: heal };
    const score = ms.map((m) => (m.twist === 'heal' ? 0 : force(b.me, m, b.foe))); return { do: 'move', i: score.indexOf(Math.max(...score)) };
  }
  private best(b: Battle, i: number): number { const w = b.team[i]; return Math.max(...movesOf(w).map((m) => (m.twist === 'heal' ? 0 : force(w, m, b.foe)))) * (0.5 + w.hp / maxHp(w)); }
}

export const span = (events: BattleEvent[]): number => events.reduce((a, e) => a + TIME[e.k], 0);
export interface Run { won: boolean; seconds: number; longest: number; fights: number; faints: number; staff: number; level: number }
/** Keep trying, as a person would: the team and the rivals already beaten are kept. Minutes until the inspector cries. */
export function playToWin(g: Game, bot: Bot): { minutes: number; runs: number } { let seconds = 0, runs = 0; while (runs < 12) { const r = playRun(g, bot); runs++; seconds += r.seconds + 12; if (r.won) break; } return { minutes: seconds / 60, runs }; }
/** Play a whole run without a screen, with the time everything would take on one. */
export function playRun(g: Game, bot: Bot, limit = 2400): Run {
  let clock = 0, longest = 0, pause = 0; const done = (won: boolean): Run => ({ won, seconds: clock, longest, fights: g.fights, faints: g.faints, staff: g.staff.length, level: Math.max(...g.staff.map((w) => w.level)) });
  while (clock < limit) {
    clock += 1 / 60; const ev = g.step(1 / 60); if (pause > 0) pause -= 1 / 60; else { const to = bot.walk(g); if (!g.goal || g.goal.x !== to.x || g.goal.y !== to.y) g.walkTo(to.x, to.y); pause = 0.45; }
    for (const e of ev) {
      if (e.k === 'heal' || e.k === 'train') clock += TIME.text; if (e.k !== 'meet' && e.k !== 'rival') continue; if (e.k === 'rival' && (g.beaten.has(e.rival.id) || !g.ready(e.rival))) { clock += TIME.text; continue; }
      const b = e.k === 'meet' ? g.meet(e.lurker) : g.challenge(e.rival); let t = TIME.open + (b.rival ? TIME.text * 2 : 0); while (b.need !== 'over') t += TIME.think + span(g.act(bot.fight(g))); clock += t; longest = Math.max(longest, t); const how = g.settle(); if (how === 'over') return done(false); if (how === 'champion') return done(true);
    }
  }
  return done(false);
}
