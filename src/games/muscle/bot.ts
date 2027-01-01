import { clamp, damp, wrapAngle } from '../../core/math';
import type { Rng } from '../../core/rng';
import { COVER, ROOMS, TURRET } from './layout';
import { clear } from './nav';
import { DT, SPEC, fwd, yawTo, type Cmd, type Robot, type Sim } from './sim';

/** How good the thumbs are. */
export interface Skill { /** Seconds to notice something. */ react: number; /** Wobble in the aim, radians. */ wobble: number; /** Fastest look, radians a second. */ turn: number; /** Chance of stepping out of an attack. */ dodge: number; /** Chance of remembering the pan. */ pan: number }
export const CLUMSY: Skill = { react: 0.42, wobble: 0.085, turn: 2.5, dodge: 0.5, pan: 0.6 };
export const TIDY: Skill = { react: 0.22, wobble: 0.03, turn: 4, dodge: 0.9, pan: 0.95 };

/** Plays through the same `Cmd` a thumb makes: sees late, aims badly, forgets things. */
export class Bot {
  private side = 1; private sideT = 0; private nx = 0; private ny = 0; private think = 0; private goal = { x: 0, z: 0 }; private seen = new Map<number, { at: number; dodge: boolean }>(); private t = 0; private past: Array<{ id: number; x: number; z: number }> = []; private wantPan = false; private strafe = 0; private hide = 0; private stuck = 0; private lx = 0; private lz = 0; private vy = 0;
  constructor(private readonly rng: Rng, readonly skill: Skill = CLUMSY) {}

  step(s: Sim): Cmd {
    const c: Cmd = { mx: 0, my: 0, lx: 0, ly: 0, swap: false, busy: true }, p = s.p, k = this.skill, r = this.rng; this.t += DT; this.sideT -= DT; this.think -= DT;
    if (this.sideT <= 0) { this.sideT = r.range(0.7, 1.9); this.side = r.chance(0.8) ? -this.side : 0; }
    this.nx = damp(this.nx, 0, 1.5, DT) + r.range(-1, 1) * k.wobble * 0.42; this.ny = damp(this.ny, 0, 1.5, DT) + r.range(-1, 1) * k.wobble * 0.25;
    const foes = s.robots.filter((q) => q.state !== 'flat' && q.state !== 'arrive'); let foe: Robot | null = null, bd = 1e9;
    for (const q of foes) { const d = Math.hypot(q.x - p.x, q.z - p.z) * (clear(p.x, p.z, q.x, q.z, s.solids, 1.3) ? 1 : 2.2); if (d < bd) { bd = d; foe = q; } }
    const d = foe ? Math.hypot(foe.x - p.x, foe.z - p.z) : 99, see = foe ? clear(p.x, p.z, foe.x, foe.z, s.solids, 1.3) : false, turret = s.room === 2 && !s.hall && s.active && s.turret.hp > 0 && !s.help;
    let wx = 0, wz = 0, look: [number, number] | null = null, tall = 1;
    const go = (x: number, z: number): void => { if (this.think <= 0) { const q = s.path(x, z); this.goal = q; } wx = this.goal.x; wz = this.goal.z; };
    const hungry = p.hp < 48 ? ROOMS[s.room].dinners.map(([x, z], i) => ({ x, z, i, d: Math.hypot(x - p.x, z - p.z) })).filter((q) => !s.eaten.has(s.room * 10 + q.i)).sort((a, b) => a.d - b.d)[0] : undefined;
    if (s.ride > 0) { go(0, p.z); wx = -p.x; wz = 0; } else if (s.hall) { wx = -p.x * 0.8; wz = -1; look = [0, p.z - 6]; }
    else if (foe && foe.state === 'beaten') { look = [foe.x, foe.z]; go(foe.x, foe.z); }
    else if (foe && (see || d < 9) && !(turret && d > 8)) {
      look = [foe.x, foe.z]; tall = foe.h; const pan = p.weapon === 'pan', best = foe.type === 'boss' ? 7.5 : pan ? 1.9 : 6.5, dx = (foe.x - p.x) / d, dz = (foe.z - p.z) / d;
      if (!see) go(foe.x, foe.z); else { const f = clamp((d - best) * 0.8, -1, 1); wx = dx * f - dz * this.side * 0.8; wz = dz * f + dx * this.side * 0.8; }
    } else if (turret) {
      look = [TURRET.x, TURRET.z]; const t = s.turret, danger = t.state === 'lock' || t.state === 'fire', see2 = clear(p.x, p.z, TURRET.x, TURRET.z + 1.3, s.solids, 1.45), far = Math.hypot(p.x, p.z - TURRET.z);
      if ((danger && see2 && this.saw(-7, k.react, r.chance(k.dodge))) || p.hp < 45) this.hide = p.hp < 45 ? 2.5 : 0.8; this.hide -= DT;
      if (this.hide > 0) { let b: readonly [number, number, number] = COVER[0], e = 1e9; for (const q of COVER) { const g = Math.hypot(q[0] - p.x, q[1] + 1.1 - p.z); if (g < e) { e = g; b = q; } } if (e > 0.35) go(b[0], b[1] + 1.1); } else if (!see2 || far > 13) go(TURRET.x + 2, TURRET.z + 4); else { wx = this.side; wz = far > 6 ? -0.25 : 0; }
      if (!danger) this.seen.delete(-7);
    } else { const g = s.goal(); go(g.x, g.z); look = [p.x + wx * 4, p.z + wz * 4]; }
    if (hungry && hungry.d < 14 && !(foe?.state === 'beaten')) go(hungry.x, hungry.z);
    if (this.think <= 0) this.think = 0.25;
    // dodge what has been noticed
    for (const q of foes) if (q.state === 'windup' || (q.type === 'boss' && q.state === 'attack')) { const key = q.id * 10 + (q.move === 'slam' ? 1 : 0); if (this.saw(key, k.react, r.chance(k.dodge))) { const ax = p.x - q.x, az = p.z - q.z, l = Math.hypot(ax, az) || 1, sd = this.strafe || (this.strafe = r.sign()); if (q.move === 'slam') { wx = (p.x - q.tx) * 2 + (-az / l) * sd; wz = (p.z - q.tz) * 2 + (ax / l) * sd; } else { wx = (-az / l) * sd + (ax / l) * 0.3; wz = (ax / l) * sd + (az / l) * 0.3; } } } else { this.seen.delete(q.id * 10); this.seen.delete(q.id * 10 + 1); }
    if (!foes.some((q) => q.state === 'windup' || q.state === 'attack')) this.strafe = 0;
    // unstick
    if (Math.hypot(p.x - this.lx, p.z - this.lz) < 0.004 && Math.hypot(wx, wz) > 0.3) this.stuck += DT; else this.stuck = Math.max(0, this.stuck - DT); this.lx = p.x; this.lz = p.z; if (this.stuck > 0.6) { const a = r.range(0, 6.3); wx = Math.cos(a); wz = Math.sin(a); if (this.stuck > 1) this.stuck = 0; }
    // weapons
    if (foe && this.t > 0.5) { const close = d < (foe.type === 'bouncer' ? 3.4 : 2.9) && foe.type !== 'boss', want = foe.state === 'beaten' ? p.weapon === 'pan' : close ? this.wantPan || (this.wantPan = r.chance(k.pan * 0.05)) : d > 4.6 ? ((this.wantPan = false), false) : p.weapon === 'pan'; if (want !== (p.weapon === 'pan') && s.swapT <= 0) c.swap = true; } else if (turret && p.weapon === 'pan') c.swap = true;
    // eyes: act on where things were a moment ago
    if (look) {
      if (foe) { this.past.push({ id: foe.id, x: foe.x, z: foe.z }); const lag = Math.round((k.react * 0.4) / DT); while (this.past.length > lag) this.past.shift(); const o = this.past[0]; if (o.id === foe.id && look[0] === foe.x) look = [o.x, o.z]; }
      const e = wrapAngle(yawTo(p.x, p.z, look[0], look[1]) + this.nx - p.yaw), q = Math.atan2(tall * 0.6 - 1.58, Math.max(1, Math.hypot(look[0] - p.x, look[1] - p.z))) + this.ny - p.pitch; c.lx = clamp(e * 7, -k.turn, k.turn) * DT; c.ly = Math.abs(q) > 0.12 ? clamp(q * 4, -1, 1) * DT : 0;
    }
    const m = Math.hypot(wx, wz); if (m > 0.05) { const [fx, fz] = fwd(p.yaw), q = 1 / Math.max(1, m); c.my = -(wx * fx + wz * fz) * q; c.mx = (wx * -fz + wz * fx) * q; }
    void SPEC; void this.vy; return c;
  }
  /** True once `react` seconds have passed since this threat appeared, if the coin toss said dodge. */
  private saw(key: number, react: number, dodge: boolean): boolean { let e = this.seen.get(key); if (!e) this.seen.set(key, (e = { at: this.t, dodge })); return e.dodge && this.t - e.at > react; }
}
