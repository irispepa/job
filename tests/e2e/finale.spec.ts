import { expect, test, type Page } from '@playwright/test';
import { GAMES, act, clean, open, settle, step } from './helpers';

interface State { mode: string; digit: number; reading: number; target: number; phase: string; error: number; hinted: boolean; nudging: boolean; stage: number; wheelDone: boolean; door: number; t: number; beat: number; bursts: number; taps: number; free: boolean; lookedUp: boolean; given: string[]; guests: number; helper: string | null; centre: { x: number; y: number; r: number } | null; finaleDone: boolean }
type Hooks = Record<string, (...a: unknown[]) => unknown>;
const call = (page: Page, name: string, ...args: unknown[]): Promise<unknown> => page.evaluate(([n, a]) => { const r = (window.__game!.debug() as unknown as Hooks)[n as string](...(a as unknown[])); return n === 'state' ? r : undefined; }, [name, args] as const);
const state = (page: Page): Promise<State> => call(page, 'state') as Promise<State>;
/** Step, mostly without drawing, until something is true. Returns how many frames it took. */
async function until(page: Page, what: string, max = 4000): Promise<number> {
  const n = await page.evaluate(async ([w, m]) => { const g = window.__game!, d = g.debug() as unknown as Hooks, f = new Function('s', `return ${w}`) as (s: unknown) => boolean; for (let i = 0; i < (m as number); i += 2) { if (f(d.state())) return i; g.step(2, i % 120 === 0); if (i % 200 === 0) await null; } return -1; }, [what, max] as const); expect(n, what).toBeGreaterThanOrEqual(0); return n;
}
async function start(page: Page, won = true): Promise<string[]> {
  const errors = await open(page); await page.evaluate(([ids, all]) => { const g = window.__game!; g.seed(7); if (all) g.save.change((d) => { for (const id of ids as Array<keyof typeof d.won>) { d.won[id] = true; d.plays[id] = 2; } d.losses.driver = 4; d.earned = 1250; d.worn.driver.hat = 'goose'; d.owned = ['hat.goose']; d.favors = ['wifi']; }); void g.go('finale'); }, [GAMES, won] as const); await settle(page, 'finale'); await step(page, 5); return errors;
}
/** Circle a thumb round the dial or the wheel with plain touches, the way a person would: watch, turn, slow down, hold. */
const circle = (page: Page, done: string, way: 1 | -1 | 0, max = 3000): Promise<boolean> => page.evaluate(async ([cond, w, m]) => {
  const g = window.__game!, d = g.debug() as unknown as Hooks, f = new Function('s', `return ${cond}`) as (s: State) => boolean; let a = 0.6, down = false;
  for (let i = 0; i < (m as number); i++) { const s = d.state() as State; if (f(s)) { if (down) g.input.up(3); return true; } const c = s.centre; if (!c) { g.step(1, false); continue; } const r = c.r * 1.25; if (!down) { g.input.down(3, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); down = true; } const e = s.mode === 'dial' ? -s.error : 30; let turn = Math.max(-1, Math.min(1, e / 7)) * 0.075; if (w && Math.abs(e) > 9) turn = (w as number) * 0.075; if (s.mode === 'dial' && s.phase !== 'turn') turn = 0; a += turn; g.input.move(3, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); g.step(1, i % 60 === 0); if (i % 200 === 0) await null; } return false;
}, [done, way, max] as const);

test('everybody gathers, everybody helps, the safe opens, and the party ends in a decorated hideout @short', async ({ page }) => {
  const errors = await start(page); expect((await state(page)).mode).toBe('gather'); await step(page, 150); await expect(page.locator('.fin-bubble').first()).toBeVisible();
  // tapping hurries the talk along
  const talk = await page.evaluate(() => { const g = window.__game!, d = g.debug() as unknown as Hooks; let n = 0; while ((d.state() as State).mode === 'gather' && n < 400) { g.input.tap(300, 200); g.step(8, n % 20 === 0); n++; } return n * 8; }); expect(talk).toBeLessThan(900);
  // the dial, with a thumb: both ways round
  for (let i = 0; i < 5; i++) { const s = await state(page); expect(s.digit).toBe(i); expect(s.helper).toBe(['muscle', 'safecracker', 'driver', 'lookout', 'insideman'][i]); expect(await circle(page, `s.digit > ${i} || (s.digit === ${i} && s.phase === 'locked')`, i === 2 ? 1 : i === 3 ? -1 : 0), `digit ${i}`).toBe(true); if (i < 4) await until(page, `s.digit === ${i + 1} && s.phase === 'turn'`, 200); }
  await until(page, "s.mode === 'wheel'", 400); expect(await circle(page, 's.wheelDone', 1), 'wheel').toBe(true); await until(page, "s.mode === 'door'", 20);
  // once there is light under the door, the ending is safe even if the phone dies
  await until(page, 's.door > 0.05', 900); expect(await page.evaluate(() => JSON.parse(localStorage.getItem('the-job.save')!).finaleDone)).toBe(true); await until(page, "s.mode === 'party'", 900); expect(await page.evaluate(() => window.__game!.audio.music.current)).toBe('party');
  await step(page, 120); const before = (await state(page)).bursts; await page.evaluate(() => { const g = window.__game!; for (let i = 0; i < 12; i++) { g.input.tap(80 + i * 60, 60 + (i % 3) * 30); g.step(2); } }); await step(page, 40); expect((await state(page)).bursts - before).toBeGreaterThanOrEqual(12);
  await until(page, 's.t > 14.2', 1200); await expect(page.locator('[data-act="count"]')).toBeVisible(); await page.waitForTimeout(500); await act(page, 'count'); await step(page, 200); expect((await state(page)).mode).toBe('summary'); await expect(page.locator('.fin-sum')).toContainText('$1,250'); await expect(page.locator('.fin-sum h1')).toHaveText('Goose Management');
  const box = (await page.locator('.fin-sum').boundingBox())!, view = page.viewportSize()!; expect(box.y).toBeGreaterThanOrEqual(0); expect(box.y + box.height).toBeLessThanOrEqual(view.height); const b = (await page.locator('[data-act="hideout"]').boundingBox())!; expect(b.height).toBeGreaterThanOrEqual(36);
  await act(page, 'hideout'); await settle(page, 'hideout'); await step(page, 10); expect(await page.evaluate(() => { let n = 0; (window.__game!.module() as unknown as { ctx: { scene: { traverse(f: (o: { name: string }) => void): void } } }).ctx.scene.traverse((o) => { if (o.name === 'banner') n++; }); return n; })).toBe(1);
  await expect(page.locator('[data-act="next"]')).toContainText('again'); await act(page, 'next'); await settle(page, 'finale'); await step(page, 30); expect((await state(page)).mode).toBe('gather'); clean(errors);
});

test('a player who touches nothing still gets there @short', async ({ page }) => {
  const errors = await start(page, false); await until(page, "s.mode === 'dial'", 4000); await until(page, 's.hinted', 400); await until(page, 's.nudging', 1200); await until(page, 's.digit === 1', 900); await until(page, "s.mode === 'wheel'", 6000); await until(page, "s.mode === 'party'", 5000); clean(errors);
});

test('nobody talks over the dial, the numbers or the pause button @short', async ({ page }) => {
  const errors = await start(page); const view = page.viewportSize()!;
  for (let i = 0; i < 5; i++) { await call(page, 'digit', i); for (let k = 0; k < 9; k++) { await step(page, 70); const s = await state(page), c = s.centre!; expect(c.r).toBeGreaterThan(70); for (const r of await page.locator('.fin-bubble').evaluateAll((l) => l.map((e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; }))) { const nx = Math.max(r[0], Math.min(c.x, r[2])), ny = Math.max(r[1], Math.min(c.y, r[3])); expect(Math.hypot(nx - c.x, ny - c.y), `digit ${i}`).toBeGreaterThan(c.r * 0.97); expect(r[0]).toBeGreaterThanOrEqual(8); expect(r[2] > view.width - 64 && r[1] < 60, 'over pause').toBe(false); expect(r[3]).toBeLessThanOrEqual(view.height); } } } clean(errors);
});

test('the whole show fits the budget, and everybody gets their present', async ({ page }) => {
  const errors = await start(page); await page.evaluate(() => { const g = window.__game!; g.save.data.worn.muscle = { outfit: 'opera', hat: 'cone' }; g.save.data.worn.safecracker = { outfit: 'hivis', hat: 'propeller' }; g.save.data.worn.lookout.hat = 'colander'; g.save.data.worn.insideman.hat = 'crown'; void g.go('finale'); }); await settle(page, 'finale'); await call(page, 'auto', true); const worst = { calls: 0, triangles: 0 }; let free = 0;
  for (let i = 0; i < 400 && free < 12; i++) { const r = await page.evaluate(() => { const g = window.__game!; let c = 0, t = 0; for (let k = 0; k < 6; k++) { g.step(10); const s = g.stats(); c = Math.max(c, s.calls); t = Math.max(t, s.triangles); } return { c, t, s: (g.debug() as unknown as Hooks).state() as State }; }); worst.calls = Math.max(worst.calls, r.c); worst.triangles = Math.max(worst.triangles, r.t); if (r.s.free) { if (!free) { expect(r.s.t).toBeGreaterThan(40); expect(r.s.given.length).toBe(5); expect(r.s.guests).toBe(5); expect(r.s.lookedUp).toBe(true); } free++; } }
  expect(free).toBe(12); console.log('worst view', worst); expect(worst.calls).toBeLessThanOrEqual(150); expect(worst.triangles).toBeLessThanOrEqual(350_000); clean(errors);
});

test('flashes stay gentle, whatever the player does', async ({ page }) => {
  const errors = await start(page); await call(page, 'party'); const peaks = await page.evaluate(() => { const g = window.__game!, out: number[] = []; let was = 0, up = false; for (let i = 0; i < 600; i++) { if (i % 4 === 0) g.input.tap(60 + ((i * 37) % 700), 40 + ((i * 13) % 250)); g.step(1, false); const f = g.stage.flash; if (f > was + 0.02) up = true; else if (up && f < was) { if (was > 0.1) out.push(i); up = false; } was = f; } return out; }); for (let i = 3; i < peaks.length; i++) expect(peaks[i] - peaks[i - 3]).toBeGreaterThanOrEqual(60); expect(peaks.length).toBeLessThan(6); clean(errors);
});
