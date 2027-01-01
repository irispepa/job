import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { cityMap } from '../../src/games/driver/maps';
it('plots', () => {
  for (const id of [0, 1] as const) { const m = cityMap(id); let svg = '', x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [i, p] of [m.main, ...m.cuts.map((c) => c.path)].entries()) for (const k of [-1, 0, 1]) { let d = ''; for (let s = 0; s <= p.length; s += 2) { const f = p.at(s), q = p.spot(s, f.w * k); d += `${s ? 'L' : 'M'}${q.x.toFixed(1)} ${q.z.toFixed(1)}`; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); } svg += `<path d="${d}" fill="none" stroke="${i ? 'red' : k ? '#888' : 'blue'}" stroke-width="1.5"/>`; }
    for (const z of m.main.zones) { const q = m.main.spot((z.from + z.to) / 2, 0); svg += `<text x="${q.x}" y="${q.z}" font-size="12">${z.tag} ${z.from}</text>`; }
    writeFileSync(`${process.env.OUT}/map${id}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0 - 20} ${z0 - 20} ${x1 - x0 + 40} ${z1 - z0 + 40}" width="1100" height="900" style="background:#fff">${svg}</svg>`); console.log(id, m.main.length, m.finish, m.cuts.map((c) => [c.a, c.b, c.path.length, c.b - c.a - (c.path.length - 60)]));
  }
});
