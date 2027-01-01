import { expect, test } from '@playwright/test';
import { clean, open, settle, step } from './helpers';

test('the fullest result card fits on screen @short', async ({ page }) => {
  const errors = await open(page); await page.evaluate(() => void window.__game!.go('driver')); await settle(page, 'driver');
  await page.evaluate(async () => { const g = window.__game!; g.save.change((d) => { d.returnTo = 'lookout'; }); g.finish({ won: true, cash: 290, headline: 'Entirely legal from here onwards', quip: 'The judges were biased, mostly against walls and one pond.', stats: [{ label: 'top speed', value: '88' }, { label: 'knocked over', value: '143' }, { label: 'near misses', value: '19' }, { label: 'laws broken', value: '61' }], stars: 3 }); });
  await settle(page, 'results'); await step(page, 130); const view = page.viewportSize()!, box = (await page.locator('.result').boundingBox())!; expect(box.y).toBeGreaterThanOrEqual(0); expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  for (const b of await page.locator('.result .btn').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(43);
  await page.waitForTimeout(400); await page.screenshot({ path: `shots/result-${view.height}.png` }); await page.locator('[data-act="back"]').click(); await settle(page, 'lookout'); clean(errors);
});
