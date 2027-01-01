import { expect, test, type Page } from '@playwright/test';
import { act, clean, open, settle, step } from './helpers';

interface State { mode: string; shift: number; clock: number; orders: Array<{ recipe: string; left: number }>; items: Array<{ id: number; recipe: string; state: string; spot: string; phase: string }>; jobs: number; violations: number; favorUsed: boolean; stats: { served: number; perfect: number; best: number }; trouble: { kind: string; state: string; spot: string } | null; power: boolean; help: boolean; offered: boolean; over: string | null; tut: number; held: number; party: boolean; show: boolean }
type Hooks = Record<string, (...a: unknown[]) => unknown>; type Spots = Record<string, { x: number; y: number }>;
const call = (page: Page, name: string, ...args: unknown[]): Promise<unknown> => page.evaluate(([n, a]) => (window.__game!.debug() as unknown as Hooks)[n as string](...(a as unknown[])), [name, args] as const);
const state = (page: Page): Promise<State> => call(page, 'state') as Promise<State>;
/** Step without drawing until something is true. */
async function until(page: Page, what: string, max = 9000): Promise<void> {
  const ok = await page.evaluate(async ([w, m]) => { const g = window.__game!, d = g.debug() as unknown as Hooks, f = new Function('s', `return ${w}`) as (s: unknown) => boolean; for (let i = 0; i < (m as number); i += 5) { if (g.where() !== 'insideman' || f(d.state())) return true; g.step(5, i % 200 === 0); await null; } return false; }, [what, max] as const); expect(ok, what).toBe(true);
}
const start = async (page: Page, setup?: () => void): Promise<string[]> => { const errors = await open(page); if (setup) await page.evaluate(setup); await page.evaluate(() => { window.__game!.seed(7); void window.__game!.go('insideman'); }); await settle(page, 'insideman'); await step(page, 5); return errors; };
const tap = async (page: Page, spot: string): Promise<void> => { const p = ((await call(page, 'spots')) as Spots)[spot]; await page.evaluate((q) => window.__game!.input.tap(q.x, q.y), p); await step(page, 1); };
const drag = async (page: Page, from: string, to: string): Promise<void> => { const s = (await call(page, 'spots')) as Spots; await page.evaluate(([a, b]) => { const g = window.__game!; g.input.down(5, a.x, a.y); g.step(1); for (let i = 1; i <= 8; i++) { g.input.move(5, a.x + ((b.x - a.x) * i) / 8, a.y + ((b.y - a.y) * i) / 8); g.step(1); } g.input.up(5); g.step(1); }, [s[from], s[to]] as const); };
const ending = async (page: Page): Promise<void> => { for (let i = 0; i < 80 && (await page.evaluate(() => window.__game!.where())) === 'insideman'; i++) await step(page, 20); await settle(page, 'results'); };

test('the first dish is taught one tap at a time, and every target fits a thumb @short', async ({ page }) => {
  const errors = await start(page), view = page.viewportSize()!; await step(page, 120); await expect(page.locator('.prompt')).toContainText('Tap the dough'); await expect(page.locator('.im-ticket')).toHaveCount(1);
  const spots = (await call(page, 'spots')) as Spots, used = Object.entries(spots).filter(([k]) => !['bin', 'fuse', 'glaze', 'pass'].includes(k)); for (const [k, p] of used) { expect(p.x, k).toBeGreaterThan(14); expect(p.x, k).toBeLessThan(view.width - 14); expect(p.y, k).toBeGreaterThan(90); expect(p.y, k).toBeLessThan(view.height - 30); for (const [j, q] of used) if (j < k) expect(Math.hypot(p.x - q.x, p.y - q.y), `${k} ${j}`).toBeGreaterThanOrEqual(44); }
  await tap(page, 'dough'); expect((await state(page)).items[0].state).toBe('fly'); await until(page, "s.items[0].phase === 'gold'"); await step(page, 2); await expect(page.locator('.prompt')).toContainText('Gold'); await tap(page, (await state(page)).items[0].spot); await until(page, "s.items[0].state === 'ready'"); await tap(page, (await state(page)).items[0].spot); await until(page, 's.stats.served === 1'); const s = await state(page); expect(s.stats.perfect).toBe(1); expect(s.tut).toBe(0); clean(errors);
});
test('food can be dragged, held food answers in one frame, and fast taps queue', async ({ page }) => {
  const errors = await start(page); await call(page, 'clean'); await step(page, 90); const s = (await call(page, 'spots')) as Spots; await page.evaluate((p) => window.__game!.input.down(9, p.x, p.y), s.dough); expect((await state(page)).held).toBeGreaterThan(0); await page.evaluate(() => window.__game!.input.up(9)); await step(page, 1); await drag(page, 'veg', 'board1'); expect((await state(page)).items.find((i) => i.recipe === 'soup')!.spot).toBe('board1');
  await tap(page, 'dough'); expect((await state(page)).items.length).toBe(3); await until(page, "s.items.every((i) => i.state === 'cook' || i.state === 'ready')", 600); await drag(page, 'board1', 'hob0'); expect((await state(page)).items.find((i) => i.recipe === 'soup')!.spot).toBe('hob0'); await drag(page, 'veg', 'sink'); expect((await state(page)).items.length).toBe(3); clean(errors);
});
test('trouble is one tap away @short', async ({ page }) => {
  const errors = await start(page); await call(page, 'shift', 2); for (const k of ['rat', 'fire', 'power', 'glaze']) { await call(page, 'event', k); await until(page, "s.trouble && s.trouble.state === 'on'"); await step(page, 20); await call(page, 'tap', k === 'rat' ? 'rat' : (await state(page)).trouble!.spot); await until(page, '!s.trouble', 400); } const s = await state(page); expect(s.violations).toBe(0); expect(s.power).toBe(true); clean(errors);
});
test('a bot works the whole night without help and gets paid', async ({ page }) => {
  const errors = await start(page); await call(page, 'auto', true, true); await until(page, "s.mode === 'ask' || s.over === 'lose'", 12_000); await page.waitForTimeout(400); await expect(page.locator('.help')).toContainText('The Lookout can help'); await act(page, 'decline'); await step(page, 5);
  for (let n = 0; n < 2; n++) { await until(page, "s.mode === 'board' || s.mode === 'ask'", 12_000); if ((await state(page)).mode === 'ask') await act(page, 'decline'); await act(page, 'open'); await step(page, 5); expect((await state(page)).shift).toBe(n + 1); } await until(page, 's.party', 12_000); await ending(page);
  const d = await page.evaluate(() => window.__game!.save.data); expect(d.won.insideman).toBe(true); expect(d.favors).toContain('lasagna'); expect(d.cash).toBeGreaterThanOrEqual(150); expect(d.notes['insideman.checkpoint']).toBe(0); clean(errors);
});
test('the first violation brings the offer, and the long way carries on', async ({ page }) => {
  const errors = await start(page); await call(page, 'clean'); await step(page, 60); await call(page, 'violate', 'burnt', 'tower'); await until(page, "s.mode === 'ask'", 400); const c = (await state(page)).clock; await step(page, 120); expect((await state(page)).clock).toBe(c); await expect(page.locator('.help')).toBeVisible(); await page.waitForTimeout(400); await act(page, 'decline'); await step(page, 60); const s = await state(page); expect(s.mode).toBe('play'); expect(s.clock).toBeLessThan(c); expect(s.violations).toBe(1); clean(errors);
});
test('with help the inspector sits down and sees nothing', async ({ page }) => {
  const errors = await start(page, () => window.__game!.grant('inspector')); await call(page, 'clean'); await step(page, 30); await call(page, 'violate', 'plates'); await step(page, 130); let s = await state(page); expect(s.help).toBe(true); expect(s.favorUsed).toBe(true); expect(s.violations).toBe(0); await expect(page.locator('.im-stamp')).toContainText('I saw'); await call(page, 'violate', 'rat'); await step(page, 200); s = await state(page); expect(s.violations).toBe(1); expect(s.mode).toBe('play'); await expect(page.locator('.help')).toHaveCount(0); clean(errors);
});
test('losing shows the evidence, and a retry starts at the same shift @short', async ({ page }) => {
  const errors = await start(page); await call(page, 'shift', 1); await step(page, 30); await call(page, 'lose'); await until(page, 's.show', 300); await step(page, 30); await expect(page.locator('.im-photo:visible').first()).toBeVisible(); expect(await page.locator('.im-photo').count()).toBeGreaterThanOrEqual(3); await ending(page); expect(await page.evaluate(() => window.__game!.save.data.losses.insideman)).toBe(1);
  await act(page, 'retry'); await settle(page, 'insideman'); await step(page, 5); expect((await state(page)).shift).toBe(1); clean(errors);
});
test('the busiest kitchen stays inside the budget', async ({ page }) => {
  const errors = await start(page, () => window.__game!.grant('inspector')); await call(page, 'shift', 2); await call(page, 'auto', true, true); let worst = { calls: 0, triangles: 0 };
  for (let i = 0; i < 130; i++) { const r = await page.evaluate(() => { const g = window.__game!; if (g.where() !== 'insideman' || g.busy()) return null; let c = 0, t = 0; for (let k = 0; k < 6; k++) { g.step(9); const s = g.stats(); c = Math.max(c, s.calls); t = Math.max(t, s.triangles); } return { c, t }; }); if (!r) break; worst = { calls: Math.max(worst.calls, r.c), triangles: Math.max(worst.triangles, r.t) }; }
  console.log('worst view', worst); expect(worst.calls).toBeLessThanOrEqual(150); expect(worst.triangles).toBeLessThanOrEqual(350_000); clean(errors);
});
test('tickets, radio, remarks, hints and clock never sit on each other @short', async ({ page }) => {
  const errors = await start(page); await page.addStyleTag({ content: ':root{--l:59px !important;--r:59px !important;--b:21px !important}' }); await call(page, 'clean'); await call(page, 'shift', 2); await step(page, 1300); await call(page, 'longest'); await page.evaluate(() => { const ui = window.__game!.ui; ui.prompt('Green ticket: tap the vegetables'); void ui.say('lookout', 'One two three four five six seven eight nine ten eleven twelve.'); }); await step(page, 40); await page.waitForTimeout(450);
  await expect(page.locator('.im-ticket').nth(2)).toBeVisible(); const boxes: Array<[string, { x: number; y: number; width: number; height: number }]> = []; for (const q of ['.im-ticket', '.im-panel', '.im-say span', '#radio .words', '#radio .face', '.prompt']) for (const e of await page.locator(q).all()) boxes.push([q, (await e.boundingBox())!]);
  for (const [a, A] of boxes) for (const [b, B] of boxes) { if (a >= b || (a.startsWith('#radio') && b.startsWith('#radio'))) continue; expect(Math.min(A.x + A.width, B.x + B.width) - Math.max(A.x, B.x) > 2 && Math.min(A.y + A.height, B.y + B.height) - Math.max(A.y, B.y) > 2, `${a} over ${b}`).toBe(false); }
  const say = boxes.find(([q]) => q === '.im-say span')![1], view = page.viewportSize()!; expect(say.y).toBeGreaterThan(view.height - 66); expect(say.y + say.height).toBeLessThanOrEqual(view.height); clean(errors);
});
