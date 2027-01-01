import { ACCENT } from '../kit/palette';
import { CREW, outfitKey } from '../characters/crew';
import { HATS } from '../characters/hats';
import type { CrewId, GameContext, GameId } from '../core/types';
import type { Worn } from '../core/save';
import { DIGITS, ORDER } from '../core/combination';
import { suggestion } from '../core/route';
import { LINKS, LINK_IDS } from '../links/links';
import { h, ICON } from '../ui/ui';
import { slider } from '../ui/settings';
import { TUNING_SPEC, defaultTuning, storeTuning, type TuningKey } from '../core/tuning';
import { Links } from '../links/registry';

const CLOSE = '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19" stroke="#24142f" stroke-width="5" stroke-linecap="round"/></svg>';

/** The Plan: five jobs, who helps whom, and how much of the combination we have. */
export function planBoard(ctx: GameContext, pick: (id: GameId) => void, finale: () => void): HTMLElement {
  const { ui, save } = ctx, d = save.data, el = h('div', 'board', '', ui.layer), W = el.clientWidth, H = el.clientHeight, links = new Links(save), next = suggestion(d);
  const spot: Record<GameId, [number, number]> = { muscle: [0.2, 0.27], safecracker: [0.5, 0.21], driver: [0.8, 0.27], lookout: [0.72, 0.77], insideman: [0.28, 0.77] }, xy = (id: GameId): [number, number] => [spot[id][0] * W, spot[id][1] * H];
  let strings = ''; for (const id of LINK_IDS) { const l = LINKS[id], [x1, y1] = xy(l.from), [x2, y2] = xy(l.to), on = links.has(id), tone = on ? '#159c93' : '#d9261c', q = id === 'wifi' ? 0.5 : 0.68, mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + 12; strings += `<path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}" fill="none" stroke="rgba(36,20,47,.4)" stroke-width="4" transform="translate(2 4)"/><path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}" fill="none" stroke="${on ? '#159c93' : '#d9261c'}" stroke-width="4" ${on ? '' : 'stroke-dasharray="11 6"'}/>`; const ax = (1 - q) ** 2 * x1 + 2 * q * (1 - q) * mx + q * q * x2, ay = (1 - q) ** 2 * y1 + 2 * q * (1 - q) * my + q * q * y2, dir = (Math.atan2((1 - q) * (my - y1) + q * (y2 - my), (1 - q) * (mx - x1) + q * (x2 - mx)) * 180) / Math.PI; strings += `<path d="M-9 -10 L11 0 L-9 10 Z" fill="${tone}" stroke="#24142f" stroke-width="2.5" stroke-linejoin="round" transform="translate(${ax} ${ay}) rotate(${dir})"/>`; }
  const tags: Record<string, [number, number, number]> = { faceplate: [0.35, 0.16, -3], garage: [0.65, 0.16, 3], wifi: [0.845, 0.57, 4], inspector: [0.5, 0.88, -1], lasagna: [0.155, 0.57, -4] };
  for (const id of LINK_IDS) { const l = LINKS[id], [x, y, a] = tags[id], on = links.has(id), t = h('div', `tagl${on ? ' ready' : ''}`, `${on ? '✓ ' : ''}${l.favor}`, el); t.dataset.link = id; t.style.left = `${x * 100}%`; t.style.top = `${y * 100}%`; t.style.setProperty('--a', `${a}deg`); }
  ORDER.forEach((id, i) => { const c = h('button', `job${next === id ? ' next' : ''}`, `<img alt="" src="${ui.portrait(id)}"><b>${CREW[id].role.replace('The ', '')}</b><span class="st">${d.won[id] ? 'Done' : next === id ? 'Do this next' : 'To do'}</span><i class="no${d.won[id] ? '' : ' off'}">${d.won[id] ? DIGITS[id] : '?'}</i>${d.won[id] ? '<i class="stampd">DONE</i>' : ''}`, el); c.style.left = `${spot[id][0] * 100}%`; c.style.top = `${spot[id][1] * 100}%`; c.style.setProperty('--a', `${[-4, 2, 3, -2, 3][i]}deg`); c.style.setProperty('--accent', ACCENT[id].main); c.dataset.job = id; if (id === 'driver') c.classList.add('flip'); c.addEventListener('click', () => { ctx.audio.play('tap'); el.remove(); pick(id); }); });
  const svg = (inner: string): string => `<svg viewBox="0 0 ${W} ${H}" style="pointer-events:none">${inner}</svg>`; el.insertAdjacentHTML('afterbegin', svg(strings));
  el.insertAdjacentHTML('beforeend', svg(ORDER.map((id) => { const [x, y] = xy(id); return `<circle cx="${x}" cy="${y - 52}" r="8" fill="#ffe066" stroke="#24142f" stroke-width="3"/>`; }).join('')));
  const mid = h('div', 'mid', `<div class="big">The Plan</div><div class="combo">${ORDER.map((id) => `<span>${d.won[id] ? DIGITS[id] : '?'}</span>`).join('')}</div>`, el);
  if (save.allWon) ui.button('The Final Job', finale, 'pink', mid).dataset.act = 'finale'; else h('div', '', `<b>${save.wins} of 5</b> jobs done`, mid);
  ui.round(CLOSE, 'Close', () => el.remove(), el).classList.add('x'); return el;
}

/** Outfits and hats, tried on by the real character beside the panel. */
export function wardrobe(ctx: GameContext, start: CrewId, show: (id: CrewId, worn: Worn) => void, shot: (id: CrewId, w: Worn) => string, close: () => void): HTMLElement {
  const { ui, save, audio } = ctx, el = h('div', 'wardrobe', '', ui.layer); let who = start, asked = '';
  const draw = (): void => {
    const keep = el.querySelector('.scroll')?.scrollTop ?? 0; el.innerHTML = ''; const d = save.data, w = d.worn[who], tabs = h('div', 'tabs', '', el);
    for (const id of ORDER) { const b = h('button', id === who ? 'on' : '', `<img alt="${CREW[id].role}" src="${ui.portrait(id)}">`, tabs); b.style.setProperty('--accent', ACCENT[id].main); b.dataset.who = id; b.addEventListener('click', () => { who = id; audio.play('tap'); show(who, save.data.worn[who]); draw(); }); }
    h('div', 'cash', `$${d.cash.toLocaleString('en-US')}`, tabs); ui.round(CLOSE, 'Close', () => { el.remove(); close(); }, tabs);
    const list = h('div', 'scroll', '', el);
    const item = (key: string, name: string, quip: string, price: number, on: boolean, img: string, wear: () => void): void => {
      const owned = price === 0 || d.owned.includes(key), poor = !owned && d.cash < price, e = h('button', `item${on ? ' on' : ''}${poor ? ' poor' : ''}${asked === key ? ' asked' : ''}`, `<img alt="" src="${img}"><b>${name}</b><small>${on ? 'Wearing' : owned ? quip : asked === key ? `Buy for $${price}?` : `$${price}`}</small>`, list); e.dataset.item = key;
      e.addEventListener('click', () => { if (!owned) { if (poor) { audio.play('deny'); ui.toast(`$${price - d.cash} short`, 1.2); return; } if (asked !== key) { asked = key; audio.play('tap'); draw(); return; } save.change((s) => { s.cash -= price; s.owned.push(key); }); audio.play('cash'); } else audio.play('pop'); asked = ''; wear(); save.write(); show(who, save.data.worn[who]); draw(); });
    };
    for (const o of CREW[who].outfits) item(outfitKey(who, o.id), o.name, o.quip, o.price, w.outfit === o.id, shot(who, { outfit: o.id, hat: null }), () => { save.data.worn[who].outfit = o.id; });
    for (const x of HATS) { const on = w.hat === x.id; item(`hat.${x.id}`, x.name, x.quip, x.price, on, shot(who, { outfit: w.outfit, hat: x.id }), () => { save.data.worn[who].hat = on ? null : x.id; }); }
    list.scrollTop = keep;
  };
  draw(); show(who, save.data.worn[who]); return el;
}

/** Five taps on the title. Live sliders and shortcuts, for fixing feel by hand. */
export function tuningMenu(ctx: GameContext, refresh: () => void): void {
  const { ui, tuning, save } = ctx, links = new Links(save), veil = h('div', 'veil', '', ui.root), s = h('div', 'card sheet dev', '<h2 class="big">Tuning</h2>', veil);
  for (const k of Object.keys(TUNING_SPEC) as TuningKey[]) { const t = TUNING_SPEC[k]; slider(s, t.label, t.min, t.max, tuning[k], (v) => { tuning[k] = v; storeTuning(tuning); }, (v) => v.toFixed(2)); }
  const a = h('div', 'grid', '', s), b = h('div', 'grid', '', s), c = h('div', 'grid', '', s);
  for (const id of ORDER) ui.button(`Win ${CREW[id].role.replace('The ', '')}`, () => { save.change((d) => { d.won[id] = true; }); links.grantFrom(id); ui.toast(`${CREW[id].role}: won`); refresh(); }, 'small', a);
  for (const id of LINK_IDS) ui.button(`Favor: ${id}`, () => { links.grant(id); ui.toast(`${LINKS[id].favor}`); refresh(); }, 'small plain', b);
  ui.button('+$1000', () => { save.change((d) => { d.cash += 1000; }); refresh(); }, 'small teal', c); ui.button('Final Job', () => { veil.remove(); ctx.goTo('finale'); }, 'small teal', c);
  ui.button('Copy values', () => { const text = JSON.stringify(tuning, null, 2); void (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(() => ui.toast('Copied'), () => { prompt('Copy these:', text); }); }, 'small teal', c);
  ui.button('Defaults', () => { Object.assign(tuning, defaultTuning()); storeTuning(tuning); veil.remove(); tuningMenu(ctx, refresh); }, 'small plain', c); ui.button('Close', () => veil.remove(), 'small pink', c);
}
export { ICON };
