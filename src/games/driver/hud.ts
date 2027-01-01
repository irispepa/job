import './driver.css';
import type { GameContext } from '../../core/types';
import { clamp } from '../../core/math';
import { h, type El } from '../../ui/ui';
import { P } from '../../kit/palette';

const VAN = `<svg viewBox="0 0 82 48"><g stroke="#24142f" stroke-width="3" stroke-linejoin="round"><g data-p="4"><circle cx="26" cy="8" r="6.500" fill="${P.glaze}"/><circle cx="26" cy="8" r="2" fill="#24142f"/></g><path d="M8 16h48l12 14 6 3v8H8z" fill="#3f6fe0"/><path d="M52 20h5l8 10H52z" fill="${P.sky}"/><path d="M9 31h64" stroke="${P.cream}" stroke-width="4"/><g data-p="3"><path d="M8 16h9v23H8z" fill="#6f95ee"/></g><g data-p="2"><path d="M4 17h7v21H4z" fill="#8fb0f5"/></g><g data-p="1"><rect x="2" y="38" width="13" height="6" rx="2.500" fill="${P.steel}"/></g><circle cx="23" cy="41" r="6" fill="${P.cream}"/><circle cx="60" cy="41" r="6" fill="${P.cream}"/></g></svg>`;
const SIREN = `<svg viewBox="0 0 30 30"><g stroke="#24142f" stroke-width="2.600"><path d="M6 21c0-14 18-14 18 0z" fill="${P.sky}"/><rect x="3" y="20" width="24" height="7" rx="2.500" fill="${P.glaze}"/></g></svg>`;
const US = `<svg viewBox="0 0 30 30"><g stroke="#24142f" stroke-width="2.600"><path d="M2 11h17l7 7v7H2z" fill="#3f6fe0"/><circle cx="9" cy="8" r="4" fill="${P.glaze}"/><circle cx="8" cy="25" r="3.400" fill="${P.cream}"/><circle cx="21" cy="25" r="3.400" fill="${P.cream}"/></g></svg>`;

/** Instruments. How far the law is, what is still attached, and where the thumb is. */
export class Hud {
  readonly root: El; private readonly law: El; private readonly metres: El; private readonly siren: El; private readonly route: El; private readonly van: El; readonly drift: HTMLButtonElement; private readonly ring: SVGCircleElement; private readonly thumb: El; private readonly knob: El; private readonly bot: El; private botLeft = 0; private readonly glow: El; private stage = 0; private shown = -1; private clock = 0; private caption: El | null = null; private skip: El | null = null;
  constructor(private readonly ctx: GameContext, onDrift: (down: boolean) => void) {
    const { ui } = ctx; this.glow = h('div', 'dr-near', '', ui.layer); this.root = h('div', 'dr-hud', '', ui.layer); this.law = h('div', 'dr-law', '<div class="big"><span>The law</span><b></b></div><div class="dr-track"></div><div class="dr-route"><i></i></div>', this.root); this.metres = this.law.querySelector('b')!; const track = this.law.querySelector('.dr-track')!; this.siren = h('i', '', SIREN, track); h('i', 'us', US, track); this.route = this.law.querySelector('.dr-route i')!;
    this.van = h('div', 'dr-van', VAN, this.root); this.thumb = h('div', 'dr-thumb', '<i></i>', this.root); this.knob = this.thumb.querySelector('i')!; this.drift = h('button', 'dr-drift', `<svg viewBox="0 0 122 122"><circle cx="61" cy="61" r="56" fill="none" stroke="${P.lemon}" stroke-width="7" stroke-linecap="round" stroke-dasharray="352" stroke-dashoffset="352"/></svg><b>Drift</b>`, this.root); this.drift.setAttribute('aria-label', 'Drift'); this.ring = this.drift.querySelector('circle')!; this.bot = h('div', 'dr-bot', '', ui.layer);
    const press = (on: boolean) => (e: Event): void => { e.preventDefault(); e.stopPropagation(); onDrift(on); this.drift.classList.toggle('down', on); }; this.drift.addEventListener('pointerdown', press(true)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) this.drift.addEventListener(n, press(false));
  }
  show(on: boolean): void { this.root.classList.toggle('off', !on); this.drift.style.pointerEvents = on ? '' : 'none'; }
  /** `gap` in metres, `route` 0 to 1, `charge` 0 to 1. */
  update(dt: number, gap: number, route: number, stage: number, charge: number, drifting: boolean, x: number | null, y: number, base: number): void {
    this.clock += dt; const m = Math.round(gap); if (m !== this.shown) { this.shown = m; this.metres.textContent = m > 100 ? 'Lost?' : `${m} m`; } this.siren.style.left = `${(8 + (1 - clamp(gap / 110)) * 74).toFixed(1)}%`; this.law.classList.toggle('close', gap < 12); this.route.style.width = `${(route * 100).toFixed(1)}%`;
    if (stage !== this.stage) { this.van.querySelectorAll<SVGElement>('[data-p]').forEach((e) => e.classList.toggle('gone', Number(e.dataset.p) <= stage)); if (stage > this.stage) this.jolt(); this.stage = stage; } this.ring.style.strokeDashoffset = String(352 * (1 - (drifting ? charge : 0))); this.drift.classList.toggle('full', drifting && charge > 0.95);
    this.thumb.classList.toggle('on', x !== null); if (x !== null) { this.thumb.style.transform = `translate(${base.toFixed(0)}px, ${y.toFixed(0)}px)`; this.knob.style.transform = `translateX(${clamp(x - base, -62, 62).toFixed(0)}px)`; } this.glow.style.opacity = (clamp((16 - gap) / 14) * (0.5 + 0.5 * Math.abs(Math.sin(this.clock * 7)))).toFixed(2); this.glow.classList.toggle('flip', Math.sin(this.clock * 7) > 0); if (this.botLeft > 0 && (this.botLeft -= dt) <= 0) this.bot.classList.remove('on');
  }
  tick(dt: number): void { if (this.botLeft > 0 && (this.botLeft -= dt) <= 0) this.bot.classList.remove('on'); }
  jolt(): void { this.van.classList.remove('hit'); void this.van.offsetWidth; this.van.classList.add('hit'); }
  dark(): void { this.glow.style.opacity = '0'; }
  pop(text: string, big = false): void { const e = h('div', `dr-pop ${big ? 'big' : ''}`, text, this.ctx.ui.layer); setTimeout(() => e.remove(), 900); const all = this.ctx.ui.layer.querySelectorAll('.dr-pop'); if (all.length > 2) all[0].remove(); }
  /** Glaze Security has something to say. Politely. */
  hail(text: string, o: { who?: string; centre?: boolean } = {}): void { const { audio } = this.ctx; audio.play('hailer', { gain: 0.3 }); this.bot.className = `dr-bot ${o.centre ? 'shot' : ''}`; void this.bot.offsetWidth; this.bot.innerHTML = `<b>${o.who ?? 'Glaze Security'}</b>${text}`; this.bot.classList.add('on'); this.botLeft = Math.max(1.5, audio.voice.speak('robot', text) + 0.9); }
  hushBot(): void { this.botLeft = 0; this.bot.classList.remove('on'); }
  title(text: string | null, end = false): void { if (text && this.caption?.textContent === text) return; this.caption?.remove(); this.caption = text ? h('div', `dr-caption ${end ? 'end' : ''}`, text, this.ctx.ui.layer) : null; }
  skippable(on: boolean): void { this.skip?.remove(); this.skip = on ? h('div', 'dr-skip', 'Tap to skip', this.ctx.ui.layer) : null; }
  card(title: string, line: string): El { const c = h('div', 'dr-card', `<div class="big">${title}</div><p>${line}</p>`, this.ctx.ui.layer); requestAnimationFrame(() => c.classList.add('on')); return c; }
}
