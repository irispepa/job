// Take pictures of the running dev server. Usage:
//   node scripts/shot.mjs <name> --go <place> [--steps 120] [--eval "js"] [--sheet 12x5] [--size 874x402] [--browser chromium] [--fresh] [--dpr 2]
// --sheet COUNTxGAP captures COUNT frames GAP steps apart onto one contact sheet (run after --eval).
import { chromium, webkit } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
const [name, ...rest] = process.argv.slice(2), o = {};
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) o[rest[i].slice(2)] = rest[i + 1]?.startsWith('--') || rest[i + 1] === undefined ? true : rest[++i];
const [width, height] = (o.size ?? '874x402').split('x').map(Number), dpr = Number(o.dpr ?? 1.5);
const b = await (o.browser === 'chromium' ? chromium : webkit).launch(), p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: true });
const logs = []; p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`${m.type()}: ${m.text().slice(0, 900)}`); }); p.on('pageerror', (e) => logs.push(`pageerror: ${e.message}\n${(e.stack ?? '').slice(0, 500)}`));
if (o.notch !== '0') await p.addInitScript(() => { const set = () => { const s = document.documentElement?.style; if (s) { s.setProperty('--l', '62px'); s.setProperty('--r', '62px'); s.setProperty('--b', '21px'); } }; set(); document.addEventListener('DOMContentLoaded', set); });
await p.goto(o.url ?? 'http://localhost:4316/job/'); await p.waitForFunction(() => window.__game, null, { timeout: 30000 });
await p.evaluate(() => window.__game.manual(true)); await p.waitForFunction(() => !window.__game.busy(), null, { timeout: 60000 });
await p.evaluate(() => window.__game.seed(7));
if (o.save) await p.evaluate((s) => { new Function('g', s)(window.__game); window.__game.save.write(); }, o.save);
if (o.go) { await p.evaluate((g) => window.__game.go(g), o.go); await p.waitForFunction(() => !window.__game.busy(), null, { timeout: 90000 }); }
await p.evaluate((n) => window.__game.step(n), Number(o.steps ?? 30));
if (o.eval) { const r = await p.evaluate((s) => new Function('g', `return (async()=>{${s}})()`)(window.__game), o.eval); if (r !== undefined) console.log('eval:', typeof r === 'string' ? r : JSON.stringify(r)); await p.waitForFunction(() => !window.__game.busy(), null, { timeout: 60000 }); }
mkdirSync('shots', { recursive: true });
if (o.sheet) {
  const [n, gap] = o.sheet.split('x').map(Number), shots = [];
  for (let i = 0; i < n; i++) { shots.push((await p.screenshot({ type: 'jpeg', quality: 80 })).toString('base64')); await p.evaluate((g) => window.__game.step(g), gap); }
  const cols = Number(o.cols ?? 4), w = Number(o.cell ?? 440), q = await b.newPage({ viewport: { width: cols * w, height: Math.ceil(n / cols) * Math.round(w * height / width) } });
  await q.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${w}px);background:#000">${shots.map((s, i) => `<div style="position:relative"><img width=${w} src="data:image/jpeg;base64,${s}"><b style="position:absolute;left:4px;top:2px;color:#ff0;font:14px monospace;background:#000">f${i * gap}</b></div>`).join('')}`);
  await q.waitForTimeout(200); await q.screenshot({ path: `shots/${name}.png`, fullPage: true });
} else { await p.waitForTimeout(450); await p.screenshot({ path: `shots/${name}.png` }); }
console.log(`shots/${name}.png`, JSON.stringify(await p.evaluate(() => window.__game.stats())), await p.evaluate(() => window.__game.errors.join(' | ')));
if (logs.length) { writeFileSync(`shots/${name}.log`, logs.join('\n')); console.log([...new Set(logs)].slice(0, 6).join('\n')); }
await b.close();
