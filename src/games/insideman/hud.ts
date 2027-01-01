import './insideman.css';
import { h, type El, type Ui } from '../../ui/ui';
import { clamp, damp, ease } from '../../core/math';
import type { Recipe } from './layout';
import type { Order } from './sim';
import { TINT } from './machines';

interface Ticket { el: El; bar: El; x: number; order: Order; state: 'on' | 'speared' | 'gone'; t: number; seed: number }
interface Pop { el: El; x: number; y: number; t: number; life: number; tilt: number; stamp: boolean }
/** Paper things over the kitchen: tickets, the clock, the inspector's boxes and short remarks. Moved by the game's own clock, so they freeze with it. */
export class Hud {
  private readonly rail: El; private readonly clock: El; private readonly strikes: El[] = []; private readonly panel: El; private readonly say: El; private readonly words: El; private readonly arrow: El; private tickets: Ticket[] = []; private pops: Pop[] = []; private sayLeft = 0; private t = 0; private kick = 0;
  constructor(private readonly ui: Ui, private readonly icon: (r: Recipe) => string) {
    this.rail = h('div', 'im-rail', '', ui.layer); this.panel = h('div', 'im-panel', '', ui.layer); this.clock = h('div', 'im-clock', '', this.panel); const s = h('div', 'im-strikes', '', this.panel); for (let i = 0; i < 3; i++) this.strikes.push(h('b', '', '', s)); this.panel.setAttribute('aria-label', 'Violations');
    this.say = h('div', 'im-say', '', ui.layer); this.words = h('span', '', '', this.say); this.arrow = h('div', 'im-arrow', '<svg viewBox="0 0 34 38"><path d="M11 3h12v15h9L17 35 2 18h9z" fill="#ffe066" stroke="#24142f" stroke-width="3.5" stroke-linejoin="round"/></svg>', ui.layer); this.arrow.style.display = 'none';
  }
  /** Nothing but the speech bubble. */
  bubble(): void { this.show(false); this.say.style.display = ''; }
  show(on: boolean): void { for (const e of [this.rail, this.panel, this.say]) e.style.display = on ? '' : 'none'; if (!on) this.arrow.style.display = 'none'; }
  add(order: Order): void { const el = h('div', 'im-ticket', '<div class="back"></div>', this.rail); el.style.setProperty('--c', TINT[order.recipe]); const i = h('img', '', '', el); i.src = this.icon(order.recipe); i.alt = order.recipe; i.draggable = false; const bar = h('i', '', '', h('div', 'bar', '', el)); h('div', 'spike', '', el); this.tickets.push({ el, bar, x: 320, order, state: 'on', t: 0, seed: order.id * 1.7 }); }
  spear(id: number): void { const k = this.tickets.find((q) => q.order.id === id); if (k) { k.state = 'speared'; k.t = 0; k.el.classList.add('speared'); } }
  drop(id: number): void { const k = this.tickets.find((q) => q.order.id === id); if (k) { k.state = 'gone'; k.t = 0; k.el.classList.add('gone'); } }
  clear(): void { for (const k of this.tickets) k.el.remove(); this.tickets = []; for (const p of this.pops) p.el.remove(); this.pops = []; this.point(null); this.sayLeft = 0; }
  violations(n: number): void { this.strikes.forEach((b, i) => { if (i < n && !b.classList.contains('on')) this.kick = 1; b.classList.toggle('on', i < n); b.style.setProperty('--a', `${[5, -7, 3][i]}deg`); }); }
  time(k: number): void { this.clock.style.setProperty('--k', k.toFixed(3)); }
  speak(who: string, text: string, color: string, seconds: number): void { this.words.textContent = text; this.words.dataset.who = who; this.words.style.setProperty('--w', color); this.say.classList.add('on'); this.sayLeft = seconds; }
  hush(): void { this.sayLeft = 0; this.say.classList.remove('on'); }
  get talking(): boolean { return this.sayLeft > 0; }
  pop(html: string, x: number, y: number, color = '#ffe066', size = 34, life = 1): void { const el = h('div', 'im-pop', html, this.ui.layer); el.style.setProperty('--c', color); el.style.fontSize = `${size}px`; this.pops.push({ el, x, y, t: 0, life, tilt: ((this.pops.length * 53) % 9) - 4, stamp: false }); this.place(this.pops[this.pops.length - 1]); }
  stamp(html: string, x: number, y: number, kind = false, life = 1.7): void { const el = h('div', `im-stamp${kind ? ' kind' : ''}`, html, this.ui.layer); this.pops.push({ el, x, y, t: 0, life, tilt: -7, stamp: true }); this.place(this.pops[this.pops.length - 1]); }
  /** `below` points up at something high on the wall, clear of the paperwork along the top. */
  point(at: { x: number; y: number } | null, below = false): void { this.arrow.style.display = at ? '' : 'none'; if (!at) return; const hop = 6 + Math.abs(Math.sin(this.t * 5)) * 11; this.arrow.style.transform = `translate(${at.x.toFixed(1)}px, ${(below ? at.y + 38 + hop : at.y - hop).toFixed(1)}px)${below ? ' rotate(180deg)' : ''}`; }
  private place(p: Pop): void {
    const W = this.ui.layer.clientWidth, k = p.t / p.life, half = p.el.offsetWidth / 2 + 8, x = clamp(p.x, half, W - half), s = p.stamp ? 1 + 1.5 * (1 - clamp(p.t / 0.07)) + 0.1 * Math.exp(-p.t * 14) * Math.sin(p.t * 60) : p.t < 0.05 ? 0.7 + p.t * 14 : 1 + 0.38 * Math.exp(-p.t * 9) * Math.cos(p.t * 26), up = p.stamp ? 0 : ease.out(clamp(k)) * 26, fade = k > 0.75 ? (1 - k) * 4 : 1; p.el.style.opacity = fade.toFixed(2); p.el.style.transform = `translate(${x.toFixed(1)}px, ${(p.y - up).toFixed(1)}px) translate(-50%, -50%) rotate(${p.tilt}deg) scale(${s.toFixed(3)})`;
  }
  /** Runs on every step, even while the kitchen is frozen on a hit. */
  always(dt: number): void { for (const p of [...this.pops]) { p.t += dt; if (p.t >= p.life) { p.el.remove(); this.pops.splice(this.pops.indexOf(p), 1); } else this.place(p); } const air = !!document.querySelector('#radio.on'); this.rail.classList.toggle('duck', air); this.panel.classList.toggle('duck', air); const hint = this.ui.layer.querySelector<HTMLElement>('.prompt'), duo = !!hint && this.sayLeft > 0; this.ui.layer.classList.toggle('duo', duo); if (duo) this.ui.layer.style.setProperty('--hint', `${hint.offsetWidth}px`); }
  update(dt: number): void {
    this.t += dt; if (this.sayLeft > 0 && (this.sayLeft -= dt) <= 0) this.say.classList.remove('on'); this.kick = Math.max(0, this.kick - dt * 3); this.panel.style.transform = this.kick ? `rotate(${(Math.sin(this.kick * 20) * this.kick * 6).toFixed(2)}deg) scale(${(1 + this.kick * 0.16).toFixed(3)})` : ''; let slot = 0;
    for (const k of [...this.tickets]) {
      k.t += dt; let y = 0, r = Math.sin(this.t * 1.6 + k.seed) * 1.2, s = 1;
      if (k.state === 'on') { const want = slot++ * 66, f = clamp(k.order.left / k.order.max); k.x = damp(k.x, want, 11, dt); y = k.t < 0.35 ? -(1 - ease.back(clamp(k.t / 0.35))) * 60 : 0; if (f < 0.3 && !k.order.item) { r += Math.sin(this.t * 32) * 2.4 * (1 - f * 2); s = 1 + 0.05 * Math.sin(this.t * 12); } k.bar.style.transform = `scaleX(${f.toFixed(3)})`; k.bar.style.background = f > 0.55 ? '#35b58a' : f > 0.3 ? '#ffb520' : '#ee4230'; k.el.style.opacity = k.order.item ? '0.72' : '1'; }
      else if (k.state === 'speared') { slot += k.t < 0.3 ? 1 : 0; k.el.style.opacity = '1'; s = k.t < 0.05 ? 1.22 : 1 + 0.2 * Math.exp(-k.t * 10) * Math.cos(k.t * 34); r = -9 * Math.exp(-k.t * 5) * Math.cos(k.t * 20) - 4; y = k.t < 0.38 ? 5 : 5 - ease.in(clamp((k.t - 0.38) / 0.24)) * 120; if (k.t > 0.64) { k.el.remove(); this.tickets.splice(this.tickets.indexOf(k), 1); continue; } }
      else { r = k.t * 40; y = k.t * k.t * 420; if (k.t > 0.9) { k.el.remove(); this.tickets.splice(this.tickets.indexOf(k), 1); continue; } }
      k.el.style.transform = `translate(${k.x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)})`;
    }
  }
}
