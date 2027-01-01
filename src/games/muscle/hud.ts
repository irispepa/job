import * as THREE from 'three';
import './muscle.css';
import { clamp } from '../../core/math';
import type { Stick } from '../../core/input';
import { h, type Ui } from '../../ui/ui';
import type { Weapon } from './sim';

const LADLE = '<svg viewBox="0 0 64 64"><path d="M45 7c3-2 7 1 5 5L32 38" fill="none" stroke="#24142f" stroke-width="10" stroke-linecap="round"/><path d="M45 7c3-2 7 1 5 5L32 38" fill="none" stroke="#9aa4b8" stroke-width="5" stroke-linecap="round"/><path d="M6 36h34c0 13-7 21-17 21S6 49 6 36z" fill="#dfe6f4" stroke="#24142f" stroke-width="4"/><path d="M7 36c1-9 7-8 9-12 4-5 11-3 13 2 5 0 9 4 10 10z" fill="#ffedb8" stroke="#24142f" stroke-width="4" stroke-linejoin="round"/></svg>';
const PAN = '<svg viewBox="0 0 64 64"><path d="M40 40l17 17" stroke="#24142f" stroke-width="13" stroke-linecap="round"/><path d="M42 42l15 15" stroke="#ee4230" stroke-width="7" stroke-linecap="round"/><circle cx="26" cy="26" r="21" fill="#5b5276" stroke="#24142f" stroke-width="4"/><circle cx="26" cy="26" r="14" fill="#4a4260"/><path d="M15 22c2-5 6-8 11-8" stroke="#a9a0cc" stroke-width="4" fill="none" stroke-linecap="round"/></svg>';
const MUG = '<svg viewBox="0 0 48 48"><path class="steam" d="M15 11c-3-4 3-5 0-9M25 11c-3-4 3-5 0-9" stroke="#fff0d4" stroke-width="3.500" fill="none" stroke-linecap="round"/><path d="M34 21h5c7 0 7 15-1 15h-5" fill="none" stroke="#24142f" stroke-width="8"/><path d="M34 21h5c7 0 7 15-1 15h-5" fill="none" stroke="#fff0d4" stroke-width="3"/><path d="M5 15h31v22c0 5-3 8-8 8H13c-5 0-8-3-8-8z" fill="#fff0d4" stroke="#24142f" stroke-width="4"/><g class="calm"><path d="M12 27c2-3 5-3 6 0M23 27c2-3 5-3 6 0M15 34c3 4 8 4 11 0" fill="none" stroke="#24142f" stroke-width="2.800" stroke-linecap="round"/></g><g class="cross"><path d="M11 24l8 3M30 24l-8 3M15 37c3-4 8-4 11 0" fill="none" stroke="#24142f" stroke-width="2.800" stroke-linecap="round"/><circle cx="16" cy="30" r="2" fill="#24142f"/><circle cx="25" cy="30" r="2" fill="#24142f"/></g></svg>';

interface Bubble { el: HTMLElement; left: number; at: () => THREE.Vector3 | null; cls: string }
/** Patience, robots left, the swap button, the reticle, and what robots say. */
export class Hud {
  private readonly root; private readonly fill; private readonly meter; private readonly left; private readonly leftN; private readonly arrow; private readonly ret; private readonly swapBtn; private readonly base; private readonly knob; private readonly hurtEl; private readonly boss; private readonly bossFill; private readonly bossName; private bubbles: Bubble[] = []; private readonly v = new THREE.Vector3(); private lastLeft = ''; private lastHp = -1; private hitT = 0; private bossOn = false; private hidden = false;
  constructor(private readonly ui: Ui, onSwap: () => void) {
    const r = (this.root = h('div', 'mu', '', ui.layer)); this.hurtEl = h('div', 'mu-hurt', '', r); this.meter = h('div', 'mu-meter', `${MUG}<div class="bar"><i></i><b>PATIENCE</b></div>`, r); this.fill = this.meter.querySelector('i')!; this.left = h('div', 'mu-left', '', r); this.leftN = h('span', '', '', this.left);
    this.arrow = h('div', 'mu-arrow', '<svg viewBox="0 0 48 48"><path d="M24 3l19 25H31v16H17V28H5z" fill="#ffe066" stroke="#24142f" stroke-width="4" stroke-linejoin="round"/></svg>', r); this.ret = h('div', 'mu-ret', '<i></i><i></i><i></i><i></i><u></u>', r);
    this.boss = h('div', 'mu-boss', '<b></b><div><i></i></div>', r); this.bossFill = this.boss.querySelector('i')!; this.bossName = this.boss.querySelector('b')!;
    this.base = h('div', 'mu-stick', '', r); this.knob = h('div', 'mu-knob', '', this.base); this.swapBtn = h('button', 'mu-swap', '', r); this.swapBtn.setAttribute('aria-label', 'Swap utensil'); this.swapBtn.dataset.act = 'swap'; this.swapBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onSwap(); this.pop(this.swapBtn); }); this.weapon('ladle');
  }
  private pop(e: HTMLElement): void { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
  show(on: boolean): void { this.hidden = !on; this.root.classList.toggle('off', !on); if (!on) for (const b of this.bubbles.splice(0)) b.el.remove(); }
  weapon(w: Weapon): void { this.swapBtn.innerHTML = `${w === 'ladle' ? PAN : LADLE}<span>${w === 'ladle' ? 'PAN' : 'LADLE'}</span>`; this.ret.classList.toggle('pan', w === 'pan'); }
  nag(on: boolean): void { this.swapBtn.classList.toggle('nag', on); }
  hp(v: number): void { const k = Math.round(v); if (k === this.lastHp) return; if (k < this.lastHp - 2) this.pop(this.meter); this.lastHp = k; this.fill.style.transform = `scaleX(${(v / 100).toFixed(3)})`; this.meter.classList.toggle('low', v < 35); }
  count(n: number, text: string): void { const s = n > 0 ? `${n} robot${n === 1 ? '' : 's'} left` : text; if (s === this.lastLeft) return; this.lastLeft = s; this.leftN.textContent = s; this.left.classList.toggle('go', n <= 0); this.pop(this.left); }
  bossBar(k: number | null, name = ''): void { const on = k !== null; if (on && name !== this.bossName.textContent) this.bossName.textContent = name; if (on !== this.bossOn) { this.bossOn = on; this.boss.classList.toggle('on', on); } if (on) this.bossFill.style.transform = `scaleX(${clamp(k!).toFixed(3)})`; }
  /** Push from the direction the hit came from. */
  hurt(angle: number, amount: number): void { this.hurtEl.style.setProperty('--a', `${angle}rad`); this.hurtEl.style.setProperty('--k', String(clamp(0.45 + amount / 40))); this.pop(this.hurtEl); }
  hit(): void { this.hitT = 0.12; }
  stick(s: Stick): void { const t = s.touch; this.base.classList.toggle('on', !!t); if (t) { this.base.style.transform = `translate(${t.startX}px, ${t.startY}px)`; this.knob.style.transform = `translate(${t.x - t.startX}px, ${t.y - t.startY}px)`; } }

  /** Something a robot says, pinned over its head. */
  say(text: string, at: () => THREE.Vector3 | null, seconds = 2, cls = ''): void { if (this.hidden) return; if (cls === 'pay' && this.bubbles.some((b) => b.cls === 'warn' && b.left > 0.6)) return; for (const b of this.bubbles.splice(0)) b.el.remove(); const el = h('div', `mu-say ${cls}`, '', this.root); el.textContent = text; el.style.visibility = 'hidden'; this.bubbles.push({ el, left: seconds, at, cls }); }
  update(dt: number, cam: THREE.PerspectiveCamera, W: number, H: number, aim: { lock: number; ready: boolean }, goal: { x: number; z: number; show: boolean }): void {
    this.hitT = Math.max(0, this.hitT - dt); this.ret.style.setProperty('--s', (1.25 - aim.lock * 0.45 + this.hitT * 4).toFixed(2)); this.ret.classList.toggle('on', aim.lock > 0.3); this.ret.classList.toggle('hit', this.hitT > 0);
    for (const b of [...this.bubbles]) { b.left -= dt; const p = b.at(); if (b.left <= 0 || !p) { b.el.remove(); this.bubbles.splice(this.bubbles.indexOf(b), 1); continue; } this.v.copy(p).project(cam); const off = this.v.z > 1; b.el.style.visibility = off ? 'hidden' : 'visible'; const w = b.el.offsetWidth / 2 + 8, x = clamp((this.v.x * 0.5 + 0.5) * W, w + 50, W - w - 50), y = clamp((0.5 - this.v.y * 0.5) * H, 112, H * 0.72); b.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; }
    // arrow: sits on the goal when it is in view, slides round the edge when it is not
    this.arrow.classList.toggle('on', goal.show); if (!goal.show) return; this.v.set(goal.x, 2.5, goal.z).project(cam); let x = this.v.x, y = this.v.y; const behind = this.v.z > 1; if (behind) { x = -x; y = -1; } const inside = !behind && Math.abs(x) < 0.84 && Math.abs(y) < 0.62;
    if (inside) { const sx = (x * 0.5 + 0.5) * W, sy = (0.5 - y * 0.5) * H; this.arrow.style.transform = `translate(${sx.toFixed(1)}px, ${Math.max(112, sy).toFixed(1)}px) rotate(180deg)`; } else { const right = x > 0; this.arrow.style.transform = `translate(${right ? W - 92 : 92}px, ${(H * 0.46).toFixed(1)}px) rotate(${right ? 90 : -90}deg)`; }
  }
  /** Five stars, big enough for a cross thumb. Resolves with the answer, or 0 if nobody answers. */
  stars(question: string): { pick: Promise<number>; close: () => void } {
    const c = h('div', 'card mu-rate', `<b class="big">${question}</b><div></div>`, this.ui.layer), row = c.querySelector('div')!; let done: (n: number) => void = () => {}; const pick = new Promise<number>((r) => { done = r; }), els: HTMLButtonElement[] = [];
    for (let i = 1; i <= 5; i++) { const b = h('button', '', '<svg viewBox="0 0 48 48"><path d="M24 3l6.400 13.600 14.600 1.900-10.800 10.200 2.800 14.800L24 36.300 11 43.500l2.800-14.800L3 18.500l14.600-1.900z" stroke="#24142f" stroke-width="3.500" stroke-linejoin="round"/></svg>', row); b.setAttribute('aria-label', `${i} star${i > 1 ? 's' : ''}`); b.dataset.act = `star${i}`; b.addEventListener('pointerdown', (e) => { e.preventDefault(); els.forEach((q, k) => q.classList.toggle('on', k < i)); done(i); }); els.push(b); } return { pick, close: () => c.remove() };
  }
}
