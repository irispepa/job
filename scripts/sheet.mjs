// Tile pictures into one: node scripts/sheet.mjs out.png 2 a.png b.png ...
import { chromium } from 'playwright-core'; import { readFileSync } from 'node:fs';
const [out, cols, ...files] = process.argv.slice(2), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 200 } }), w = Math.floor(1600 / Number(cols));
await p.setContent(`<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(${cols},${w}px)">${files.map((f) => `<img width=${w} src="data:image/png;base64,${readFileSync(f).toString('base64')}">`).join('')}`); await p.waitForTimeout(250); await p.screenshot({ path: out, fullPage: true }); await b.close();
