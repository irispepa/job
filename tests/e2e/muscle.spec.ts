import { expect, test, type Page } from '@playwright/test';
import { clean, open, settle, step } from './helpers';

interface State { room: number; hp: number; left: number; over: string | null; hall: boolean; active: boolean; weapon: string; turret: string; help: boolean; x: number; z: number; yaw: number; outside: boolean; vault: boolean; vaultSeen: number; offered: boolean; boss: { state: string } | null; stats: { flat: number } }
type Hooks = Record<string, (...a: unknown[]) => unknown>;
const call = (page: Page, name: string, ...args: unknown[]): Promise<unknown> => page.evaluate(([n, a]) => (window.__game!.debug() as unknown as Hooks)[n as string](...(a as unknown[])), [name, args] as const);
const state = (page: Page): Promise<State> => call(page, 'state') as Promise<State>;
/** Step without drawing until something is true. */
async function until(page: Page, what: string, max = 30_000): Promise<void> {
  const ok = await page.evaluate(async ([w, m]) => { const g = window.__game!, d = g.debug() as unknown as Hooks, f = new Function('s', `return ${w}`) as (s: unknown) => boolean; for (let i = 0; i < (m as number); i += 10) { if (g.where() !== 'muscle' || f(d.state())) return true; g.step(10, i % 300 === 0); await null; } return false; }, [what, max] as const); expect(ok, what).toBe(true);
}
const start = async (page: Page): Promise<string[]> => { const errors = await open(page); await page.evaluate(() => { window.__game!.seed(7); void window.__game!.go('muscle'); }); await settle(page, 'muscle'); await step(page, 5); return errors; };
const finger = (page: Page, id: number, from: [number, number], to: [number, number], steps: number, lift = true): Promise<void> => page.evaluate(([i, a, b, n, up]) => { const g = window.__game!; g.input.down(i, a[0], a[1]); for (let k = 1; k <= n; k++) { g.input.move(i, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n); g.step(1); } if (up) g.input.up(i); }, [id, from, to, steps, lift] as const);

test('thumbs walk, look and swap at once @short', async ({ page }) => {
  const errors = await start(page), a = await state(page); await expect(page.locator('.prompt')).toContainText('Left thumb');
  await finger(page, 1, [120, 260], [120, 190], 10, false); await step(page, 40); const b = await state(page); expect(b.z).toBeLessThan(a.z - 1);
  await finger(page, 2, [600, 200], [480, 200], 20); const c = await state(page); expect(c.yaw).toBeGreaterThan(b.yaw + 0.25); expect(c.z).toBeLessThan(b.z);
  const swap = page.getByLabel('Swap utensil'), box = (await swap.boundingBox())!, view = page.viewportSize()!; expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44); expect(box.x + box.width).toBeLessThanOrEqual(view.width); expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  await swap.dispatchEvent('pointerdown'); await step(page, 2); expect((await state(page)).weapon).toBe('pan'); clean(errors);
});
test('a bot plays the whole tower without help and gets paid', async ({ page }) => {
  const errors = await start(page); await call(page, 'auto', true, true); await until(page, 's.hall && s.offered'); expect((await state(page)).help).toBe(false); await until(page, "s.room === 3 && s.active"); await until(page, "s.over || s.outside");
  for (let i = 0; i < 60 && (await page.evaluate(() => window.__game!.where())) === 'muscle'; i++) await step(page, 20); await settle(page, 'results'); const d = await page.evaluate(() => window.__game!.save.data); expect(d.plays.muscle).toBe(1); expect(d.cash).toBeGreaterThanOrEqual(30); clean(errors);
});
test('the boss can be flattened, and winning grants the faceplate', async ({ page }) => {
  const errors = await start(page); await call(page, 'win'); for (let i = 0; i < 60 && (await page.evaluate(() => window.__game!.where())) === 'muscle'; i++) await step(page, 20); await settle(page, 'results');
  const d = await page.evaluate(() => window.__game!.save.data); expect(d.won.muscle).toBe(true); expect(d.favors).toContain('faceplate'); expect(d.cash).toBeGreaterThanOrEqual(150); expect(d.notes['muscle.checkpoint']).toBe(0); clean(errors);
});
test('losing ends on the doorstep with a survey @short', async ({ page }) => {
  const errors = await start(page); await step(page, 30); await call(page, 'lose'); await step(page, 170); const star = page.getByLabel('2 stars'); await expect(star).toBeVisible(); await page.waitForTimeout(500); const box = (await star.boundingBox())!; expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44); expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await star.dispatchEvent('pointerdown'); await step(page, 20); await expect(page.locator('.mu-say')).toContainText('Two stars'); for (let i = 0; i < 30 && (await page.evaluate(() => window.__game!.where())) === 'muscle'; i++) await step(page, 20); await settle(page, 'results'); expect(await page.evaluate(() => window.__game!.save.data.losses.muscle)).toBe(1); clean(errors);
});
test('the turret: an offer of help, the long way, and a retry from the same door', async ({ page }) => {
  const errors = await start(page); await call(page, 'hall'); await step(page, 120); await expect(page.locator('.help')).toContainText('The Inside Man can help'); expect((await state(page)).vault).toBe(false); await step(page, 200); expect((await state(page)).hp).toBe(100);
  await page.locator('[data-act="decline"]').click(); await step(page, 120); expect((await state(page)).vault).toBe(true); expect((await state(page)).vaultSeen).toBeGreaterThan(0.8); await call(page, 'fight', 2); await call(page, 'aim', 6, -57.9, 0); await until(page, "s.turret === 'lock'", 6000);
  await page.evaluate(() => void window.__game!.go('muscle')); await settle(page, 'muscle'); await step(page, 5); const s = await state(page); expect(s.room).toBe(2); expect(s.hall).toBe(true); clean(errors);
});
test('with help the operator is asleep and the lift is open', async ({ page }) => {
  const errors = await open(page); await page.evaluate(() => { window.__game!.grant('lasagna'); window.__game!.seed(7); void window.__game!.go('muscle'); }); await settle(page, 'muscle'); await step(page, 5); await call(page, 'hall'); await until(page, 's.vault', 2000); await expect(page.locator('.help')).toHaveCount(0); await call(page, 'fight', 2); await step(page, 60);
  const s = await state(page); expect(s.turret).toBe('asleep'); expect(s.left).toBe(0); await call(page, 'auto', true, true); await until(page, 's.room === 3', 6000); expect((await state(page)).hp).toBe(100); clean(errors);
});
test('furniture on screen matches furniture in the rules, and every room stays in budget', async ({ page }) => {
  const errors = await start(page); expect(await call(page, 'strays')).toEqual([]); await call(page, 'auto', true, true); await call(page, 'god'); let worst = { calls: 0, triangles: 0 };
  for (let i = 0; i < 420; i++) { const r = await page.evaluate(() => { const g = window.__game!; if (g.where() !== 'muscle' || g.busy()) return null; let c = 0, t = 0; for (let k = 0; k < 5; k++) { g.step(6); const s = g.stats(); c = Math.max(c, s.calls); t = Math.max(t, s.triangles); } return { c, t }; }); if (!r) break; worst = { calls: Math.max(worst.calls, r.c), triangles: Math.max(worst.triangles, r.t) }; }
  console.log('worst view', worst); expect(worst.calls).toBeLessThanOrEqual(150); expect(worst.triangles).toBeLessThanOrEqual(350_000); clean(errors);
});
