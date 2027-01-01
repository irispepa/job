import { it } from 'vitest';
import { appendFileSync, writeFileSync } from 'node:fs';
import { Rng } from '../../src/core/rng';
import { Game } from '../../src/games/lookout/sim';
import { Bot, playRun } from '../../src/games/lookout/bot';
const F = '/private/tmp/claude-501/lo.txt';
it('numbers', () => { writeFileSync(F, ''); for (const focus of [0.45, 0.6, 0.8]) for (const wifi of [false, true]) { const rs = Array.from({ length: 200 }, (_, i) => playRun(new Game(new Rng(i + 1), () => 1, wifi), new Bot(new Rng(i + 999), focus))); const avg = (f: (r: typeof rs[0]) => number) => (rs.reduce((a, r) => a + f(r), 0) / rs.length).toFixed(1); appendFileSync(F, [focus, wifi, 'win', avg((r) => r.won ? 100 : 0), 'min', avg((r) => r.seconds / 60), 'longest', avg((r) => r.longest), Math.max(...rs.map(r => r.longest)).toFixed(0), 'fights', avg((r) => r.fights), 'faints', avg((r) => r.faints), 'staff', avg((r) => r.staff), 'lvl', avg((r) => r.level), 'timeouts', rs.filter((r) => r.seconds >= 2400).length].join(' ') + '\n'); } }, 60000);
