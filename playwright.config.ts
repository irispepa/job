import { defineConfig } from '@playwright/test';

/** Set E2E_PORT to run beside another checkout. */
const port = Number(process.env.E2E_PORT ?? 4317);
/** iPhone 17 in landscape. `short` is the height iOS reports when launched from the Home Screen in landscape (WebKit bug 336512). */
const phone = { viewport: { width: 874, height: 402 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 };

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 240_000,
  workers: 1,
  reporter: 'list',
  use: { baseURL: `http://localhost:${port}/job/`, trace: 'off' },
  projects: [
    { name: 'webkit', use: { browserName: 'webkit', ...phone } },
    { name: 'webkit-short', use: { browserName: 'webkit', ...phone, viewport: { width: 874, height: 340 } }, grep: /@short/ },
  ],
  webServer: { command: `npm run build:test && npx vite preview --mode test --outDir dist-test --port ${port} --strictPort`, url: `http://localhost:${port}/job/`, reuseExistingServer: true, timeout: 120_000 },
});
