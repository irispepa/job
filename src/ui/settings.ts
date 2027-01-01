import type { Audio } from '../audio/audio';
import type { Save } from '../core/save';
import { h, type Ui } from './ui';

export function slider(parent: Element, label: string, min: number, max: number, value: number, onInput: (v: number) => void, show: (v: number) => string): HTMLInputElement {
  const row = h('label', 'slider', `<span>${label}</span>`, parent), i = h('input', '', '', row), out = h('b', '', show(value), row);
  i.type = 'range'; i.min = String(min); i.max = String(max); i.step = '0.01'; i.value = String(value); i.addEventListener('input', () => { const v = Number(i.value); out.textContent = show(v); onInput(v); }); return i;
}
const pct = (v: number): string => `${Math.round(v * 100)}`;
/** Sound, music, look sensitivity and reset. */
export function settingsSheet(ui: Ui, save: Save, audio: Audio, canReset: boolean, onReset?: () => void): void {
  const veil = h('div', 'veil', '', ui.root), s = h('div', 'card sheet', '<h2 class="big">Settings</h2>', veil); s.style.width = '460px'; const S = save.data.settings;
  slider(s, 'Sound', 0, 1, S.sound, (v) => { S.sound = v; audio.applySettings(); }, pct).addEventListener('change', () => audio.play('ding'));
  slider(s, 'Music', 0, 1, S.music, (v) => { S.music = v; audio.applySettings(); }, pct); slider(s, 'Look speed', 0.4, 2, S.look, (v) => { S.look = v; }, pct);
  slider(s, 'Camera shake', 0, 1, S.shake, (v) => { S.shake = v; }, pct);
  const row = h('div', 'row', '', s); ui.button('Done', () => { save.write(); veil.remove(); }, 'pink', row);
  if (canReset) { let armed = false; const b = ui.button('Reset save', () => { if (!armed) { armed = true; b.textContent = 'Really? Tap again'; return; } save.reset(); veil.remove(); onReset?.(); }, 'plain', row); }
}
