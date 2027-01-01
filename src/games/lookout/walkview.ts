import { clamp, damp } from '../../core/math';
import { RIVALS, type Species } from './cast';
import { text } from './font';
import { small } from './beasts';
import { walker, type Who } from './people';
import { C, Pix, R, grain } from './pix';
import { Pad, SH, SW, biscuit, kindIcon, type Host } from './pad';
import { maxHp, spec, type Game } from './sim';
import { T, TOP, paintFloor, ripple, standing, tufts } from './streets';
import { EDGE, GROUND, H, PROPS, W, at } from './town';

interface Thing { y: number; draw: () => void }
/** The street, seen from above and slightly in front. */
export class WalkView {
  x = 0; y = 0; private readonly floor = paintFloor(); private feet = 0; private still = 0; private puffs: Array<{ x: number; y: number; t: number }> = []; private ready = false; private marker = 0;
  /** Seconds since the nice bit started loading, or -1. */ load = -1; private popped = 0; private heart = 0; private readonly grey: HTMLCanvasElement[]; private readonly spinner: HTMLCanvasElement[];
  constructor(private readonly pad: Pad, private readonly game: Game, private readonly host: Host, private readonly you: Who) {
    if (game.signal && game.loaded) this.load = 99;
    this.grey = [0, 1, 2].map((k) => { const p = new Pix(T, T); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) p.px(x, y, x === 0 || y === 0 ? 'slate' : ((x >> 2) + (y >> 2)) % 2 ? 'steel' : 'lilac'); if (k === 1) { p.box(4, 4, 8, 8, 'cream').box(5, 5, 6, 6, 'sky'); p.line([[5, 10], [7, 7], [10, 10]], 0.6, 'leaf'); p.line([[3, 12], [12, 3]], 0.6, 'tomato'); } if (k === 2) { p.line([[6, 5], [8, 4], [10, 6], [8, 8], [8, 9]], 0.6, 'cream'); p.px(8, 11, 'cream'); } return p.canvas(); });
    this.spinner = Array.from({ length: 8 }, (_, f) => { const p = new Pix(36, 36); p.part(R.bread, (q) => q.oval(18, 18, 15, 15), { deep: 3 }); for (let i = 0; i < 8; i++) { const a = ((i + f) / 8) * Math.PI * 2, x = 18 + Math.cos(a) * 10, y = 18 + Math.sin(a) * 10, k = (['rose', 'glaze', 'blush', 'cream', 'sand', 'sand', 'dough', 'dough'] as const)[7 - i]; p.oval(x, y, 3.6, 3.6, k); } p.oval(18, 18, 5, 5, 'ink'); p.oval(18, 18, 4, 4, 'slate'); return p.outline().canvas(); });
  }
  get loading(): boolean { return this.load >= 0 && this.load < 3.2; }
  /** Screen position of a tile, for bots and hints. */
  toScreen(tx: number, ty: number): [number, number] { return [(tx + 0.5) * T - this.x, (ty + 0.5) * T - this.y]; }
  toTile(sx: number, sy: number): [number, number] { return [Math.floor((sx + this.x) / T), Math.floor((sy + this.y) / T)]; }
  private where(): [number, number] { const g = this.game, k = g.t; return [(g.px + (g.x - g.px) * k) * T, (g.py + (g.y - g.py) * k) * T]; }
  /** True when the picture has changed. */
  update(dt: number, calm = false): boolean {
    const g = this.game, [px, py] = this.where(), gx = clamp(px + 8 - SW / 2, 0, W * T - SW), gy = clamp(py + 4 - SH / 2, -TOP, H * T - SH), ox = Math.round(this.x), oy = Math.round(this.y); if (!this.ready) { this.x = gx; this.y = gy; this.ready = true; } this.x = damp(this.x, gx, 9, dt); this.y = damp(this.y, gy, 9, dt); if (Math.abs(this.x - gx) < 0.3) this.x = gx; if (Math.abs(this.y - gy) < 0.3) this.y = gy;
    const moving = g.t < 1 || g.path.length > 0; if (moving) { this.feet += dt * 11; this.still = 0; if (((this.feet * 0.5) | 0) !== (((this.feet - dt * 11) * 0.5) | 0)) this.puffs.push({ x: px + 8, y: py + 14, t: 0 }); } else { this.still += dt; this.feet = 0; } for (const p of this.puffs) p.t += dt; this.puffs = this.puffs.filter((p) => p.t < 0.35); this.marker += dt; this.heart = Math.max(0, this.heart - dt);
    if (g.signal && this.load < 0 && !calm && g.x > 21 && g.y > 9) { this.load = 0; this.popped = 0; } if (this.load >= 0 && this.load < 99) { this.load += dt; const n = this.tiles(); if (n > this.popped) { if (this.popped % 9 === 0) this.host.play('chipTile', { gain: 0.35, rate: 0.8 + n / 300 }); this.popped = n; } if (this.load > 3.2) { this.load = 99; g.loaded = true; this.host.play('chipLevel', { gain: 0.6 }); this.host.say('wifi'); this.host.save(); } return true; }
    return moving || this.puffs.length > 0 || ox !== Math.round(this.x) || oy !== Math.round(this.y) || g.lurkers.some((l) => l.hop < 1 && g.present(l));
  }
  private tiles(): number { let n = 0; for (let y = 8; y < H; y++) for (let x = EDGE - 1; x < W; x++) if (this.shown(x, y)) n++; return n; }
  private shown(x: number, y: number): boolean { return this.load >= 99 || (this.load >= 0 && this.load > (x - EDGE) * 0.14 + grain(x, y, 31) * 0.9 + 0.25); }
  /** Cut straight to wherever the player is now. */
  jump(): void { this.ready = false; }
  cheer(): void { this.heart = 1.6; }
  draw(): void {
    const { pad, game } = this, g = pad.g, tick = pad.tick, X = Math.round(this.x), Y = Math.round(this.y), slow = Math.floor(tick / 2); g.drawImage(this.floor, X, Y + TOP, SW, SH, 0, 0, SW, SH); const tx0 = Math.max(0, Math.floor(X / T)), tx1 = Math.min(W - 1, Math.floor((X + SW) / T)), ty0 = Math.max(0, Math.floor(Y / T)), ty1 = Math.min(H - 1, Math.floor((Y + SH) / T) + 1), things: Thing[] = [];
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) { const c = GROUND[at(tx, ty)], x = tx * T - X, y = ty * T - Y; if (c === '~') ripple(g, x, y, tick, tx, ty, [C.sky, C.lilac]); else if (c === '"' || c === '*') { const s = (tx * 3 + ty * 5) % 4, f = (slow + tx) % 4; g.drawImage(tufts2(c, f, s, false), x, y - 6); things.push({ y: (ty + 1) * T - 1, draw: () => g.drawImage(tufts2(c, f, s, true), x, y - 6) }); } }
    for (const p of this.puffs) { g.globalAlpha = 0.7 - p.t * 1.8; pad.fill('white', p.x - X - 2 - p.t * 6, p.y - Y - p.t * 8, 3, 2); pad.fill('white', p.x - X + 2 + p.t * 6, p.y - Y - p.t * 6, 2, 2); g.globalAlpha = 1; }
    const goal = game.goal; if (goal && game.path.length) { const x = goal.x * T - X, y = goal.y * T - Y, k = Math.floor(this.marker * 6) % 3; g.fillStyle = C.ink; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const cx = x + (a ? 13 - k : k), cy = y + (b ? 13 - k : k); pad.fill('ink', cx - 1, cy - 1, 5, 5); } for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const cx = x + (a ? 13 - k : k), cy = y + (b ? 13 - k : k); pad.fill('white', cx, cy, 3, 3); } }
    for (const o of PROPS) { if ((o.x + o.w) * T < X - 8 || o.x * T > X + SW + 8 || (o.y + o.h) * T < Y || o.y * T > Y + SH + 70) continue; const c = standing(o, slow >> 1); things.push({ y: (o.y + o.h) * T - 2, draw: () => g.drawImage(c, Math.round(o.x * T + o.w * 8 - c.width / 2) - X, (o.y + o.h) * T - c.height + 1 - Y) }); }
    for (const r of RIVALS) { const [a, b] = game.rivalAt(r), x = a * T - X - 2, y = b * T - Y - 12, near = Math.abs(a - game.x) + Math.abs(b - game.y) < 3, d = near ? (Math.abs(a - game.x) > Math.abs(b - game.y) ? (game.x > a ? 1 : 3) : game.y > b ? 0 : 2) : 0, beat = game.beaten.has(r.id); things.push({ y: b * T + 14, draw: () => { shadow(pad, x + 10, y + 26); g.drawImage(walker(r.id, d, 0), x, y + (slow % 6 === 0 ? 1 : 0)); if (!beat) { const by = y - 15 + (slow % 4 < 2 ? 0 : 1); pad.paper(x + 3, by, 14, 14, r.id === 'inspector' ? 'lemon' : 'cream'); pad.fill('tomato', x + 9, by + 3, 2, 5); pad.fill('tomato', x + 9, by + 9, 2, 1); } } }); }
    for (const l of game.lurkers) { if (!game.present(l)) continue; const k = l.hop, lx = (l.px + (l.x - l.px) * k) * T - X, ly = (l.py + (l.y - l.py) * k) * T - Y, up = Math.sin(k * Math.PI) * 7, bob = (slow + l.n) % 4 < 2 ? 0 : 1, flip = l.x < game.x ? false : true, near = Math.abs(l.x - game.x) + Math.abs(l.y - game.y) < 6, fresh = !game.owns(l.id); things.push({ y: Math.max(l.y, l.py) * T + 13, draw: () => { shadow(pad, lx + 8, ly + 13, 11); g.drawImage(small(l.id, flip), Math.round(lx - 11), Math.round(ly - 21 - up + bob)); if (near) { g.drawImage(kindIcon(spec({ id: l.id, level: 1, xp: 0, hp: 1 }).kind), Math.round(lx + 2), Math.round(ly - 34 - up)); if (fresh && slow % 6 < 4) text(g, 'NEW', lx + 8, ly - 45 - up, 'lemon', { edge: 'ink', align: 'c' }); } } }); }
    const [wx, wy] = this.where(), f = game.t < 1 || game.path.length ? [1, 0, 3, 0][Math.floor(this.feet) % 4] : 0, hx = Math.round(wx) - X - 2, hy = Math.round(wy) - Y - 12; things.push({ y: wy + 14, draw: () => { shadow(pad, hx + 10, hy + 26); g.drawImage(walker(this.you, this.heart > 0 ? 0 : game.dir, f), hx, hy - (this.heart > 0 ? Math.round(Math.abs(Math.sin(this.heart * 9)) * 5) : 0)); } });
    things.sort((a, b) => a.y - b.y); for (const t of things) t.draw(); if (X + SW > (EDGE - 1) * T && this.load < 99) this.dead(X, Y, tx1, ty0, ty1); this.top();
  }
  /** The part of town that has not arrived. */
  private dead(X: number, Y: number, tx1: number, ty0: number, ty1: number): void {
    const { pad } = this, g = pad.g; for (let ty = ty0; ty <= ty1; ty++) for (let tx = EDGE; tx <= tx1; tx++) { if (this.shown(tx, ty)) continue; const k = grain(tx, ty, 12), x = tx * T - X, y = ty * T - Y; g.drawImage(this.grey[k > 0.93 ? 1 : k < 0.06 ? 2 : 0], x, y); if (((pad.tick >> 3) + tx * 7 + ty * 3) % 23 === 0) { g.globalAlpha = 0.35; pad.fill('white', x, y, T, T); g.globalAlpha = 1; } }
    pad.fill('ink', EDGE * T - X - 1, Math.max(0, (this.load < 0 ? 0 : 999) - Y), 1, this.load < 0 ? SH : 0); const sx = Math.max(EDGE * T - X + 46, Math.min((EDGE + 4) * T - X, SW - 62)), sy = 12 * T - Y; if (sx > SW + 30) return; if (this.load > 1.6) return; g.drawImage(this.spinner[pad.tick % 8], Math.round(sx - 18), Math.round(sy - 26)); const pc = this.load < 0 ? 'NO SIGNAL' : `${Math.min(99, Math.round(this.load * 60))}%`; pad.paper(sx - 32, sy + 14, 64, 15, 'cream'); text(g, pc, sx, sy + 17, this.load < 0 ? 'rust' : 'teal', { align: 'c' });
  }
  /** Team on the left, what next in the middle, bars on the right. */
  private top(): void {
    const { pad, game } = this, g = pad.g, crew = game.crew; const held = pad.held === 'staff', dy = held ? 1 : 0; pad.paper(3, 3, 88, 33, 'cream', 'sand', held); for (let i = 0; i < 3; i++) { const c = crew[i], x = 5 + i * 28; if (!c) { text(g, '+', x + 11, 13 + dy, 'dough'); continue; } const cut = FACE[c.id]; g.drawImage(small(c.id), 5, cut, 28, 23, x, 4 + dy, 28, 23); const k = c.hp / maxHp(c); pad.bar(x + 2, 28 + dy, 23, k, k > 0.5 ? 'leaf' : k > 0.25 ? 'mustard' : 'tomato', 'plum', 3); }
    const r = game.next; if (r) { const s = game.staff.length < 3 && r.id !== 'bus' ? `HIRE ${3 - game.staff.length} MORE` : r.id === 'inspector' ? 'BEAT THE INSPECTOR' : r.id === 'nan' ? 'BEAT NAN' : 'BEAT BUS STOP MAN'; text(g, s, 152, 5, 'white', { edge: 'ink', align: 'c' }); }
    const on = game.signal ? 4 : 0; for (let i = 0; i < 4; i++) { pad.fill('ink', SW - 42 + i * 5, 11 - i * 2, 5, 5 + i * 2); pad.fill(i < on ? 'mint' : 'slate', SW - 41 + i * 5, 12 - i * 2, 3, 3 + i * 2); } if (!on) { for (let i = 0; i < 7; i++) { pad.fill('tomato', SW - 38 + i, 5 + i, 2, 2); pad.fill('tomato', SW - 32 - i, 5 + i, 2, 2); } } pad.fill('ink', SW - 18, 5, 13, 9); pad.fill('ink', SW - 5, 8, 2, 3); pad.fill(pad.tick % 10 < 5 ? 'tomato' : 'rust', SW - 17, 6, 3, 7);
    for (let i = 0; i < game.biscuits; i++) g.drawImage(biscuit(), SW - 15 - i * 8, 17); 
  }
}
/** Where each face sits in its small picture. */
const FACE: Record<Species, number> = { trodd: 7, mope: 8, crustin: 4, rustle: 4, james: 8, brewd: 7, clogg: 6, scone: 3 };
const shade = (pad: Pad, x: number, y: number, w: number, h: number): void => { pad.g.globalAlpha = 0.28; pad.fill('ink', x, y, w, h); pad.g.globalAlpha = 1; };
function shadow(pad: Pad, x: number, y: number, w = 14): void { shade(pad, x - w / 2, y - 1, w, 3); shade(pad, x - w / 2 + 2, y - 2, w - 4, 5); }
const tuftShelf = new Map<string, HTMLCanvasElement>();
function tufts2(c: '"' | '*', f: number, s: number, front: boolean): HTMLCanvasElement { const k = `${c}${f}${s}${front}`; let v = tuftShelf.get(k); if (!v) tuftShelf.set(k, (v = tufts(c, f, s, front))); return v; }
