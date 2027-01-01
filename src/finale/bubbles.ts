import * as THREE from 'three';
import type { Audio } from '../audio/audio';
import type { Speaker } from '../audio/voice';
import { h } from '../ui/ui';

/** Somebody who can talk: where their head is, and how big. */
export interface Mouth { head(out: THREE.Vector3): THREE.Vector3; /** Head centre to crown, and half width, in metres. */ up: number; wide: number; voice: Speaker | null }
interface Bubble { el: HTMLElement; tail: HTMLElement; who: Mouth; left: number; w: number; h: number }
const PAD = 14;

/** Cut-paper speech bubbles that keep off faces, off the notch and off the pause button. Several may be up at once. */
export class Bubbles {
  private list: Bubble[] = []; private readonly v = new THREE.Vector3(); private readonly top = new THREE.Vector3(); private readonly side = new THREE.Vector3(); private safe = { l: PAD, r: PAD, t: 10, b: 10 };
  /** Screen circle no bubble may cover, e.g. the dial under the player's thumb. */ keep: { x: number; y: number; r: number } | null = null; /** And a box: left, top, right, bottom. */ strip: [number, number, number, number] | null = null; /** Extra room to leave at the bottom. */ floor = 0;
  constructor(private readonly layer: HTMLElement, private readonly camera: THREE.PerspectiveCamera, private readonly audio: Audio, private readonly size: () => [number, number]) { const probe = h('div', '', '', layer); probe.style.cssText = 'position:absolute;padding:var(--t) var(--r) var(--b) var(--l)'; const c = getComputedStyle(probe); this.safe = { l: parseFloat(c.paddingLeft) || PAD, r: parseFloat(c.paddingRight) || PAD, t: parseFloat(c.paddingTop) || 10, b: parseFloat(c.paddingBottom) || 10 }; probe.remove(); }
  /** Speak, and show it. Returns how long it will be up. */
  say(who: Mouth, text: string, o: { hold?: number; mute?: boolean; cls?: string } = {}): number {
    this.drop(who); const el = h('div', `fin-bubble ${o.cls ?? ''}`, '<i></i><span></span>', this.layer); el.querySelector('span')!.textContent = text; const t = (who.voice && !o.mute ? this.audio.voice.speak(who.voice, text) : Math.max(0.5, text.length * 0.045)) + (o.hold ?? 0.75);
    this.list.push({ el, tail: el.querySelector('i')!, who, left: t, w: el.offsetWidth, h: el.offsetHeight }); this.place(); return t;
  }
  drop(who: Mouth): void { this.list = this.list.filter((b) => { if (b.who !== who) return true; b.el.remove(); return false; }); }
  clear(): void { for (const b of this.list) b.el.remove(); this.list = []; }
  get count(): number { return this.list.length; }
  update(dt: number): void { this.list = this.list.filter((b) => { if ((b.left -= dt) > 0) return true; b.el.remove(); return false; }); this.place(); }
  private place(): void {
    if (!this.list.length) return; const [W, H] = this.size(), c = this.camera; c.updateMatrixWorld(); const taken: Array<[number, number, number, number]> = [], S = this.safe;
    for (const b of [...this.list].reverse()) {
      b.who.head(this.v); this.side.setFromMatrixColumn(c.matrixWorld, 0); this.top.copy(this.v).y += b.who.up; const px = (p: THREE.Vector3): [number, number] => { p.project(c); return [(p.x * 0.5 + 0.5) * W, (0.5 - p.y * 0.5) * H]; };
      const rim = this.v.clone().addScaledVector(this.side, b.who.wide), behind = this.v.clone().applyMatrix4(c.matrixWorldInverse).z > -0.1, [tx, ty] = px(this.top.clone()), [hx, hy] = px(this.v.clone()), r = Math.abs(px(rim)[0] - hx), w = b.w / 2, clampX = (x: number): number => Math.min(W - S.r - w, Math.max(S.l + w, x));
      type Spot = { x: number; y: number; cost: number; tail: 'b' | 'l' | 'r' }; const spots: Spot[] = [], push = (x: number, y: number, tail: Spot['tail'], base: number): void => { // x, y is the bubble's centre
        const cx = clampX(x), high = cx + w > W - S.r - 56 ? S.t + 56 : S.t, cy = Math.min(H - S.b - this.floor - b.h / 2, Math.max(high + b.h / 2, y)); let cost = base + Math.hypot(cx - x, cy - y) * 1.6 + Math.hypot(cx - hx, cy - hy) * 0.35; const L = cx - w, R = cx + w, T = cy - b.h / 2, B = cy + b.h / 2;
        if (R > hx - r && L < hx + r && B > ty && T < hy + r * 0.9) cost += 500; if (this.keep) { const k = this.keep, nx = Math.max(L, Math.min(k.x, R)), ny = Math.max(T, Math.min(k.y, B)); if (Math.hypot(nx - k.x, ny - k.y) < k.r) cost += 900; }
        if (this.strip && L < this.strip[2] && R > this.strip[0] && T < this.strip[3] && B > this.strip[1]) cost += 800; for (const [l2, t2, r2, b2] of taken) if (L < r2 + 4 && R > l2 - 4 && T < b2 + 4 && B > t2 - 4) cost += 700; spots.push({ x: cx, y: cy, cost, tail }); };
      push(tx, ty - 14 - b.h / 2, 'b', 0); push(hx + r + 16 + w, hy - b.h * 0.2, 'l', 40); push(hx - r - 16 - w, hy - b.h * 0.2, 'r', 40); push(hx + r + 16 + w, hy + r * 1.3, 'l', 70); push(hx - r - 16 - w, hy + r * 1.3, 'r', 70); push(tx + w * 1.1, ty - 14 - b.h / 2, 'b', 30); push(tx - w * 1.1, ty - 14 - b.h / 2, 'b', 30);
      push(S.l + w, H - 60, 'l', 160); push(W - S.r - w, H - 60, 'r', 160); push(S.l + w, 40, 'l', 200);
      const s = spots.reduce((a, q) => (q.cost < a.cost ? q : a)); taken.push([s.x - w, s.y - b.h / 2, s.x + w, s.y + b.h / 2]); b.el.style.transform = `translate(${(s.x - w).toFixed(1)}px, ${(s.y - b.h / 2).toFixed(1)}px)`; b.tail.className = s.tail; b.tail.style.visibility = behind ? 'hidden' : '';
      if (s.tail === 'b') { b.tail.style.left = `${Math.min(b.w - 20, Math.max(20, tx - s.x + w))}px`; b.tail.style.top = ''; } else { b.tail.style.top = `${Math.min(b.h - 16, Math.max(16, hy - s.y + b.h / 2))}px`; b.tail.style.left = ''; }
    }
  }
}
