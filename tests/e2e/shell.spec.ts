import { expect, test } from '@playwright/test';
import { GAMES, act, clean, open, settle, step } from './helpers';

test('hideout opens, every overlay works @short', async ({ page }) => {
  const errors = await open(page); await step(page, 60);
  await expect(page.locator('[data-act="next"]')).toContainText('Muscle');
  await page.getByLabel('The Plan').click(); await expect(page.locator('.board .job')).toHaveCount(5); await expect(page.locator('.board .tagl')).toHaveCount(5); await page.locator('.board').getByLabel('Close').click();
  await page.getByLabel('Outfits').click(); await step(page, 30); await expect(page.locator('.item')).toHaveCount(10); await page.locator('.wardrobe').getByLabel('Close').click();
  await page.getByLabel('Settings').click(); await page.getByText('Done').click(); for (let i = 0; i < 5; i++) await page.locator('.hide-title').click(); await expect(page.locator('.dev input')).toHaveCount(9); clean(errors);
});
test('every place loads without errors and frees its memory', async ({ page }) => {
  const errors = await open(page); const seen: Record<string, number>[] = [];
  for (let round = 0; round < 2; round++) for (const g of [...GAMES, 'finale', 'hideout'] as const) { await page.evaluate((id) => void window.__game!.go(id), g); await settle(page, g); await step(page, 30); if (g === 'hideout') seen.push(await page.evaluate(() => window.__game!.stats())); }
  expect(seen[1].geometries).toBeLessThanOrEqual(seen[0].geometries + 2); expect(seen[1].textures).toBeLessThanOrEqual(seen[0].textures + 2); clean(errors);
});
test('portrait shows the turn-your-phone screen and comes back', async ({ page }) => {
  const errors = await open(page); await page.setViewportSize({ width: 402, height: 874 }); await expect(page.locator('#rotate')).toBeVisible(); await expect(page.locator('#rotate')).toContainText('rotation lock'); await page.setViewportSize({ width: 874, height: 402 }); await expect(page.locator('#rotate')).toBeHidden(); clean(errors);
});
test('pause menu can retry and leave', async ({ page }) => {
  const errors = await open(page); await page.evaluate(() => void window.__game!.go('driver')); await settle(page, 'driver'); await page.getByLabel('Pause').click(); await act(page, 'restart'); await expect(page.locator('[data-act="restart"]')).toContainText('again'); await act(page, 'restart'); await settle(page, 'driver'); await page.getByLabel('Pause').click(); await page.locator('.sheet').getByText('Hideout').click(); await settle(page, 'hideout'); clean(errors);
});
