import { expect, type Page } from '@playwright/test';

export const GAMES = ['muscle', 'safecracker', 'driver', 'lookout', 'insideman'] as const;
/** Open the game with real time stopped, so tests drive every frame. */
export async function open(page: Page, fresh = true): Promise<string[]> {
  const errors: string[] = []; page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(e.message));
  await notch(page); await page.goto(''); if (fresh) { await page.evaluate(() => localStorage.clear()); await page.reload(); }
  await page.waitForFunction(() => !!window.__game); await page.evaluate(() => window.__game!.manual(true)); await settle(page); return errors;
}
/** The notch, which a desktop browser does not have. iPhone 17 in landscape: 62 points each side, 21 below. */
export const notch = async (page: Page): Promise<void> => { await page.addInitScript(() => { const set = () => { const s = document.documentElement?.style; if (!s) return; s.setProperty('--l', '62px'); s.setProperty('--r', '62px'); s.setProperty('--b', '21px'); }; set(); document.addEventListener('DOMContentLoaded', set); }); };
export async function settle(page: Page, where?: string): Promise<void> { await page.waitForFunction((w) => !window.__game!.busy() && (!w || window.__game!.where() === w), where, { timeout: 90_000 }); }
export const step = (page: Page, n: number): Promise<void> => page.evaluate((k) => window.__game!.step(k), n);
export async function act(page: Page, name: string): Promise<void> { await page.locator(`[data-act="${name}"]`).first().click({ force: true }); }
export const clean = (errors: string[]): void => expect(errors).toEqual([]);
