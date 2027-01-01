import { expect, test, type Page } from '@playwright/test';
import { act, clean, open, settle, step } from './helpers';

type Piece = { id: number; kind: string; at: number; turn: number; loose: boolean; face: boolean; sx: number; sy: number };
type State = { phase: string; level: number; solved: boolean; left: number; moves: number; alarms: number; face: boolean; asking: boolean; pieces: Piece[] };
const call = <T>(page: Page, name: string, ...args: unknown[]): Promise<T> => page.evaluate(([n, a]) => (window.__game!.debug() as unknown as Record<string, (...x: unknown[]) => unknown>)[n as string](...(a as unknown[])) as never, [name, args] as const);
const state = (page: Page): Promise<State> => call(page, 'state');
const start = async (page: Page): Promise<void> => { await page.evaluate(() => void window.__game!.go('safecracker')); await settle(page, 'safecracker'); await step(page, 90); };
const where = (page: Page): Promise<string> => page.evaluate(() => window.__game!.where());
/** Let the robot thumb play through real touches until the game ends. Returns the slowest safe in seconds. */
async function playOut(page: Page): Promise<number> { await call(page, 'auto', true); let n = 0; for (; n < 420 && (await where(page)) === 'safecracker'; n++) { await step(page, 30); if (await page.evaluate(() => window.__game!.busy())) await settle(page); } return n / 2; }

test('plays all eight safes to a win without help, through the thumb @short', async ({ page }) => {
  const errors = await open(page); await start(page); await playOut(page); await settle(page, 'results'); await expect(page.locator('.result.won')).toBeVisible(); await expect(page.locator('.result')).toContainText('Alarms');
  expect(await page.evaluate(() => window.__game!.save.data.won.safecracker)).toBe(true); expect(await page.evaluate(() => window.__game!.links.has('garage'))).toBe(true); expect(await page.evaluate(() => window.__game!.save.data.notes['safecracker.solved'])).toBe(0); clean(errors);
});
test('the Muscle is offered at the first hard safe, and the long way works', async ({ page }) => {
  const errors = await open(page); await start(page); await call(page, 'level', 6); await step(page, 130); await expect(page.locator('.help[data-link="faceplate"]')).toBeVisible(); expect((await state(page)).face).toBe(false);
  await act(page, 'decline'); await expect(page.locator('.help')).toHaveCount(0); await step(page, 200); expect((await state(page)).asking).toBe(false); await playOut(page); await settle(page, 'results'); clean(errors);
});
test('help goes to the Muscle and comes back to the same safe with a face', async ({ page }) => {
  const errors = await open(page); await start(page); await call(page, 'level', 6); await step(page, 130); await act(page, 'help'); await settle(page, 'muscle'); expect(await page.evaluate(() => window.__game!.save.data.returnTo)).toBe('safecracker');
  await page.evaluate(() => window.__game!.win('muscle')); await start(page); const s = await state(page); expect(s.level).toBe(6); expect(s.face).toBe(true); expect(s.left).toBe(4); await step(page, 120); await expect(page.locator('.help')).toHaveCount(0); await playOut(page); await settle(page, 'results'); clean(errors);
});
test('progress survives a reload, and solved safes can be revisited after a win', async ({ page }) => {
  const errors = await open(page); await start(page); await call(page, 'solve', 0); await step(page, 420); expect((await state(page)).level).toBe(1); await page.reload(); await page.waitForFunction(() => !!window.__game); await page.evaluate(() => window.__game!.manual(true)); await settle(page); await start(page); expect((await state(page)).level).toBe(1);
  await page.evaluate(() => window.__game!.save.change((d) => { d.notes['safecracker.solved'] = 0; d.notes['safecracker.best'] = 8; })); await start(page); await step(page, 30); expect((await state(page)).level).toBe(0); await page.locator('.sc-safes').click(); await page.locator('.sc-pick').getByText('5', { exact: true }).click(); await step(page, 90); expect((await state(page)).level).toBe(4); clean(errors);
});
test('alarm is brief, undo never runs out, pieces are fat and on screen @short', async ({ page }) => {
  const errors = await open(page); await start(page); await call(page, 'level', 7); await step(page, 130); await step(page, 120); const s = await state(page), size = page.viewportSize()!;
  for (const p of s.pieces) { expect(p.sx).toBeGreaterThan(62 + 22); expect(p.sx).toBeLessThan(size.width - 62 - 22); expect(p.sy).toBeGreaterThan(22); expect(p.sy).toBeLessThan(size.height - 21 - 22); for (const q of s.pieces) if (q.id > p.id) expect(Math.hypot(p.sx - q.sx, p.sy - q.sy)).toBeGreaterThan(44); }
  const bolted = s.pieces.find((p) => !p.loose)!; await page.evaluate(([x, y]) => window.__game!.input.tap(x, y), [bolted.sx, bolted.sy]); await step(page, 30); expect((await state(page)).pieces[bolted.id].turn).not.toBe(bolted.turn); await page.getByLabel('Undo').click(); await step(page, 30); expect((await state(page)).pieces[bolted.id].turn).toBe(bolted.turn); await expect(page.getByLabel('Undo')).toBeDisabled();
  await call(page, 'lose'); await step(page, 14); expect((await state(page)).phase).toBe('alarm'); await expect(page.locator('.sc-say.alarm')).toBeVisible(); await step(page, 110); expect((await state(page)).phase).toBe('play'); await call(page, 'lose'); await step(page, 72); expect((await state(page)).phase).toBe('play'); clean(errors);
});
test('stays inside the drawing budget at its worst', async ({ page }) => {
  const errors = await open(page); await page.evaluate(() => window.__game!.grant('faceplate')); await start(page); await call(page, 'level', 7); await step(page, 200); const worst = { calls: 0, triangles: 0 }; const look = async () => { const s = await page.evaluate(() => window.__game!.stats()); worst.calls = Math.max(worst.calls, s.calls); worst.triangles = Math.max(worst.triangles, s.triangles); };
  await look(); await call(page, 'level', 6); await step(page, 200); await call(page, 'solve', 0); for (let i = 0; i < 50; i++) { await step(page, 6); await look(); } console.log('worst view', worst); expect(worst.calls).toBeLessThanOrEqual(150); expect(worst.triangles).toBeLessThanOrEqual(350_000); clean(errors);
});
