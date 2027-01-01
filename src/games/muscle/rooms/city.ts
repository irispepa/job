import { Rng } from '../../../core/rng';
import { P } from '../../../kit/palette';
import { flatDoughnut, type Draw } from './set';

/** The city beyond the glass: gradient sky, three layers of towers, and adverts for doughnuts. */
export const skyline = (sky: [string, string, string], far: string, mid: string, near: string, lit: string, moon = false, seed = 5): Draw => (g, w, h) => {
  const r = new Rng(seed), k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, sky[0]); k.addColorStop(0.55, sky[1]); k.addColorStop(0.86, sky[2]); g.fillStyle = k; g.fillRect(0, 0, w, h);
  if (moon) { const x = w * 0.66, y = h * 0.24, q = h * 0.11, m = g.createRadialGradient(x, y, q * 0.6, x, y, q * 4); m.addColorStop(0, 'rgba(255,240,212,.5)'); m.addColorStop(1, 'rgba(255,240,212,0)'); g.fillStyle = m; g.fillRect(x - q * 4, y - q * 4, q * 8, q * 8); flatDoughnut(g, x, y, q, P.cream); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,240,212,${r.range(0.2, 0.9)})`; const s = r.range(0.5, 1.6); g.fillRect(r.range(0, w), r.range(0, h * 0.5), s, s); } }
  else for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(255,179,207,${r.range(0.1, 0.28)})`; g.beginPath(); g.ellipse(r.range(0, w), r.range(h * 0.1, h * 0.55), r.range(w * 0.05, w * 0.16), h * r.range(0.008, 0.024), 0, 0, 7); g.fill(); }
  for (const [c, lo, hi, n, glow] of [[far, 0.3, 0.52, 34, 0.25], [mid, 0.2, 0.44, 24, 0.5], [near, 0.1, 0.3, 17, 0.85]] as const) for (let i = 0; i < n; i++) {
    const bw = (w / n) * r.range(0.7, 1.25), x = (i / n) * w + r.range(-0.2, 0.2) * bw, bh = h * r.range(lo, hi), y = h - bh; g.fillStyle = c; g.fillRect(x, y, bw, bh); const roof = r.int(0, 4);
    if (roof === 0) { g.beginPath(); g.ellipse(x + bw / 2, y, bw * 0.4, bw * 0.3, 0, Math.PI, 0); g.fill(); } else if (roof === 1) g.fillRect(x + bw * 0.45, y - bh * 0.18, bw * 0.08, bh * 0.2); else if (roof === 2) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + bw / 2, y - bw * 0.4); g.lineTo(x + bw, y); g.fill(); }
    g.fillStyle = lit; const s = Math.max(2, w * 0.0026); for (let a = x + s * 1.2; a < x + bw - s * 1.6; a += s * 2.3) for (let b = y + s * 1.6; b < h; b += s * 2.9) if (r.chance(0.36)) { g.globalAlpha = glow * r.range(0.4, 1); g.fillRect(a, b, s, s * 1.5); } g.globalAlpha = 1;
  }
  flatDoughnut(g, w * 0.22, h * 0.56, h * 0.085); flatDoughnut(g, w * 0.83, h * 0.62, h * 0.06);
};
