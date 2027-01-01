import { beast, small } from './beasts';
import { SPECS } from './cast';
import { text } from './font';
import { Pad, SH, SW, kindIcon, type Host } from './pad';
import { TEAM, maxHp, spec, type Game } from './sim';

/** The staff board: three on duty, the rest on a bench, and gaps for the ones not met. */
export class StaffView {
  done = false; private pick: number | null = null; private shown: number;
  constructor(private readonly pad: Pad, private readonly game: Game, private readonly host: Host) { this.shown = game.team[0]; }
  private tap(who: number): void {
    const g = this.game; if (this.pick === null || this.pick === who) { this.pick = this.pick === who ? null : who; this.shown = who; this.host.play('chipTap', { gain: 0.4 }); return; }
    const a = g.team.indexOf(this.pick), b = g.team.indexOf(who); if (a >= 0) g.assign(a, who); else if (b >= 0) g.assign(b, this.pick); else { this.pick = who; this.shown = who; this.host.play('chipTap', { gain: 0.4 }); return; } this.pick = null; this.host.play('chipHop', { gain: 0.5 }); this.host.save();
  }
  draw(): void {
    const { pad, game } = this, g = pad.g; pad.fill('pine'); for (let y = 0; y < SH; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < SW; x += 8) pad.fill('moss', x, y, 2, 2); const w = game.staff[this.shown], s = spec(w);
    pad.paper(3, 3, 222, 27); g.drawImage(kindIcon(s.kind), 7, 4); text(g, `${s.name}  L${w.level}`, 24, 5, 'ink'); text(g, `${w.hp}/${maxHp(w)}`, 219, 5, 'crust', { align: 'r' }); text(g, s.line, 9, 17, 'cocoa'); pad.button('close', 'X', 227, 3, 27, 27, () => { this.done = true; this.host.play('chipTap', { gain: 0.4 }); }, { color: 'blush', low: 'glaze' });
    for (let i = 0; i < TEAM; i++) { const who = game.team[i], x = 3 + i * 84; if (who === undefined) { pad.paper(x, 33, 82, 62, 'moss', 'pine'); text(g, 'VACANCY', x + 41, 58, 'mint', { align: 'c' }); continue; } const m = game.staff[who], on = this.pick === who; pad.button(`s${who}`, '', x, 33, 82, 62, () => this.tap(who), { color: on ? 'lemon' : 'cream', low: on ? 'mustard' : 'sand' }); g.drawImage(beast(m.id, 'idle', Math.floor(pad.tick / 2 + i) % 4, false), 0, 4, 76, 62, x + 3, 32, 76, 52 * 62 / 62); const k = m.hp / maxHp(m); pad.bar(x + 24, 86, 52, k, k > 0.5 ? 'leaf' : k > 0.25 ? 'mustard' : 'tomato', 'plum', 4); text(g, `L${m.level}`, x + 5, 82, 'ink'); }
    const bench = game.staff.map((_, i) => i).filter((i) => !game.team.includes(i)), missing = SPECS.filter((q) => !game.owns(q.id)); text(g, this.pick === null ? 'Tap two to swap them' : 'Swap with who?', 128, 98, 'cream', { align: 'c', edge: 'pine' });
    for (let i = 0; i < 5; i++) { const x = 3 + i * 50.5, who = bench[i]; if (who !== undefined) { const m = game.staff[who], on = this.pick === who; pad.button(`s${who}`, '', x, 111, 48, 46, () => this.tap(who), { color: on ? 'lemon' : 'paper', low: on ? 'mustard' : 'sand' }); g.drawImage(small(m.id), Math.round(x + 5), 112); text(g, `L${m.level}`, x + 24, 144, 'ink', { align: 'c' }); continue; } const q = missing[i - bench.length]; if (!q) { pad.paper(x, 111, 48, 46, 'moss', 'pine'); continue; } pad.paper(x, 111, 48, 46, 'moss', 'pine'); g.drawImage(small(q.id, false, 'idle', 0, 'pine'), Math.round(x + 5), 112); text(g, '?', x + 24, 144, 'mint', { align: 'c' }); }
  }
}
