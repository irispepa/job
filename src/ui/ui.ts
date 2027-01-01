import './style.css';
import type { Audio } from '../audio/audio';
import type { CrewId } from '../core/types';
import { ACCENT } from '../kit/palette';
import { CREW } from '../characters/crew';
import type { Link } from '../links/links';
import { Bag, Rng } from '../core/rng';

export type El = HTMLElement;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '', parent?: Element): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; parent?.append(e); return e;
}
export const ICON = {
  pause: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="6" height="18" rx="2" fill="#24142f"/><rect x="14" y="3" width="6" height="18" rx="2" fill="#24142f"/></svg>',
  undo: '<svg viewBox="0 0 24 24"><path d="M10 4 3 10l7 6v-4c5 0 8 1 10 6 0-7-4-10-10-10z" fill="#24142f"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path fill="#24142f" d="M10 1h4l.6 3 2 .9 2.6-1.7 2.8 2.8L20.300 8.600l.9 2 2.800.6v4l-2.800.6-.9 2 1.700 2.600-2.800 2.800-2.600-1.700-2 .9-.6 2.600h-4l-.6-2.600-2-.9-2.600 1.700-2.800-2.800 1.700-2.600-.9-2L0 15.200v-4l2.800-.6.9-2L2 6l2.800-2.800 2.600 1.700 2-.9z"/><circle cx="12" cy="13" r="4" fill="#fff0d4"/></svg>',
  hanger: '<svg viewBox="0 0 24 24"><path d="M12 9a3 3 0 1 0-3-3M12 9v2L2 18c-1 1 0 2 1 2h18c1 0 2-1 1-2L12 11" fill="none" stroke="#24142f" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  board: '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="18" rx="2" fill="#24142f"/><path d="M6 8l6 8 6-7" stroke="#ee4230" stroke-width="2.200" fill="none"/><circle cx="6" cy="8" r="2" fill="#ffe066"/><circle cx="12" cy="16" r="2" fill="#ffe066"/><circle cx="18" cy="9" r="2" fill="#ffe066"/></svg>',
} as const;

export interface SayOpts { /** Seconds to hold after speaking. */ hold?: number; /** Replace whatever is on air. */ urgent?: boolean; radio?: boolean }
interface Line { who: CrewId; text: string; hold: number; done: () => void }

/** DOM interface above the canvas. Scenes add to `layer`; the shell clears it between scenes. */
export class Ui {
  readonly root: El; layer: El; private readonly radio: El; private readonly line: El; private readonly who: El; private readonly pic: HTMLImageElement;
  private queue: Line[] = []; private now: (Line & { left: number }) | null = null; private promptEl: El | null = null; private promptText = ''; private toastLeft = 0; private toastEl: El | null = null;
  private readonly bags = new Map<string, Bag<string>>(); private readonly rng = new Rng(Date.now() & 0xffff); helpOpen: El | null = null;
  /** Filled in by the shell; renders a head shot in the current outfit. */
  portrait: (who: CrewId) => string = () => '';
  /** Jump to a crew member's game, remembering where we came from. */
  onHelp: (link: Link) => void = () => {};

  constructor(parent: El, private readonly audio: Audio) {
    this.root = h('div', '', '', parent); this.root.id = 'ui'; this.layer = h('div', 'layer', '', this.root);
    this.radio = h('div', '', '', this.root); this.radio.id = 'radio'; const f = h('div', 'face', '', this.radio); this.pic = h('img', '', '', f); this.pic.alt = ''; this.pic.draggable = false;
    const w = h('div', 'words', '', this.radio); this.who = h('div', 'who', '', w); this.line = h('div', 'line', '', w);
  }
  /** Wipe everything a scene added. */
  clear(): void { this.layer.remove(); this.layer = h('div', 'layer'); this.root.prepend(this.layer); this.queue = []; this.now = null; this.radio.classList.remove('on'); this.promptEl = null; this.promptText = ''; this.toastEl = null; this.helpOpen = null; }

  button(label: string, onTap: () => void, cls = '', parent: Element = this.layer): HTMLButtonElement {
    const b = h('button', `btn ${cls}`, label, parent); b.addEventListener('click', (e) => { e.stopPropagation(); if (b.disabled) return; this.audio.play(cls.includes('plain') ? 'back' : 'tap'); onTap(); }); return b;
  }
  round(icon: string, label: string, onTap: () => void, parent: Element = this.layer): HTMLButtonElement {
    const b = h('button', 'round', icon, parent); b.setAttribute('aria-label', label); b.addEventListener('click', (e) => { e.stopPropagation(); this.audio.play('tap'); onTap(); }); return b;
  }

  /** Crew member speaks over the radio, with gibberish and a subtitle. Resolves when finished. */
  say(who: CrewId, text: string, o: SayOpts = {}): Promise<void> {
    return new Promise((done) => { const l: Line = { who, text, hold: o.hold ?? 0.9, done }; if (o.urgent) { this.queue.forEach((q) => q.done()); this.queue = []; if (this.now) { this.now.done(); this.now = null; } } if (this.queue.length < 3) this.queue.push(l); else done(); });
  }
  /** Say one of several lines, never the same one twice running. */
  sayOne(who: CrewId, key: string, lines: readonly string[], o?: SayOpts): Promise<void> { return this.say(who, this.draw(key, lines), o); }
  draw(key: string, lines: readonly string[]): string { const id = `${key}|${lines.join('|')}`; let b = this.bags.get(id); if (!b) this.bags.set(id, (b = new Bag(lines, this.rng))); return b.draw(); } // the lines are part of the key: every game has an "offer", and they are not the same one
  get speaking(): CrewId | null { return this.now?.who ?? null; }
  hush(): void { this.queue.forEach((q) => q.done()); this.queue = []; if (this.now) this.now.left = 0; }

  /** One short tutorial hint. Same text twice is ignored; null removes it. */
  prompt(text: string | null): void { if ((text ?? '') === this.promptText) return; this.promptEl?.remove(); this.promptEl = null; this.promptText = text ?? ''; if (text) this.promptEl = h('div', 'prompt', text, this.layer); }
  toast(text: string, seconds = 1.8): void { this.toastEl?.remove(); this.toastEl = h('div', 'toast', text, this.layer); this.toastLeft = seconds; }

  /** The signpost: who could help, what it changes, and a way straight there. */
  help(link: Link, onDecline?: () => void): void {
    this.helpOpen?.remove(); const a = ACCENT[link.from], c = h('div', 'card help', '', this.layer); this.helpOpen = c; c.style.setProperty('--accent', a.main); c.dataset.link = link.id;
    const i = h('img', '', '', c); i.src = this.portrait(link.from); i.alt = ''; h('div', 'what', `<b>${CREW[link.from].role} can help</b>${link.obstacle}.<br>With help: ${link.effect.charAt(0).toLowerCase()}${link.effect.slice(1)}.`, c);
    const acts = h('div', 'acts', '', c); this.button(`Go to ${CREW[link.from].role}`, () => this.onHelp(link), 'small pink', acts).dataset.act = 'help'; this.button('The long way', () => { this.closeHelp(); onDecline?.(); }, 'small plain', acts).dataset.act = 'decline';
  }
  closeHelp(): void { this.helpOpen?.remove(); this.helpOpen = null; }

  update(dt: number): void {
    if (this.toastEl && (this.toastLeft -= dt) <= 0) { this.toastEl.remove(); this.toastEl = null; }
    if (this.now) { const n = this.now; n.left -= dt; const lv = this.audio.voice.level(n.who); this.pic.style.transform = `translateY(${(-lv * 5).toFixed(1)}px) scale(${(1 + lv * 0.05).toFixed(3)}, ${(1 + lv * 0.11).toFixed(3)})`; if (n.left <= 0) { this.now = null; n.done(); if (!this.queue.length) { this.radio.classList.remove('on'); this.audio.play('radioOff', { gain: 0.4 }); } } return; }
    const n = this.queue.shift(); if (!n) return;
    const a = ACCENT[n.who]; this.radio.style.setProperty('--accent', a.main); this.radio.style.setProperty('--accent-dark', a.dark); this.pic.src = this.portrait(n.who); this.who.textContent = CREW[n.who].role; this.line.textContent = n.text; this.radio.classList.add('on');
    this.audio.play('radioOn', { gain: 0.5 }); this.now = { ...n, left: this.audio.voice.speak(n.who, n.text) + n.hold };
  }
}
