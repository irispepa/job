import { clamp, ease } from '../../core/math';
import { Rng } from '../../core/rng';
import { beast, emptyShelf, small } from './beasts';
import { SPECS, type Rival, type Species } from './cast';
import { dropLetters, text, width } from './font';
import { FightView, strikeSets, warmFrames } from './fightview';
import { HEALED, PROPS_SAY, QUIT, REVIEWS, SHORT_STAFFED, SIGNS, SIGN_LOADED, TALK, TRAINED } from './lines';
import { Pad, SH, SW, clearIcons, starIcon, type Host } from './pad';
import { bust, sendHome, type Look2, type Who } from './people';
import { TEAM, spec, type Game, type WalkEvent } from './sim';
import { StaffView } from './staffview';
import { clearStreets } from './streets';
import { EDGE, GROUND, H, W, propAt } from './town';
import { WalkView } from './walkview';

type Mode = 'title' | 'walk' | 'note' | 'talk' | 'fight' | 'staff' | 'quit' | 'champion';
interface Note { s: string; then?: () => void; t: number }
interface Chat { r: Rival; s: string; mood: Look2; yes?: () => void; no?: () => void; then?: () => void; t: number }
export interface Letter { title: string; body: string; stars: number; id: Parameters<typeof small>[0]; t: number; y: number; landed: boolean; tilt: number }

/** Lil' Wretches, the app. Everything on the glass, and nothing beyond it. */
export class Phone {
  readonly pad = new Pad(); mode: Mode = 'title'; readonly walk: WalkView; fight: FightView | null = null; private staff: StaffView | null = null; private note: Note | null = null; private chat: Chat | null = null; letters: Letter[] = []; private quitT = 0;
  private wipeT = -1; private wipeDo: (() => void) | null = null; private clock = 0; private finger: { x: number; y: number; t: number } | null = null; private rng = new Rng(11); dirty = true; /** Nothing moves while somebody is being asked something off screen. */ held = false; private asked = false; private ending = 0; private order: number[];
  constructor(readonly game: Game, private readonly host: Host, you: Who) { this.walk = new WalkView(this.pad, game, host, you); this.order = this.rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7]); warmFrames(game.staff.map((w) => w.id)); }

  // ---- thumbs ----
  /** True when the thumb has hit something that reacts. */
  press(x: number, y: number): void { const hit = this.wipeT >= 0 || this.held ? null : this.pad.at(x, y); this.pad.held = hit?.id ?? null; this.dirty = true; if (hit) return; if (this.mode === 'walk' && this.wipeT < 0 && !this.held) { this.finger = { x, y, t: 0 }; this.go(x, y); } }
  drag(x: number, y: number): void { if (this.finger) { this.finger.x = x; this.finger.y = y; } else if (this.pad.held && this.pad.at(x, y)?.id !== this.pad.held) { this.pad.held = null; this.dirty = true; } }
  release(x: number, y: number, cancelled = false): void {
    const id = this.pad.held, hit = this.pad.at(x, y); this.pad.held = null; this.dirty = true; const walking = this.finger; this.finger = null; if (cancelled || this.held || this.wipeT >= 0) return; if (id && hit?.id === id) { hit.tap(); return; } if (walking) { if (walking.t > 0.25) this.game.stop(); return; } this.loose();
  }
  /** A tap that missed every button. */
  private loose(): void { if (this.mode === 'title') this.begin(); else if (this.mode === 'note' && this.note && this.note.t > 0.25) this.closeNote(); else if (this.mode === 'talk' && this.chat && !this.chat.yes && this.chat.t > 0.3) this.closeChat(); else if (this.mode === 'fight') this.fight?.nudge(); }
  private go(x: number, y: number): void { const [tx, ty] = this.walk.toTile(x, y); this.game.walkTo(tx, ty); this.asked = false; if (!this.host.seen('lookout.walk')) { this.host.mark('lookout.walk'); this.host.hint(null); } }

  // ---- getting about ----
  private wipe(mid: () => void): void { this.wipeT = 0; this.wipeDo = mid; this.host.play('chipWipe', { gain: 0.5 }); }
  get wiping(): boolean { return this.wipeT >= 0; }
  begin(): void { if (this.mode !== 'title' || this.wiping) return; this.host.play('chipStart', { gain: 0.6 }); this.wipe(() => { this.mode = 'walk'; if (!this.host.seen('lookout.walk')) this.host.hint('Tap where you want to walk'); }); }
  tell(s: string, then?: () => void): void { this.note = { s, then, t: 0 }; this.mode = 'note'; this.game.stop(); this.finger = null; }
  private closeNote(): void { const n = this.note; this.note = null; this.mode = 'walk'; this.host.play('chipTap', { gain: 0.35 }); n?.then?.(); }
  private talk(r: Rival, s: string, mood: Look2, o: Partial<Chat> = {}): void { this.chat = { r, s, mood, t: 0, ...o }; this.mode = 'talk'; this.game.stop(); this.finger = null; this.host.play('chipTalk', { gain: 0.5, rate: r.id === 'nan' ? 1.3 : r.id === 'bus' ? 0.9 : 0.7 }); }
  private closeChat(): void { const c = this.chat; this.chat = null; this.mode = 'walk'; c?.then?.(); }
  private meetRival(r: Rival): void {
    const g = this.game, t = TALK[r.id]; if (g.beaten.has(r.id)) { this.talk(r, t.after, r.id === 'inspector' ? 'weep' : 'calm'); return; } if (!g.ready(r)) { this.talk(r, SHORT_STAFFED.replace('{n}', String(TEAM - g.staff.length)), 'calm'); return; }
    this.talk(r, t.hello, r.id === 'nan' ? 'smug' : 'calm', { yes: () => { this.chat = null; this.startFight(() => g.challenge(r)); }, no: () => { this.host.play('chipTap', { gain: 0.4 }); this.chat = null; this.mode = 'walk'; } });
  }
  private startFight(make: () => void): void { this.mode = 'walk'; this.finger = null; this.host.hint(null); this.host.hush(); this.wipe(() => { const g = this.game, place = g.x >= EDGE ? 'nice' : g.y < 8 && g.x < 21 ? 'canteen' : 'street'; make(); const b = g.battle!; this.fight = new FightView(this.pad, g, b, this.host, place); this.mode = 'fight'; }); }
  /** Start a particular wild fight, for tests and pictures. */
  meet(id: Species, level: number, hp = 1, sure = false): void { this.startFight(() => { const b = this.game.meet({ n: 0, id, level, x: 0, y: 0, px: 0, py: 0, hop: 1, wait: 0, away: 0 }); b.foe.hp = Math.max(1, Math.round(b.foe.hp * hp)); b.sure = sure; }); }
  private events(list: WalkEvent[]): void {
    for (const e of list) switch (e.k) {
      case 'step': this.host.play('chipStep', { gain: 0.12 }); break;
      case 'meet': this.host.play('chipAlert', { gain: 0.6 }); this.host.jolt(0.25); this.startFight(() => this.game.meet(e.lurker)); return;
      case 'rival': this.meetRival(e.rival); return;
      case 'heal': this.host.play('chipHeal', { gain: 0.7 }); this.walk.cheer(); this.host.save(); this.tell(this.rng.pick(HEALED)); if (!this.host.seen('lookout.kiosk')) { this.host.mark('lookout.kiosk'); this.host.say('kiosk'); } return;
      case 'train': this.host.play('chipLevel', { gain: 0.7 }); this.walk.cheer(); this.host.jolt(0.3); this.host.save(); this.tell(TRAINED); return;
      case 'signal': if (!this.asked) { this.asked = true; this.game.stop(); this.finger = null; this.host.play('chipNo', { gain: 0.6 }); this.host.signal(); } return;
      case 'sign': { const x = e.text % W, y = (e.text / W) | 0, p = propAt(x, y), c = GROUND[e.text], s = p ? (p.kind === 'sign' ? (p.text === 2 && this.game.signal ? SIGN_LOADED : SIGNS[p.text ?? 0]) : PROPS_SAY[p.kind]) : c === '~' ? PROPS_SAY.water : c === 'h' ? PROPS_SAY.hedge : null; if (s && y < H) { this.host.play('chipTap', { gain: 0.35 }); this.tell(s); } return; }
      case 'bonus': break;
    }
  }
  private endFight(): void {
    this.fight = null; const g = this.game, b = g.battle!, r = b.rival, how = g.settle(); this.mode = 'walk'; if (how === 'over') { this.resign(); return; } if (how === 'champion') { this.mode = 'champion'; this.ending = 0; this.host.won(); return; }
    this.host.save(); if (how === 'hired') { warmFrames([b.foe.id]); const lesson = g.staff.length === 2 && !this.host.seen('lookout.staff'); if (!lesson) this.host.say('caught'); /* the radio would cover the faces it points at */ if (lesson) this.later = () => this.tell('New staff! Tap the faces, top left, to arrange them.', () => this.host.mark('lookout.staff')); } if (how === 'lost') { this.host.say('lostFight'); this.later = () => r ? this.talk(r, TALK[r.id].lose, 'smug', { then: () => this.tell('You wake up at the tea kiosk. Everyone is fine.') }) : this.tell('You wake up at the tea kiosk. Everyone is fine.'); } if (how === 'won' && r) this.later = () => this.talk(r, TALK[r.id].win, 'weep');
  }
  private later: (() => void) | null = null;
  openStaff(): void { if (this.mode !== 'walk') return; this.game.stop(); this.host.play('chipTap', { gain: 0.5 }); this.staff = new StaffView(this.pad, this.game, this.host); this.mode = 'staff'; }

  // ---- endings ----
  /** Everyone hands in their notice at once. */
  resign(): void { this.fight = null; this.mode = 'quit'; this.quitT = 0; const r = this.rng, crew = [...this.game.crew], rest = this.game.staff.filter((w) => !crew.includes(w)), list = [...crew, ...rest, ...crew].slice(0, 5), said = r.shuffle([...REVIEWS]), why = r.shuffle([...QUIT]); this.letters = list.map((w, i) => ({ title: why[i % why.length].replace('{w}', spec(w).name), body: said[i][1], stars: said[i][0], id: w.id, t: 0.55 + i * 0.46, y: 0, landed: false, tilt: r.range(-0.07, 0.07) })); this.host.lost(); }
  showWin(): void { this.fight = null; this.mode = 'champion'; this.ending = 0; }

  // ---- every step ----
  update(dt: number): void {
    this.clock += dt; const tick = Math.floor(this.clock * 9); if (tick !== this.pad.tick) { this.pad.tick = tick; this.dirty = true; }
    if (this.wipeT >= 0) { const was = this.wipeT; this.wipeT += dt; this.dirty = true; if (was < 0.26 && this.wipeT >= 0.26) { this.wipeDo?.(); this.wipeDo = null; } if (this.wipeT > 0.56) this.wipeT = -1; if (this.mode === 'walk') this.walk.update(dt, true); return; }
    if (this.held) { this.dirty = true; return; }
    switch (this.mode) {
      case 'walk': { const f = this.finger; if (this.walk.loading) { this.game.stop(); this.finger = null; } else if (f) { f.t += dt; if (f.t > 0.25 && this.game.t >= 0.75) { const [tx, ty] = this.walk.toTile(f.x, f.y), q = this.game.goal; if ((tx !== this.game.x || ty !== this.game.y) && (!q || q.x !== tx || q.y !== ty)) this.game.walkTo(tx, ty); } } if (this.later) { const go = this.later; this.later = null; go(); return; } if (!this.walk.loading) this.events(this.game.step(dt)); if (this.walk.update(dt)) this.dirty = true; break; }
      case 'note': this.note!.t += dt; this.dirty = true; if (this.walk.update(dt)) this.dirty = true; if (this.note!.t > 5) this.closeNote(); break;
      case 'talk': this.chat!.t += dt; this.dirty = true; this.walk.update(dt); break;
      case 'fight': if (this.fight!.update(dt)) this.dirty = true; if (this.fight!.over) this.wipe(() => this.endFight()); break;
      case 'staff': if (this.staff!.done) { this.staff = null; this.mode = 'walk'; this.dirty = true; } break;
      case 'quit': this.quitT += dt; this.dirty = true; for (const l of this.letters) { const k = this.quitT - l.t; if (k > 0.14 && !l.landed) { l.landed = true; this.host.play('chipBuzz', { gain: 0.8 }); this.host.jolt(0.5, this.letters.indexOf(l) % 2 ? 1 : -1); } } break;
      case 'champion': this.ending += dt; this.dirty = true; break;
    }
  }
  /** Paint if anything changed. True when the glass needs a new picture. */
  draw(): boolean {
    if (!this.dirty) return false; this.dirty = false; const { pad } = this; pad.hits = [];
    switch (this.mode) {
      case 'title': this.title(); break;
      case 'walk': this.walk.draw(); pad.area('staff', 3, 3, 88, 33, () => this.openStaff()); break;
      case 'note': { this.walk.draw(); const n = this.note!, k = ease.back(clamp(n.t / 0.22)), y = SH - 48 * k; pad.paper(6, y, SW - 12, 44); pad.words(n.s.slice(0, Math.floor(n.t * 90)), 16, y + 9, SW - 46); if (n.t > 0.5) this.nib(y + 30); break; }
      case 'talk': this.walk.draw(); this.drawChat(); break;
      case 'fight': this.fight!.draw(); break;
      case 'staff': this.staff!.draw(); break;
      case 'quit': this.drawQuit(); break;
      case 'champion': this.drawWin(); break;
    }
    if (this.wipeT >= 0) { const t = this.wipeT, out = t > 0.28; for (let i = 0; i < 5; i++) { const k = clamp((out ? t - 0.28 : t) / 0.2 - i * 0.08), e = k * k * (3 - 2 * k), l = i % 2 ? 1 : -1, x = out ? l * e * SW : -l * (1 - e) * SW; if (e <= 0 && !out) continue; if (e >= 1 && out) continue; pad.fill('ink', x, i * 32, SW, 32); pad.fill('cream', x, i * 32 + 1, SW, 30); for (let j = 0; j < 3; j++) { pad.fill('steel', x + 14, i * 32 + 7 + j * 8, 60, 2); pad.fill('sand', x + 84, i * 32 + 4 + j * 8, SW - 100, 6); } } }
    return true;
  }
  private nib(y: number): void { const x = SW - 24, d = this.pad.tick % 4 < 2 ? 0 : 1; for (let i = 0; i < 4; i++) this.pad.fill('tomato', x + i, y + i + d, 8 - i * 2, 1); }
  private title(): void {
    const { pad } = this, g = pad.g, t = this.clock; pad.fill('teal'); g.fillStyle = 'rgba(143,224,194,0.25)'; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + t * 0.12; g.beginPath(); g.moveTo(128, 70); g.lineTo(128 + Math.cos(a) * 240, 70 + Math.sin(a) * 240); g.lineTo(128 + Math.cos(a + 0.31) * 240, 70 + Math.sin(a + 0.31) * 240); g.fill(); }
    pad.fill('pine', 0, 128, SW, 32); pad.fill('mint', 0, 127, SW, 1); for (let i = 0; i < 4; i++) { const id = SPECS[this.order[(i + Math.floor(t / 8)) % 8]].id, hop = Math.max(0, Math.sin(t * 5 + i * 1.3)), x = 2 + i * 62; g.globalAlpha = 0.3; pad.fill('ink', x + 16, 129, 44, 4); g.globalAlpha = 1; g.drawImage(beast(id, hop > 0.1 ? 'cheer' : 'idle', hop > 0.1 ? 1 : pad.tick % 4, i > 1), x, Math.round(70 - hop * 6)); }
    const sway = Math.round(Math.sin(t * 2) * 2); pad.paper(30, 7 + sway, 196, 58, 'cream', 'sand'); text(g, "LIL'", 46, 13 + sway, 'rose', { big: 2 }); text(g, 'WRETCHES', 128, 31 + sway, 'ink', { big: 3, align: 'c' }); text(g, 'a game about staffing', 212, 17 + sway, 'crust', { align: 'r' });
    const s = this.game.fights ? 'TAP TO CLOCK BACK ON' : 'TAP TO CLOCK ON'; if (pad.tick % 10 < 7) text(g, s, 128, 143, 'lemon', { edge: 'ink', align: 'c' });
  }
  private drawChat(): void {
    const { pad } = this, g = pad.g, c = this.chat!, k = ease.back(clamp(c.t / 0.26)), talking = c.t < 1.2 || c.mood === 'weep', y = SH - 62; pad.veil('ink', 0.3 * clamp(c.t / 0.2)); g.drawImage(bust(c.r.id, c.mood, talking ? (Math.floor(c.t * 8) & 1) : 0), Math.round(-76 + 84 * k), y - 70); const top = y + (1 - k) * 60; pad.paper(3, top, SW - 6, 60); pad.fill('ink', 82, top - 9, width(c.r.name) + 14, 15); pad.fill('tomato', 83, top - 8, width(c.r.name) + 12, 12); text(g, c.r.name, 89, top - 7, 'cream');
    const ask = !!c.yes, w = ask ? 138 : SW - 34, s = c.s.slice(0, Math.floor(c.t * 80)); pad.words(s, 12, top + 11, w); if (!ask) { if (c.t > 0.6) this.nib(top + 46); return; } const a = TALK[c.r.id].ask; pad.button('yes', a[0], 158, top + 3, 91, 26, c.yes!, { color: 'glaze', low: 'rose', ink: 'white' }); pad.button('no', a[1], 158, top + 30, 91, 26, c.no!, { color: 'paper' });
  }
  private drawQuit(): void {
    const { pad } = this, g = pad.g, t = this.quitT; pad.fill('night'); for (let y = 0; y < SH; y += 2) pad.fill('ink', 0, y, SW, 1); text(g, 'STAFF ROOM', 128, 12, 'dusk', { align: 'c', big: 2 }); text(g, 'nobody here', 128, 34, 'dusk', { align: 'c' });
    for (let i = 0; i < this.letters.length; i++) { const l = this.letters[i], k = clamp((t - l.t) / 0.15); if (k <= 0) continue; const bounce = t - l.t - 0.15, sq = bounce > 0 ? Math.exp(-bounce * 9) * Math.sin(bounce * 30) * 3 : 0, x = 14 + (i % 2) * 8 + i * 1.5, y = -50 + (k * k) * (54 + i * 21) + sq; g.save(); g.translate(Math.round(x + 105), Math.round(y + 22)); g.rotate(l.tilt * (1 + sq * 0.2)); g.translate(-105, -22); pad.paper(0, 0, Math.max(200, 58 + Math.max(width(l.title), width(l.body))), 44, 'white', 'fog'); pad.fill('blush', 3, 3, 40, 36); g.drawImage(small(l.id, i % 2 > 0), 4, 4); text(g, l.title, 48, 5, 'ink'); for (let s = 0; s < 5; s++) g.drawImage(starIcon(s < l.stars), 48 + s * 11, 15); text(g, l.body, 48, 29, 'rust'); g.restore(); }
    const end = this.letters.length * 0.46 + 0.9; if (t > end) { const k = ease.back(clamp((t - end) / 0.2)), avg = this.letters.reduce((a, l) => a + l.stars, 0) / this.letters.length; g.save(); g.translate(196, 24); g.rotate(-0.12); g.scale(k, k); pad.paper(-52, -18, 104, 36, 'tomato', 'rust'); text(g, `${avg.toFixed(1)} STARS`, 0, -13, 'white', { align: 'c' }); text(g, 'as an employer', 0, 0, 'cream', { align: 'c' }); g.restore(); }
  }
  private drawWin(): void {
    const { pad } = this, g = pad.g, t = this.ending; pad.fill('glaze'); g.fillStyle = '#ffb3cf'; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + t * 0.5; g.beginPath(); g.moveTo(70, 90); g.lineTo(70 + Math.cos(a) * 300, 90 + Math.sin(a) * 300); g.lineTo(70 + Math.cos(a + 0.26) * 300, 90 + Math.sin(a + 0.26) * 300); g.fill(); }
    const k = ease.back(clamp(t / 0.35)); g.drawImage(bust('inspector', 'weep', Math.floor(t * 7) & 1), Math.round(-70 + 76 * k), SH - 72 - 24 + Math.round(Math.sin(t * 14) * 1.5)); pad.fill('sky', 0, SH - 24, SW, 24 * clamp(t / 1.2)); pad.fill('ice', 0, SH - 24, SW, 2); for (let i = 0; i < 9; i++) pad.fill('white', (i * 37 + t * 22) % SW, SH - 18 + ((i * 7) % 14), 9, 1); g.drawImage(beast('james', 'cheer', Math.floor(t * 4) & 1, true), 170, SH - 82);
    const c = ease.back(clamp((t - 0.9) / 0.3)); if (c > 0) { g.save(); g.translate(174, 46 - (1 - c) * 90); g.rotate(0.05); pad.paper(-76, -38, 152, 64, 'white', 'fog'); text(g, 'CONTACT DETAILS', -68, -32, 'rust'); text(g, 'Name: The Inspector', -68, -18, 'ink'); text(g, 'Phone: crying', -68, -6, 'ink'); text(g, 'Owes: one', -68, 6, 'ink'); g.restore(); }
    if (t > 1.9) { const s = 1 + Math.max(0, 1 - (t - 1.9) / 0.12) * 2; g.save(); g.translate(206, 62); g.rotate(-0.2); g.scale(s, s); pad.fill('rose', -40, -11, 80, 22); pad.fill('white', -38, -9, 76, 18); text(g, 'OWES YOU ONE', 0, -4, 'rose', { align: 'c' }); g.restore(); } text(g, 'YOU WIN', 128, SH - 20, 'lemon', { big: 2, edge: 'ink', align: 'c' });
  }
  dispose(): void { emptyShelf(); sendHome(); clearStreets(); clearIcons(); strikeSets(); dropLetters(); }
}
