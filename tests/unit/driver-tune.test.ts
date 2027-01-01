import { it } from 'vitest';
import { Sim } from '../../src/games/driver/sim';
import { Thumb } from '../../src/games/driver/bot';
it('tunes', () => {
  for (const chase of [0, 1] as const) for (const help of [false, true]) for (const skill of [0.1, 0.35, 0.6, 1]) {
    let won = 0, T = 0, boxed = 0, hp = 0, near = 0, kn = 0, stands = 0, gap = 0, worst = 0, rec = 0, wall = 0, solid = 0, car = 0; const at: number[] = []; const N = 50;
    for (let i = 0; i < N; i++) { const s = new Sim(chase, help, i + 1), b = new Thumb(i + 1, skill); while (s.state === 'run' && s.time < 240) { s.step(1 / 60, b.think(s, 1 / 60)); for (const e of s.events) { if (e.type === 'recover') rec++; if (e.type === 'wall') wall++; if (e.type === 'solid') solid++; if (e.type === 'car') car++; } s.events.length = 0; } if (s.state === 'won') { won++; T += s.time; gap += s.gap; } else { if (s.why === 'boxed') boxed++; at.push(Math.round(s.prog / 100)); } hp += s.van.hp; near += s.near; kn += s.knocked; stands += s.stands; worst += s.worst; }
    console.log(chase, help ? 'help' : 'solo', skill, 'won', won, 'T', (T / Math.max(1, won)).toFixed(0), 'boxed', boxed, 'hp', (hp / N).toFixed(0), 'near', (near / N).toFixed(1), 'kn', (kn / N).toFixed(0), 'st', (stands / N).toFixed(1), 'gap', (gap / Math.max(1, won)).toFixed(0), 'worst', (worst / N).toFixed(0), 'rec', (rec / N).toFixed(1), 'wall', (wall / N).toFixed(1), 'sol', (solid / N).toFixed(1), 'car', (car / N).toFixed(1), at.sort((a, b) => a - b).join(' '));
  }
}, 90000);
