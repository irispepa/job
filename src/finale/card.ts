import type { CrewId, GameContext } from '../core/types';
import type { SaveData } from '../core/save';
import { ACCENT } from '../kit/palette';
import { CREW } from '../characters/crew';
import { ORDER } from '../core/combination';
import { ease } from '../core/math';
import { h } from '../ui/ui';
import { summarise } from './summary';
import { PROMPTS } from './lines';
import '../results/results.css';

/** The bill for the whole heist, in the same paper as every other result. */
export function summaryCard(ctx: GameContext, data: SaveData, point: (id: CrewId) => void, after: (s: number, fn: () => void) => void, home: () => void): HTMLElement {
  const { ui, audio, feel } = ctx, s = summarise(data); h('div', 'fin-shade', '', ui.layer); const box = h('div', 'result won fin-sum', '', ui.layer), head = h('div', 'head', '', box); h('div', 'tag', 'The Final Job: done', head); const take = h('div', 'take', '$0', head);
  const title = h('h1', 'big', '', box); title.textContent = s.title; const quip = h('p', 'quip', '', box); quip.textContent = s.quip; const stats = h('div', 'stats', '', box), cells = s.rows.map((r) => h('div', '', `<b>${r.value}</b>${r.label}`, stats));
  const who = h('div', 'who', '', box), note = h('div', 'note', '', box), chips = s.losses.map((l) => { const c = h('div', '', `<img alt="${CREW[l.id].role}" src="${ui.portrait(l.id)}"><b class="${l.n ? '' : 'none'}">${l.n}</b>`, who); c.style.setProperty('--accent', ACCENT[l.id].main); return c; });
  const row = h('div', 'go', '', box); ui.button(PROMPTS.home, home, 'pink', row).dataset.act = 'hideout';
  after(0.35, () => { audio.play('cash', { gain: 0.8 }); const t0 = { k: 0 }; for (let i = 1; i <= 20; i++) after((i / 20) * 0.8, () => { t0.k = ease.out(i / 20); take.textContent = `$${Math.round(s.earned * t0.k).toLocaleString('en-US')}`; }); });
  cells.forEach((c, i) => after(0.6 + i * 0.2, () => { c.classList.add('in'); audio.play('stamp', { gain: 0.45, rate: 1 + i * 0.06 }); feel.shake(0.1); }));
  let i = 0; const next = (): void => { const l = s.losses[i % ORDER.length]; chips.forEach((c, k) => c.classList.toggle('now', k === i % ORDER.length)); note.innerHTML = ''; h('em', '', `${CREW[l.id].role}, ${l.n === 1 ? 'one loss' : `${l.n} losses`}: `, note); note.append(l.note); if (i) audio.play('tick', { gain: 0.25 }); point(l.id); i++; after(2.4, next); }; after(1.5, next); h('em', '', 'Losses, by crew member', note);
  const room = ctx.stage.height - 20, tall = box.scrollHeight; if (tall > room) box.style.zoom = String(Math.max(0.74, room / tall)); return box;
}
