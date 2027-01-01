import { expect, test, type Page } from '@playwright/test';
import { act, clean, open, settle, step } from './helpers';

const ROUTE = ['muscle', 'safecracker', 'driver', 'lookout', 'insideman'] as const, DIGITS = '12027', FAVORS = ['faceplate', 'garage', 'wifi', 'inspector', 'lasagna'];
type Hooks = Record<string, (...a: unknown[]) => unknown>;
const where = (page: Page): Promise<string> => page.evaluate(() => window.__game!.where());

/** The bot plays through the game's own controls until a result appears. Returns simulated seconds. */
async function play(page: Page, id: string): Promise<number> {
  let steps = 0; await page.evaluate(() => { (window.__game!.debug() as unknown as Hooks).auto(true, ...(window.__game!.where() === 'muscle' ? [true] : [])); });
  while ((await where(page)) === id && steps < 60 * 60 * 20) { steps += await page.evaluate(async () => { const g = window.__game!; let n = 0; for (let i = 0; i < 40 && !g.busy() && g.ui.helpOpen === null && !document.querySelector('[data-act="open"]'); i++) { g.step(15, i % 20 === 0); n += 15; } return n; }); if (await page.evaluate(() => window.__game!.ui.helpOpen !== null)) { await act(page, 'decline'); await page.evaluate(() => { (window.__game!.debug() as unknown as Hooks).auto(true, ...(window.__game!.where() === 'muscle' ? [true] : [])); }); steps += 5; await step(page, 5); } if (await page.locator('[data-act="open"]').count()) { await act(page, 'open'); await step(page, 5); await page.evaluate(() => { (window.__game!.debug() as unknown as Hooks).auto(true); }); } if (await page.evaluate(() => window.__game!.busy())) await settle(page); }
  expect(await where(page), `${id} never ended after ${Math.round(steps / 60)}s: ${await page.evaluate(() => (JSON.stringify((window.__game!.debug() as unknown as Hooks).state?.()) ?? "").slice(0, 700))}`).not.toBe(id); return steps / 60;
}

test('a scripted player goes from a fresh save through all five games, with a reload halfway', async ({ page }) => {
  test.setTimeout(900_000); const errors = await open(page); const log: string[] = [];
  for (let i = 0; i < ROUTE.length; i++) {
    const id = ROUTE[i]; await step(page, 30); await expect(page.locator('[data-act="next"]')).toContainText({ muscle: 'Muscle', safecracker: 'Safecracker', driver: 'Driver', lookout: 'Lookout', insideman: 'Inside Man' }[id]); await act(page, 'next'); await step(page, 20); await act(page, 'play'); await settle(page, id);
    let tries = 0; for (;;) { tries++; const s = await play(page, id); await settle(page, 'results'); const won = await page.locator('.result.won').count(); log.push(`${id} try ${tries}: ${won ? 'won' : 'lost'} in ${Math.round(s)}s`); if (won) break; expect(tries, log.join('; ')).toBeLessThan(6); await act(page, 'retry'); await settle(page, id); }
    await step(page, 120); await expect(page.locator('.result .digit')).toContainText(DIGITS[i]); await expect(page.locator('.result .favor')).toBeVisible(); await act(page, 'hideout'); await settle(page, 'hideout');
    if (i === 2) { await page.reload(); await page.waitForFunction(() => !!window.__game); await page.evaluate(() => window.__game!.manual(true)); await settle(page); }
    const d = await page.evaluate(() => window.__game!.save.data); expect(d.favors).toEqual(FAVORS.slice(0, i + 1)); expect(ROUTE.filter((r) => d.won[r])).toEqual(ROUTE.slice(0, i + 1));
  }
  console.log(log.join('\n')); await page.getByLabel('The Plan').click(); await expect(page.locator('.board .combo')).toHaveText(DIGITS); await expect(page.locator('.board .tagl.ready')).toHaveCount(5); await act(page, 'finale'); await settle(page, 'finale');
  await page.evaluate(() => { (window.__game!.debug() as unknown as Hooks).auto(true); }); let n = 0; for (; n < 1200 && !(await page.locator('[data-act="count"]').count()); n++) await step(page, 20); log.push(`finale: party reached in ${Math.round(n / 3)}s`); await page.waitForTimeout(500); await act(page, 'count'); await step(page, 200); await expect(page.locator('.fin-sum h1')).toBeVisible(); await page.screenshot({ path: 'shots/path-summary.png' }); await act(page, 'hideout'); await settle(page, 'hideout'); await step(page, 60); await expect(page.locator('[data-act="next"]')).toContainText('again'); expect(await page.evaluate(() => window.__game!.save.data.finaleDone)).toBe(true); console.log(log.at(-1)); clean(errors);
});
test('the Muscle again, this time with the lasagna', async ({ page }) => {
  test.setTimeout(600_000); const errors = await open(page); await page.evaluate(() => { const g = window.__game!; g.grant('lasagna'); g.seed(11); void g.go('muscle'); }); await settle(page, 'muscle');
  let tries = 0; for (;;) { tries++; await play(page, 'muscle'); await settle(page, 'results'); if (await page.locator('.result.won').count()) break; expect(tries).toBeLessThan(5); await act(page, 'retry'); await settle(page, 'muscle'); } console.log(`muscle with help: won on try ${tries}`); clean(errors);
});
test('each favor is granted by its game, survives a reload and goes round in one loop', async ({ page }) => {
  const errors = await open(page);
  for (let i = 0; i < 5; i++) { const to = ROUTE[(i + 1) % 5]; await page.evaluate((id) => window.__game!.win(id), ROUTE[i]); await page.reload(); await page.waitForFunction(() => !!window.__game); await page.evaluate(() => window.__game!.manual(true)); await settle(page); expect(await page.evaluate((f) => window.__game!.links.has(f as never), FAVORS[i])).toBe(true); await page.evaluate((id) => { const g = window.__game!; (window as unknown as { crewPick: unknown }).crewPick = (g.debug() as unknown as Hooks2).pick(id); }, to); await expect(page.locator('.crewcard .ready')).toContainText('Help ready'); }
  clean(errors);
});
type Hooks2 = Record<string, (...a: unknown[]) => unknown>;
