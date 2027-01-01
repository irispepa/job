// Draw the app icon from the real Muscle... or rather, from a doughnut with a dial for a hole. Run with the dev server up.
import { webkit } from 'playwright-core'; import { writeFileSync } from 'node:fs';
const b = await webkit.launch(), p = await b.newPage({ viewport: { width: 600, height: 400 } }); await p.goto('http://localhost:4316/job/'); await p.waitForFunction(() => window.__game && !window.__game.busy());
const url = await p.evaluate(async () => {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), T = Math.PI * 2; g.translate(S / 2, S / 2);
  for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? '#ee4230' : '#ffb520'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, S, (i / 24) * T, ((i + 1) / 24) * T); g.fill(); }
  const disc = (r, f, dx = 0, dy = 0) => { g.fillStyle = f; g.beginPath(); g.arc(dx, dy, r, 0, T); g.fill(); }; disc(405, '#24142f', 0, 26); disc(396, '#24142f'); disc(376, '#e0a458');
  g.fillStyle = '#ff5d9e'; g.beginPath(); for (let i = 0; i <= 120; i++) { const a = (i / 120) * T, r = 330 + 16 * Math.sin(a * 9) + 12 * Math.sin(a * 5 + 1); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, 278, 3.5, 4.5); g.stroke();
  const cs = ['#fff0d4', '#ffb520', '#159c93', '#7cc8f2', '#ee4230']; for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 215 + ((i * 53) % 90); g.save(); g.rotate(a); g.translate(r, 0); g.rotate(i); g.fillStyle = cs[i % 5]; g.beginPath(); g.roundRect(-24, -8, 48, 16, 8); g.fill(); g.restore(); }
  disc(176, '#24142f'); disc(158, '#fff0d4'); g.fillStyle = '#24142f'; for (let i = 0; i < 20; i++) { g.save(); g.rotate((i / 20) * T); g.fillRect(-5, -150, 10, i % 2 ? 22 : 40); g.restore(); } disc(84, '#24142f'); disc(68, '#ffb520'); g.rotate(0.5); g.fillStyle = '#24142f'; g.fillRect(-10, -66, 20, 70);
  const out = {}; for (const s of [180, 192, 512]) { const k = document.createElement('canvas'); k.width = k.height = s; const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, s, s); out[s] = k.toDataURL('image/png'); } return out;
});
for (const [s, u] of Object.entries(url)) writeFileSync(`public/icon-${s}.png`, Buffer.from(u.split(',')[1], 'base64')); await b.close();
