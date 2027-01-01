import { clamp, damp, wrapAngle } from '../../core/math';
import { Rng } from '../../core/rng';
import { DOOR_SOLIDS, DOORS, EYE, PROPS, PROP_SOLIDS, ROOMS, SLEEPER, SLEEPER_SOLID, SOLIDS, TURRET, roomEnds, type Box, type DoorId, type RobotType, type RoomId, type Spawn } from './layout';
import { Field, clear, inside, slide } from './nav';

/** The raid's rules. No graphics, no DOM: a thumb or a bot sends a `Cmd`, `step` moves everything on by 1/60 s and leaves `events` for the view. */
export const DT = 1 / 60;
export type Weapon = 'ladle' | 'pan';
export interface Cmd { /** Stick, -1 to 1, y towards the player. */ mx: number; my: number; /** Radians of look this step. */ lx: number; ly: number; swap: boolean; /** Any finger down. */ busy: boolean }
export interface Tune { moveSpeed: number; enemyHealth: number; aimSlowdown: number }
export type RobotState = 'arrive' | 'idle' | 'chase' | 'windup' | 'attack' | 'recover' | 'flat' | 'intro' | 'walk' | 'dizzy' | 'beaten';
export type Move = 'hug' | 'stamp' | 'shove' | 'charge' | 'fan' | 'slam';
export type By = 'hug' | 'stamp' | 'shove' | 'turret' | 'charge' | 'slam';

export interface Robot {
  id: number; type: RobotType; x: number; z: number; yaw: number; vx: number; vz: number; r: number; h: number; hp: number; max: number; tray: number;
  state: RobotState; t: number; cd: number; side: number; sideT: number; seen: number; /** Locked direction of an attack. */ dir: number; move: Move; hitYet: boolean; stun: number; exit: number;
  /** Seconds spent unable to get round something low, and whether the next attack goes over it. */ jam: number; leap: boolean; px: number; pz: number; gauge: number;
  /** Boss only. */ phase: number; plan: Move[]; shots: number; tx: number; tz: number; y: number;
}
export interface Mash { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; live: boolean; id: number }
export interface Shot { kind: 'stamp' | 'glaze'; x: number; y: number; z: number; vx: number; vz: number; t: number; live: boolean; back: boolean; by: By; dmg: number; id: number }
export interface Turret { state: 'sweep' | 'lock' | 'fire' | 'cool' | 'broken' | 'asleep' | 'tipped'; yaw: number; t: number; hp: number; max: number; dir: number; shots: number; range: number }

export type Ev =
  | { t: 'fire'; weapon: Weapon } | { t: 'swap'; weapon: Weapon } | { t: 'swing'; hit: boolean }
  | { t: 'splat'; x: number; y: number; z: number; nx: number; ny: number; nz: number; on: number; /** Blocked by a tray. */ tray?: boolean }
  | { t: 'hit'; id: number; by: Weapon; dx: number; dz: number; dmg: number } | { t: 'trayHit'; id: number; left: number } | { t: 'trayBreak'; id: number }
  | { t: 'flatten'; id: number; type: RobotType; x: number; z: number; dx: number; dz: number; by: Weapon | 'return' | 'peace' }
  | { t: 'spawn'; id: number; type: RobotType; hatch: number } | { t: 'wake'; id: number } | { t: 'windup'; id: number; move: Move } | { t: 'strike'; id: number; move: Move }
  | { t: 'shot'; id: number; kind: Shot['kind'] } | { t: 'shotGone'; x: number; y: number; z: number; kind: Shot['kind'] } | { t: 'return'; n: number }
  | { t: 'hurt'; amount: number; dx: number; dz: number; by: By } | { t: 'break'; prop: number; dx: number; dz: number } | { t: 'pickup'; i: number }
  | { t: 'door'; door: DoorId; open: boolean } | { t: 'clear'; room: RoomId } | { t: 'room'; room: RoomId } | { t: 'hall' } | { t: 'ride'; lift: 1 | 2 } | { t: 'arrive'; room: RoomId } | { t: 'fight'; room: RoomId }
  | { t: 'turret'; state: Turret['state'] } | { t: 'turretHit'; weak: boolean } | { t: 'tip' }
  | { t: 'phase'; phase: number } | { t: 'slam'; x: number; z: number } | { t: 'crash'; x: number; z: number; pillar: boolean } | { t: 'beaten' } | { t: 'finisher' } | { t: 'lose'; by: By };

interface Spec { hp: number; r: number; h: number; speed: number; reach: number; wind: number; dmg: number; rest: number; tray: number }
export const SPEC: Record<RobotType, Spec> = {
  greeter: { hp: 3, r: 0.42, h: 1.55, speed: 2.9, reach: 2.7, wind: 0.75, dmg: 14, rest: 1.25, tray: 0 },
  usher: { hp: 4, r: 0.42, h: 1.75, speed: 2, reach: 11, wind: 0.8, dmg: 13, rest: 0.5, tray: 0 },
  bouncer: { hp: 8, r: 0.6, h: 2, speed: 1.55, reach: 3.3, wind: 0.95, dmg: 22, rest: 1.8, tray: 5 },
  boss: { hp: 88, r: 1.0, h: 3, speed: 1.7, reach: 99, wind: 1, dmg: 20, rest: 1.5, tray: 1 },
};
export const WEAPON = {
  ladle: { range: 17, time: 0.5, at: 0.13, dmg: 1, speed: 18, drop: 11 },
  pan: { range: 2.75, time: 0.68, at: 0.2, dmg: 4, arc: 0.85 },
} as const;
export const HP = 100;
const EYE_R = 0.42, MAX_WIND = 3, RIDE = 5.2;
export const SLAM_R = 2.5;
export const fwd = (yaw: number): [number, number] => [-Math.sin(yaw), -Math.cos(yaw)];
/** Yaw that looks from a to b, for the player. */
export const yawTo = (x: number, z: number, tx: number, tz: number): number => Math.atan2(-(tx - x), -(tz - z));

/** Anything the reticle can settle on. */
export interface Target { x: number; z: number; y: number; r: number; h: number; vx: number; vz: number; robot: Robot | null; kind: 'robot' | 'turret' | 'sleeper' | 'finish' }

export class Sim {
  readonly p = { x: 0, z: 9.6, yaw: 0, pitch: 0, vx: 0, vz: 0, hp: HP, weapon: 'ladle' as Weapon, hurtAgo: 99, safe: 0, step: 0 };
  robots: Robot[] = []; readonly mash: Mash[] = []; readonly shots: Shot[] = []; events: Ev[] = [];
  readonly turret: Turret; readonly broken = new Uint8Array(PROPS.length); private readonly propHp = Float32Array.from(PROPS, (p) => p.hp); readonly eaten = new Set<number>();
  readonly open: Record<DoorId, boolean> = { liftIn: false, liftOut: false, office: false, vault: false, lift2In: false, lift2Out: false };
  /** Room being fought in, and whether its fight has begun. */
  room: RoomId = 0; active = false; cleared = false; over: 'win' | 'lose' | null = null; private wave = 0; private waveT = 0; ride = 0; hall = false; endT = 0;
  act: { weapon: Weapon; t: number; fired: boolean } | null = null; cool = 0; swapT = 0; target: Target | null = null; /** 0 to 1, how squarely the reticle sits on it. */ lock = 0; private pitchIdle = 0;
  readonly stats = { flat: 0, broken: 0, time: 0, hurt: 0, returned: 0, fired: 0, landed: 0 };
  solids: Box[] = []; private readonly nav = new Field(); private readonly wide = new Field(); private navT = 0; private ids = 1; private readonly out = { x: 0, z: 0 }; boss: Robot | null = null; private bossPick = 0;

  /** `vaultWaits`: hold the security door until the view has finished the radio call. */
  constructor(readonly rng: Rng, readonly help = false, start: RoomId = 0, readonly vaultWaits = false) {
    this.turret = { state: help ? 'asleep' : 'sweep', yaw: 0, t: 0, hp: 25, max: 25, dir: 1, shots: 0, range: 40 }; this.room = start; const p = this.p;
    if (start === 1) { p.z = -12.5; this.ride = 1.6; } else if (start === 2) { p.z = -40.6; this.enterHall(); } else if (start === 3) { p.z = -68.5; this.ride = 1.6; }
    this.refresh();
  }

  // ---- helpers ----
  private emit(e: Ev): void { this.events.push(e); }
  /** Boxes that matter near the current room. Rebuilt when a door moves or something breaks. */
  refresh(): void {
    const e = roomEnds(ROOMS[this.room]), near = (b: Box) => b.z1 > e.far - 9 && b.z0 < e.near + 9;
    this.solids = [...SOLIDS.filter(near), ...(this.help && this.room === 2 ? [SLEEPER_SOLID] : []), ...PROP_SOLIDS.filter((b) => near(b) && !this.broken[b.prop!]), ...DOOR_SOLIDS.filter((b) => near(b) && !this.open[b.door!])];
    this.nav.map(this.room, this.solids, 0.44); this.wide.map(this.room, this.solids, 0.52); this.navT = 0;
  }
  private door(d: DoorId, open: boolean): void { if (this.open[d] === open) return; this.open[d] = open; this.refresh(); this.emit({ t: 'door', door: d, open }); }
  get alive(): Robot[] { return this.robots.filter((r) => r.state !== 'flat'); }
  /** Robots still to deal with in this room, including those not yet arrived. */
  get left(): number { const w = ROOMS[this.room].waves; let n = this.alive.length; for (let i = this.wave; i < w.length; i++) n += w[i].list.length; return this.help && this.room === 2 ? 0 : n; }
  get nextDoor(): DoorId { return this.room === 0 ? 'liftIn' : this.room === 1 ? (this.ride > 0 || this.p.z > -14 ? 'liftOut' : 'office') : this.room === 2 ? (this.hall ? 'vault' : 'lift2In') : 'lift2Out'; }
  /** Asked for between steps, so the door opens on the next one where the view will hear it. */
  openVault(): void { this.vaultAsked = true; }
  private vaultAsked = false;

  private spawn(s: Spawn): Robot {
    const S = SPEC[s.type], H = s.hatch === undefined ? null : ROOMS[this.room].hatches[s.hatch], [x, z] = s.at ?? [H!.x + H!.dir * 0.5, H!.z];
    const r: Robot = { id: this.ids++, type: s.type, x, z, yaw: H ? (H.dir * Math.PI) / 2 : s.yaw ?? 0, vx: 0, vz: 0, r: S.r, h: S.h, hp: S.hp, max: S.hp, tray: S.tray, state: H ? 'arrive' : s.type === 'boss' ? 'intro' : 'idle', t: 0, cd: this.rng.range(0.4, 1.4), side: this.rng.sign(), sideT: this.rng.range(0.8, 2), seen: 0, dir: 0, move: 'hug', hitYet: false, stun: 0, jam: 0, leap: false, px: x, pz: z, gauge: 0, exit: H ? H.x + H.dir * 1.85 : 0, phase: 1, plan: [], shots: 0, tx: 0, tz: 0, y: 0 };
    this.robots.push(r); if (r.type === 'boss') this.boss = r; this.emit({ t: 'spawn', id: r.id, type: r.type, hatch: s.hatch ?? -1 }); return r;
  }
  sees(x: number, z: number, tx: number, tz: number): boolean { return clear(x, z, tx, tz, this.solids, 1.4); }

  // ---- step ----
  step(c: Cmd, tune: Tune): void {
    this.events = []; if (this.over === 'lose') return; this.stats.time += DT;
    if (this.over === 'win') { this.endT += DT; this.movePlayer({ ...c, mx: 0, my: 0 }, tune); return; }
    this.aim(c, tune); this.movePlayer(c, tune); this.weapon(c, tune); this.progress();
    this.navT -= DT; if (this.navT <= 0) { this.navT = 0.2; this.nav.aim(this.p.x, this.p.z); this.wide.aim(this.p.x, this.p.z); }
    for (const r of this.robots) if (r.state !== 'flat') { if (r.type === 'boss') this.bossStep(r); else this.robotStep(r); }
    this.separate(); this.turretStep(); this.mashStep(tune); this.shotStep(tune);
    const p = this.p; p.hurtAgo += DT; p.safe = Math.max(0, p.safe - DT); const calm = this.hall || this.ride > 0; if ((calm || p.hurtAgo > 3.8) && p.hp < HP) p.hp = Math.min(HP, p.hp + (calm ? 34 : 7.5) * DT); // a sit-down does wonders
    ROOMS[this.room].dinners.forEach(([x, z], i) => { const key = this.room * 10 + i; if (!this.eaten.has(key) && p.hp < HP - 8 && Math.hypot(p.x - x, p.z - z) < 0.95) { this.eaten.add(key); p.hp = Math.min(HP, p.hp + 50); this.emit({ t: 'pickup', i: key }); } });
  }

  private aim(c: Cmd, tune: Tune): void {
    const p = this.p, t = this.findTarget(); this.target = t; let err = 9, perr = 0, near = 0;
    if (t) { const d = Math.hypot(t.x - p.x, t.z - p.z), size = Math.atan2(t.r, d); err = wrapAngle(yawTo(p.x, p.z, t.x, t.z) - p.yaw); perr = Math.atan2(t.y + t.h * 0.55 - EYE, d) - p.pitch; near = clamp(1.25 - Math.abs(err) / (size + 0.16)); this.lock = clamp(1.3 - Math.abs(err) / (size + 0.05)); } else this.lock = 0;
    const slow = 1 - tune.aimSlowdown * near; p.yaw += c.lx * slow; p.pitch += c.ly * slow;
    this.pitchIdle = Math.abs(c.ly) > 0.0008 ? 0 : this.pitchIdle + DT;
    if (t && near > 0 && c.busy) { // gentle magnetism: follow it sideways, and lean the reticle on
      const d2 = (t.x - p.x) ** 2 + (t.z - p.z) ** 2, rvx = t.vx - p.vx, rvz = t.vz - p.vz, w = -((t.z - p.z) * -rvx + (t.x - p.x) * rvz) / Math.max(d2, 1);
      p.yaw += clamp(w, -1.5, 1.5) * 0.5 * near * DT + clamp(err, -0.2, 0.2) * 2.4 * near * DT;
    }
    if (this.pitchIdle > 0.35) { const goal = t && near > 0 ? p.pitch + perr : Math.abs(c.my) > 0.3 ? 0 : p.pitch; p.pitch = damp(p.pitch, goal, t && near > 0 ? 5 : 1.1, DT); }
    p.pitch = clamp(p.pitch, -0.75, 0.75); p.yaw = wrapAngle(p.yaw);
  }

  private movePlayer(c: Cmd, tune: Tune): void {
    const p = this.p, m = Math.min(1, Math.hypot(c.mx, c.my)), [fx, fz] = fwd(p.yaw), rx = -fz, rz = fx, top = 4.3 * tune.moveSpeed * (c.my > 0.2 ? 0.86 : 1);
    const gx = (rx * c.mx + fx * -c.my) * top, gz = (rz * c.mx + fz * -c.my) * top; p.vx = damp(p.vx, m > 0 ? gx : 0, m > 0 ? 11 : 15, DT); p.vz = damp(p.vz, m > 0 ? gz : 0, m > 0 ? 11 : 15, DT);
    const ox = p.x, oz = p.z; p.x += p.vx * DT; p.z += p.vz * DT; slide(p, EYE_R, this.solids);
    for (const r of this.robots) if (r.state !== 'flat' && r.state !== 'arrive' && r.y < 0.4) { const dx = p.x - r.x, dz = p.z - r.z, d = Math.hypot(dx, dz), m2 = r.r + 0.34; if (d < m2 && d > 1e-4) { const k = Math.min(0.2, m2 - d) / d; p.x += dx * k; p.z += dz * k; slide(p, EYE_R, this.solids); } }
    p.step += Math.hypot(p.x - ox, p.z - oz);
  }

  private findTarget(): Target | null {
    const p = this.p, list: Target[] = []; let best: Target | null = null, score = Infinity; const reach = this.p.weapon === 'pan' ? 9 : 24;
    for (const r of this.robots) { if (r.state === 'flat') continue; list.push({ x: r.x, z: r.z, y: r.y, r: r.r, h: r.h, vx: r.vx, vz: r.vz, robot: r, kind: r.state === 'beaten' ? 'finish' : 'robot' }); }
    const t = this.turret; if (this.room === 2 && !this.hall) { if (t.state === 'asleep') { if (Math.hypot(p.x - SLEEPER.x, p.z - SLEEPER.z) < 3.4) list.push({ x: SLEEPER.x, z: SLEEPER.z, y: 0.3, r: 0.6, h: 1.2, vx: 0, vz: 0, robot: null, kind: 'sleeper' }); } else if (t.state !== 'broken' && t.state !== 'tipped') list.push({ x: TURRET.x, z: TURRET.z, y: 0.9, r: 1.1, h: 2.3, vx: 0, vz: 0, robot: null, kind: 'turret' }); }
    for (const q of list) {
      const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d > reach + q.r) continue; const off = Math.abs(wrapAngle(yawTo(p.x, p.z, q.x, q.z) - p.yaw)); if (off > 0.5 && !(d < 2.4 && off < 0.9)) continue;
      const s = off + d * 0.012; if (s >= score) continue; if (q.kind === 'robot' && !this.visible(q)) continue; if (q.kind === 'turret' && !clear(p.x, p.z, q.x, q.z + 1.4, this.solids, 1.45)) continue; best = q; score = s;
    }
    return best;
  }
  /** Player can see enough of it over the furniture to hit it. */
  private visible(q: Target): boolean { return clear(this.p.x, this.p.z, q.x, q.z, this.solids, Math.min(1.4, q.y + q.h * 0.78)); }

  private weapon(c: Cmd, tune: Tune): void {
    const p = this.p; this.cool = Math.max(0, this.cool - DT); this.swapT = Math.max(0, this.swapT - DT);
    if (c.swap && !(this.boss?.state === 'beaten')) { p.weapon = p.weapon === 'ladle' ? 'pan' : 'ladle'; this.swapT = 0.3; this.act = null; this.cool = 0; this.emit({ t: 'swap', weapon: p.weapon }); }
    const t = this.target;
    if (!this.act && this.cool <= 0 && this.swapT <= 0 && t) {
      const d = Math.hypot(t.x - p.x, t.z - p.z), W = WEAPON[p.weapon], off = Math.abs(wrapAngle(yawTo(p.x, p.z, t.x, t.z) - p.yaw)), size = Math.atan2(t.r, Math.max(0.5, d));
      if (t.kind === 'finish') { if (d < 3.7 && off < 0.5) { this.over = 'win'; this.endT = 0; this.emit({ t: 'finisher' }); this.stats.flat++; } }
      else if (t.kind === 'sleeper') { if (d < 2.6 && off < 0.5) { this.turret.state = 'tipped'; this.turret.t = 0; this.cool = 1; this.emit({ t: 'tip' }); } }
      else { const robotOk = !t.robot || t.robot.state !== 'arrive' || d < 6; if (robotOk && d - t.r < W.range && off < (p.weapon === 'pan' ? 0.55 : size + 0.035) && !(t.robot?.state === 'intro')) { this.act = { weapon: p.weapon, t: 0, fired: false }; this.emit({ t: 'fire', weapon: p.weapon }); } }
    }
    const a = this.act; if (!a) return; a.t += DT; const W = WEAPON[a.weapon];
    if (!a.fired && a.t >= W.at) { a.fired = true; if (a.weapon === 'ladle') this.lob(); else this.swing(tune); }
    if (a.fired && a.weapon === 'pan' && a.t < W.at + 0.14) this.returnShots();
    if (a.t >= W.time) this.act = null;
  }
  private lob(): void {
    const p = this.p, t = this.target, W = WEAPON.ladle, [fx, fz] = fwd(p.yaw), x = p.x + fx * 0.4 - fz * 0.22, z = p.z + fz * 0.4 + fx * 0.22, y = EYE - 0.22; this.stats.fired++;
    let tx: number, ty: number, tz: number, tt: number;
    if (t) { const d = Math.hypot(t.x - x, t.z - z); tt = Math.max(0.05, d / W.speed); tx = t.x + t.vx * tt; tz = t.z + t.vz * tt; ty = t.y + t.h * 0.62; } else { const d = 12; tt = d / W.speed; tx = p.x + fx * d; tz = p.z + fz * d; ty = EYE + Math.tan(p.pitch) * d; }
    this.mash.push({ x, y, z, vx: (tx - x) / tt, vz: (tz - z) / tt, vy: (ty - y) / tt + 0.5 * W.drop * tt, t: 0, live: true, id: this.ids++ });
  }
  private swing(tune: Tune): void {
    const p = this.p, W = WEAPON.pan, [fx, fz] = fwd(p.yaw); let hit = false; p.vx += fx * 2.4; p.vz += fz * 2.4;
    for (const r of this.robots) {
      if (r.state === 'flat' || r.state === 'intro' || r.state === 'beaten') continue; const dx = r.x - p.x, dz = r.z - p.z, d = Math.hypot(dx, dz);
      if (d - r.r > W.range || Math.abs(wrapAngle(yawTo(p.x, p.z, r.x, r.z) - p.yaw)) > W.arc + 0.3 / Math.max(d, 0.5)) continue; if (!clear(p.x, p.z, r.x, r.z, this.solids, 1.6)) continue;
      hit = true; this.damage(r, W.dmg, 'pan', dx / (d || 1), dz / (d || 1), tune);
    }
    if (this.room === 2 && !this.hall && this.turret.hp > 0 && this.turret.state !== 'asleep' && Math.hypot(TURRET.x - p.x, TURRET.z - p.z) < W.range + 1.5) { hit = true; this.hurtTurret(W.dmg, tune); }
    PROPS.forEach((q, i) => { if (this.broken[i] || q.kind === 'pillar') return; const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d - q.r < W.range * 0.85 && (dx * fx + dz * fz) / (d || 1) > 0.6) { hit = true; this.smash(i, 4, fx, fz); } });
    this.emit({ t: 'swing', hit });
  }
  private returnShots(): void {
    const p = this.p, [fx, fz] = fwd(p.yaw); let n = 0;
    for (const s of this.shots) { if (!s.live || s.back) continue; const dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz); if (d > 2.7 || (dx * fx + dz * fz) / (d || 1) < 0.4) continue; const sp = 15; s.back = true; s.t = 0; s.vx = fx * sp; s.vz = fz * sp; n++; }
    if (n) { this.stats.returned += n; this.emit({ t: 'return', n }); }
  }

  // ---- damage ----
  private damage(r: Robot, dmg: number, by: Weapon | 'return', dx: number, dz: number, tune: Tune): void {
    if (r.state === 'flat' || r.state === 'beaten') return; if (r.state === 'idle') this.wake(r);
    const facing = -(dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw)), W: Weapon = by === 'return' ? 'ladle' : by;
    if (r.type === 'bouncer' && r.tray > 0 && facing > 0.25 && r.state !== 'recover') { r.tray -= dmg / tune.enemyHealth; this.emit(r.tray <= 0 ? { t: 'trayBreak', id: r.id } : { t: 'trayHit', id: r.id, left: r.tray }); r.vx += dx * 1.4; r.vz += dz * 1.4; if (r.tray <= 0) { r.state = 'recover'; r.t = 0.5; } return; }
    let k = dmg; if (r.type === 'boss') { if (r.state === 'intro') return; k *= r.state === 'dizzy' ? 1.6 : r.state === 'recover' ? 1.25 : r.phase === 1 && facing > 0.2 ? 0.55 : 1; }
    r.hp -= k / tune.enemyHealth; this.emit({ t: 'hit', id: r.id, by: W, dx, dz, dmg: k });
    if (r.type === 'boss') { this.bossHurt(r); return; }
    if (r.hp <= 0.001) { this.flatten(r, dx, dz, by); return; }
    const push = by === 'pan' ? 6 : 2.6; r.vx += dx * push; r.vz += dz * push; r.stun = r.type === 'bouncer' ? 0.1 : 0.3; if (r.type !== 'bouncer' && (r.state === 'windup' || r.state === 'attack')) { r.state = 'recover'; r.t = SPEC[r.type].rest * 0.6; }
  }
  private flatten(r: Robot, dx: number, dz: number, by: Weapon | 'return' | 'peace'): void { r.state = 'flat'; r.t = 0; r.hp = 0; this.stats.flat++; this.emit({ t: 'flatten', id: r.id, type: r.type, x: r.x, z: r.z, dx, dz, by }); }
  private hurt(amount: number, x: number, z: number, by: By): void {
    const p = this.p; if (p.safe > 0 || this.over) return; const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1; p.hp -= amount; this.stats.hurt += amount; p.hurtAgo = 0; p.safe = by === 'turret' ? 0.12 : 0.4; const k = by === 'turret' ? 0.6 : by === 'stamp' ? 1.5 : 5.5; p.vx += (dx / d) * k; p.vz += (dz / d) * k;
    this.emit({ t: 'hurt', amount, dx: dx / d, dz: dz / d, by }); if (p.hp <= 0) { p.hp = 0; this.over = 'lose'; this.emit({ t: 'lose', by }); }
  }
  private smash(i: number, dmg: number, dx: number, dz: number): void { if (this.broken[i]) return; this.propHp[i] -= dmg; if (this.propHp[i] > 0) return; this.broken[i] = 1; this.stats.broken++; this.emit({ t: 'break', prop: i, dx, dz }); if (PROPS[i].solid) this.refresh(); }
  private hurtTurret(dmg: number, tune: Tune): void {
    const t = this.turret, weak = t.state === 'cool'; if (t.hp <= 0) return; t.hp -= (dmg * (weak ? 2 : 1)) / tune.enemyHealth; this.emit({ t: 'turretHit', weak });
    if (t.hp <= 0) { t.hp = 0; t.state = 'broken'; t.t = 0; this.emit({ t: 'turret', state: 'broken' }); }
  }

  // ---- robots ----
  private wake(r: Robot): void { if (r.state !== 'idle') return; r.state = 'chase'; r.t = 0; this.emit({ t: 'wake', id: r.id }); for (const o of this.robots) if (o.state === 'idle' && Math.hypot(o.x - r.x, o.z - r.z) < 6) { o.state = 'chase'; o.t = 0; } }
  private robotStep(r: Robot): void {
    const S = SPEC[r.type], p = this.p, dx = p.x - r.x, dz = p.z - r.z, d = Math.hypot(dx, dz) || 1, face = Math.atan2(dx, dz); r.t += DT; r.cd -= DT; r.stun = Math.max(0, r.stun - DT);
    let gx = 0, gz = 0, turn = 7;
    if (r.state === 'arrive') { const H = Math.sign(r.exit - r.x) || 1; r.x += H * 2.4 * DT; r.yaw = (H * Math.PI) / 2; r.vx = H * 2.4; r.vz = 0; if ((r.exit - r.x) * H < 0.05) { r.state = 'chase'; r.t = 0; } return; }
    if (r.state === 'idle') { r.yaw += wrapAngle(face - r.yaw) * 2 * DT; if ((d < 8.5 && this.sees(r.x, r.z, p.x, p.z)) || r.t > 9) this.wake(r); return; }
    if (r.state === 'chase' && r.stun <= 0) {
      const see = this.sees(r.x, r.z, p.x, p.z), stop = Math.min(d * 0.9, r.r + 0.55), straight = d < 9 && see && clear(r.x, r.z, p.x - (dx / d) * stop, p.z - (dz / d) * stop, this.solids, 0, r.r + 0.02); // room to reach you, not to stand where you stand
      r.seen = see ? r.seen + DT : 0;
      const toward = (k: number): void => { if (straight) { gx = (dx / d) * k; gz = (dz / d) * k; } else { const far = (r.type === 'bouncer' ? this.wide : this.nav).step(r.x, r.z, this.out), lost = far > 60000; gx = (lost ? dx / d : this.out.x) * k; gz = (lost ? dz / d : this.out.z) * k; } };
      if ((r.gauge += DT) >= 0.5) { r.jam = !straight && d < (see ? 4.2 : 2.6) && Math.hypot(r.x - r.px, r.z - r.pz) < 0.3 ? r.jam + r.gauge : 0; r.gauge = 0; r.px = r.x; r.pz = r.z; } // over half a second, so jittering on the spot counts as stuck
      if ((r.sideT -= DT) <= 0) { r.sideT = this.rng.range(1, 2.4); r.side = -r.side; }
      if (r.type === 'usher') {
        if (!see || d > 9) toward(1); else if (d < 4.6) { gx = -dx / d; gz = -dz / d; } else { gx = (-dz / d) * r.side * 0.75; gz = (dx / d) * r.side * 0.75; if (d > 7.5) { gx += (dx / d) * 0.4; gz += (dz / d) * 0.4; } }
        if (see && r.seen > 0.5 && r.cd <= 0 && this.mayAttack()) this.windup(r, 'stamp');
      } else {
        toward(1); if (d < 5 && straight && r.type === 'greeter') { gx += (-dz / d) * r.side * 0.35; gz += (dx / d) * r.side * 0.35; }
        if (((straight && d < S.reach) || r.jam > 0.7) && r.cd <= 0 && this.mayAttack()) { r.leap = !straight; r.jam = 0; this.windup(r, r.type === 'bouncer' ? 'shove' : 'hug'); } else if (straight && d < r.r + 1.25) { gx = gz = 0; }
      }
    } else if (r.state === 'windup') { // tracks you, then commits, so a late sidestep always works
      if (r.t < S.wind * 0.72) r.dir = face; turn = r.t < S.wind * 0.72 ? 9 : 0; if (r.t >= S.wind) { r.state = 'attack'; r.t = 0; r.hitYet = false; this.emit({ t: 'strike', id: r.id, move: r.move }); if (r.move === 'stamp') { this.shoot(r, r.dir, 8.2); r.state = 'recover'; r.t = 0; } }
    } else if (r.state === 'attack') {
      const big = r.type === 'bouncer', sp = big ? 7.6 : 6.6, len = r.leap ? 0.56 : big ? 0.5 : 0.36; if (r.leap) r.y = Math.max(0, Math.sin((Math.PI * r.t) / len)) * 0.85; r.vx = Math.sin(r.dir) * sp; r.vz = Math.cos(r.dir) * sp; r.yaw = r.dir; if (!r.hitYet && d < r.r + 0.84) { r.hitYet = true; this.hurt(S.dmg, r.x, r.z, r.move as By); r.state = 'recover'; r.t = 0; r.vx *= -0.35; r.vz *= -0.35; } if (r.t > len) { r.state = 'recover'; r.t = 0; }
    } else if (r.state === 'recover') { turn = 2.4; if (r.leap) { r.leap = false; r.y = 0; } if (r.t > S.rest) { r.state = 'chase'; r.t = 0; r.cd = r.type === 'usher' ? this.rng.range(1.7, 2.8) : this.rng.range(0.5, 1.1); } }
    if (r.state !== 'attack') { const g = Math.hypot(gx, gz), k = g > 1 ? 1 / g : 1; r.vx = damp(r.vx, gx * k * S.speed, 7, DT); r.vz = damp(r.vz, gz * k * S.speed, 7, DT); const want = r.state === 'windup' ? r.dir : r.type !== 'usher' && g > 0.1 && d > 4 ? Math.atan2(gx, gz) : face; r.yaw += wrapAngle(want - r.yaw) * Math.min(1, turn * DT); }
    r.x += r.vx * DT; r.z += r.vz * DT; if (slide(r, r.r, r.leap && r.state === 'attack' ? this.solids.filter((b) => b.h > 1.35) : this.solids) && r.state === 'chase') r.sideT -= DT * 4;
  }
  private mayAttack(): boolean { let n = 0; for (const r of this.robots) if (r.state === 'windup' || r.state === 'attack') n++; return n < MAX_WIND; }
  private windup(r: Robot, move: Move): void { r.state = 'windup'; r.move = move; r.t = 0; r.dir = Math.atan2(this.p.x - r.x, this.p.z - r.z); this.emit({ t: 'windup', id: r.id, move }); }
  private shoot(r: Robot, dir: number, speed: number, by: By = 'stamp', dmg = SPEC.usher.dmg): void {
    const k = r.r + 0.25; this.addShot('stamp', r.x + Math.sin(dir) * k, 1.25, r.z + Math.cos(dir) * k, dir, speed, by, dmg); this.emit({ t: 'shot', id: r.id, kind: 'stamp' });
  }
  private addShot(kind: Shot['kind'], x: number, y: number, z: number, dir: number, speed: number, by: By, dmg: number): void { this.shots.push({ kind, x, y, z, vx: Math.sin(dir) * speed, vz: Math.cos(dir) * speed, t: 0, live: true, back: false, by, dmg, id: this.ids++ }); }
  private separate(): void {
    const L = this.robots, p = this.p; // nobody gets closer than arm's length, or all the player sees is teeth
    for (const r of L) { if (r.state === 'flat' || r.state === 'arrive' || r.y > 0.4) continue; const dx = r.x - p.x, dz = r.z - p.z, d = Math.hypot(dx, dz), m = r.r + (r.type !== 'boss' ? 0.72 : r.state === 'attack' ? 0.6 : 1.5); if (d < m && d > 1e-4) { r.x = p.x + (dx / d) * m; r.z = p.z + (dz / d) * m; slide(r, r.r, this.solids); } }
    for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.state === 'flat' || a.state === 'arrive' || a.y > 0.1) continue; for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (b.state === 'flat' || b.state === 'arrive') continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = a.r + b.r + 0.12; if (d >= m || d < 1e-5) continue; const q = (m - d) / 2 / d, wa = a.type === 'boss' ? 0 : b.type === 'boss' ? 2 : 1; a.x -= dx * q * wa; a.z -= dz * q * wa; b.x += dx * q * (2 - wa); b.z += dz * q * (2 - wa); } }
  }

  // ---- turret ----
  private turretStep(): void {
    const t = this.turret, p = this.p; if (this.room !== 2 || this.hall) return; t.t += DT; if (t.state === 'asleep' || t.state === 'tipped' || t.state === 'broken') return;
    const dx = p.x - TURRET.x, dz = p.z - TURRET.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), off = wrapAngle(want - t.yaw), see = clear(TURRET.x, TURRET.z + 1.4, p.x, p.z, this.solids, 1.45), turnTo = (rate: number) => { t.yaw = clamp(t.yaw + clamp(off, -rate * DT, rate * DT), -1.25, 1.25); };
    const go = (s: Turret['state']) => { t.state = s; t.t = 0; this.emit({ t: 'turret', state: s }); };
    if (d < 2.6 && Math.abs(want) > 1.25) { /* behind the barrel: it can only look worried */ }
    if (t.state === 'sweep') { t.yaw += t.dir * 0.62 * DT; if (Math.abs(t.yaw) > 0.95) { t.yaw = clamp(t.yaw, -0.95, 0.95); t.dir = -t.dir; } if (this.active && see && Math.abs(off) < 0.13) go('lock'); }
    else if (t.state === 'lock') { turnTo(0.95); if (t.t > 0.95) { t.shots = 0; go('fire'); } }
    else if (t.state === 'fire') { turnTo(0.5); while (t.shots < 10 && t.t > t.shots * 0.15) { t.shots++; const j = this.rng.range(-0.035, 0.035); this.addShot('glaze', TURRET.x + Math.sin(t.yaw) * 2.3, 1.3, TURRET.z + Math.cos(t.yaw) * 2.3, t.yaw + j, 13.5, 'turret', 8.4); this.emit({ t: 'shot', id: -1, kind: 'glaze' }); } if (t.t > 1.65) go('cool'); }
    else if (t.state === 'cool' && t.t > 1.8) { t.dir = off > 0 ? 1 : -1; go('sweep'); }
  }

  // ---- projectiles ----
  private wallHit(x: number, y: number, z: number, px: number, pz: number): { nx: number; ny: number; nz: number } | null {
    if (y < 0.03) return { nx: 0, ny: 1, nz: 0 }; if (y > ROOMS[this.room].h - 0.03) return { nx: 0, ny: -1, nz: 0 };
    for (const b of this.solids) { if (y > b.h || b.prop !== undefined || !inside(b, x, z)) continue; if (b.h < 3 && y > b.h - 0.22 && inside(b, px, pz) === false && Math.abs(y - b.h) < 0.05) return { nx: 0, ny: 1, nz: 0 }; const ox = px <= b.x0 ? -1 : px >= b.x1 ? 1 : 0, oz = pz <= b.z0 ? -1 : pz >= b.z1 ? 1 : 0; return oz && !ox ? { nx: 0, ny: 0, nz: oz } : ox ? { nx: ox, ny: 0, nz: 0 } : { nx: 0, ny: 1, nz: 0 }; }
    return null;
  }
  private hitProp(x: number, y: number, z: number, r: number): number { for (let i = 0; i < PROPS.length; i++) { const q = PROPS[i]; if (q.room !== this.room || this.broken[i] || y < q.y - r || y > q.y + q.h + r) continue; if ((x - q.x) ** 2 + (z - q.z) ** 2 < (q.r + r) ** 2) return i; } return -1; }
  private mashStep(tune: Tune): void {
    for (const m of this.mash) {
      if (!m.live) continue; m.t += DT; const px = m.x, pz = m.z; m.vy -= WEAPON.ladle.drop * DT; const sub = 2;
      for (let s = 0; s < sub && m.live; s++) {
        m.x += (m.vx * DT) / sub; m.y += (m.vy * DT) / sub; m.z += (m.vz * DT) / sub; const v = Math.hypot(m.vx, m.vz) || 1, dx = m.vx / v, dz = m.vz / v;
        for (const r of this.robots) { if (r.state === 'flat' || r.state === 'beaten' || m.y < r.y || m.y > r.y + r.h + 0.15 || (m.x - r.x) ** 2 + (m.z - r.z) ** 2 > (r.r + 0.2) ** 2) continue; m.live = false; this.stats.landed++; const was = r.tray; this.emit({ t: 'splat', x: m.x, y: m.y, z: m.z, nx: -dx, ny: 0, nz: -dz, on: r.id, tray: r.type === 'bouncer' && was > 0 }); this.damage(r, WEAPON.ladle.dmg, 'ladle', dx, dz, tune); break; }
        if (!m.live) break;
        if (this.room === 2 && this.turret.hp > 0 && this.turret.state !== 'asleep' && m.y > 0.3 && m.y < 3.8 && (m.x - TURRET.x) ** 2 + (m.z - TURRET.z) ** 2 < 1.55 ** 2) { m.live = false; this.stats.landed++; this.emit({ t: 'splat', x: m.x, y: m.y, z: m.z, nx: -dx, ny: 0, nz: -dz, on: -1 }); this.hurtTurret(WEAPON.ladle.dmg, tune); break; }
        const q = this.hitProp(m.x, m.y, m.z, 0.12); if (q >= 0) { m.live = false; this.emit({ t: 'splat', x: m.x, y: m.y, z: m.z, nx: -dx, ny: 0, nz: -dz, on: -2 }); this.smash(q, 1, dx, dz); break; }
        const w = this.wallHit(m.x, m.y, m.z, px, pz); if (w) { m.live = false; this.emit({ t: 'splat', x: m.x, y: m.y, z: m.z, ...w, on: 0 }); }
      }
      if (m.t > 3) m.live = false;
    }
    if (this.mash.length > 24) this.mash.splice(0, this.mash.length, ...this.mash.filter((m) => m.live));
  }
  private shotStep(tune: Tune): void {
    const p = this.p; let dead = 0;
    for (const s of this.shots) {
      if (!s.live) { dead++; continue; } s.t += DT; s.x += s.vx * DT; s.z += s.vz * DT; const v = Math.hypot(s.vx, s.vz) || 1, end = () => { s.live = false; this.emit({ t: 'shotGone', x: s.x, y: s.y, z: s.z, kind: s.kind }); };
      if (s.back) { const r = this.robots.find((q) => q.state !== 'flat' && q.state !== 'beaten' && (s.x - q.x) ** 2 + (s.z - q.z) ** 2 < (q.r + 0.4) ** 2); if (r) { end(); this.damage(r, 2, 'return', s.vx / v, s.vz / v, tune); continue; } if (this.room === 2 && Math.hypot(s.x - TURRET.x, s.z - TURRET.z) < 1.7 && this.turret.hp > 0) { end(); this.hurtTurret(2, tune); continue; } }
      else if ((s.x - p.x) ** 2 + (s.z - p.z) ** 2 < 0.5 ** 2) { end(); this.hurt(s.dmg, s.x - s.vx * 0.1, s.z - s.vz * 0.1, s.by); continue; }
      const q = this.hitProp(s.x, s.y, s.z, 0.1); if (q >= 0) { end(); this.smash(q, 1, s.vx / v, s.vz / v); continue; }
      if (s.t > 4 || this.solids.some((b) => b.h > s.y && inside(b, s.x, s.z))) end();
    }
    if (dead > 20) this.shots.splice(0, this.shots.length, ...this.shots.filter((s) => s.live));
  }

  // ---- the Head of Guest Relations ----
  private bossStep(r: Robot): void {
    const p = this.p, dx = p.x - r.x, dz = p.z - r.z, d = Math.hypot(dx, dz) || 1, face = Math.atan2(dx, dz); r.t += DT; let gx = 0, gz = 0, turn = 3.2;
    const go = (s: RobotState) => { r.state = s; r.t = 0; }, wind = (m: Move) => { r.move = m; go('windup'); r.hitYet = false; r.dir = face; if (m === 'slam') { r.tx = p.x + p.vx * 0.3; r.tz = p.z + p.vz * 0.3; } this.emit({ t: 'windup', id: r.id, move: m }); };
    if (r.state === 'intro') { if (r.t > 3.4) { go('walk'); this.emit({ t: 'phase', phase: 1 }); } }
    else if (r.state === 'walk') { gx = dx / d; gz = dz / d; if (d < 4.2) gx = gz = 0; if (r.t > (r.phase === 1 ? 1.1 : 0.6)) { const list: Move[][] = [['charge', 'fan', 'charge'], ['fan', 'slam', 'fan', 'charge'], ['slam', 'slam', 'charge', 'fan', 'slam', 'charge']]; const seq = list[r.phase - 1]; wind(seq[this.bossPick++ % seq.length]); } }
    else if (r.state === 'windup') {
      turn = 8; if (r.move === 'charge') { const T = r.phase === 3 ? 0.85 : 1.05; if (r.t < T * 0.7) r.dir = face; else turn = 0; if (r.t >= T) { go('attack'); this.emit({ t: 'strike', id: r.id, move: 'charge' }); } }
      else if (r.move === 'fan') { r.dir = face; if (r.t >= 0.75) { go('attack'); r.shots = 0; } } else if (r.t >= 0.45) { go('attack'); r.dir = Math.atan2(r.tx - r.x, r.tz - r.z); r.exit = Math.hypot(r.tx - r.x, r.tz - r.z); this.emit({ t: 'strike', id: r.id, move: 'slam' }); }
    } else if (r.state === 'attack') {
      if (r.move === 'charge') {
        const sp = 11.5; r.vx = Math.sin(r.dir) * sp; r.vz = Math.cos(r.dir) * sp; r.yaw = r.dir; r.x += r.vx * DT; r.z += r.vz * DT; const aside = Math.abs(dx * Math.cos(r.dir) - dz * Math.sin(r.dir)), ahead = dx * Math.sin(r.dir) + dz * Math.cos(r.dir); // the painted lane is the truth
        if (!r.hitYet && aside < 1.3 && ahead > -0.6 && ahead < 2.3) { r.hitYet = true; this.hurt(SPEC.boss.dmg, r.x, r.z, 'charge'); r.vx = r.vz = 0; go('recover'); return; }
        const ox = r.x, oz = r.z, pil = this.hitPillar(r.x + Math.sin(r.dir) * 0.5, r.z + Math.cos(r.dir) * 0.5, r.r); slide(r, r.r, this.solids); const wall = Math.hypot(r.x - ox, r.z - oz) > 0.03;
        if (pil >= 0) { this.smash(pil, 9999, Math.sin(r.dir), Math.cos(r.dir)); this.emit({ t: 'crash', x: r.x, z: r.z, pillar: true }); go('dizzy'); r.stun = 3; } else if (wall) { this.emit({ t: 'crash', x: r.x, z: r.z, pillar: false }); go('dizzy'); r.stun = 2; } else if (r.t > 1.15) { go('recover'); }
        if (r.state !== 'attack') { r.vx = r.vz = 0; } return;
      }
      if (r.move === 'fan') { turn = 3; const volleys = r.phase === 1 ? 1 : 2; if (r.shots < volleys && r.t > r.shots * 0.85) { const n = r.shots % 2 ? 6 : 5, gap = 0.3, mid = Math.atan2(p.x - r.x, p.z - r.z); for (let i = 0; i < n; i++) this.addShot('stamp', r.x + Math.sin(mid) * 1.2, 1.25, r.z + Math.cos(mid) * 1.2, mid + (i - (n - 1) / 2) * gap, 7, 'stamp', 12); r.shots++; this.emit({ t: 'shot', id: r.id, kind: 'stamp' }); this.emit({ t: 'strike', id: r.id, move: 'fan' }); } if (r.t > volleys * 0.85) go('recover'); }
      else { // slam: up, over, down where you were standing
        const T = 0.95, k = Math.min(1, r.t / T), v = r.exit / T; r.x += Math.sin(r.dir) * v * DT; r.z += Math.cos(r.dir) * v * DT; r.y = Math.sin(k * Math.PI) * 2.6; if (k >= 1) { r.y = 0; slide(r, r.r, this.solids); this.emit({ t: 'slam', x: r.x, z: r.z }); if (Math.hypot(p.x - r.x, p.z - r.z) < SLAM_R) this.hurt(18, r.x, r.z, 'slam'); PROPS.forEach((q, i) => { if (q.room === 3 && !this.broken[i] && q.kind !== 'pillar' && Math.hypot(q.x - r.x, q.z - r.z) < 2.4) this.smash(i, 99, 0, 0); }); go('recover'); } return;
      }
    } else if (r.state === 'recover') { turn = 1.6; if (r.t > (r.phase === 3 ? 1 : 1.4)) go('walk'); } else if (r.state === 'dizzy') { turn = 0; if (r.t > r.stun) go('walk'); } else if (r.state === 'beaten') turn = 0.5;
    r.vx = damp(r.vx, gx * SPEC.boss.speed, 5, DT); r.vz = damp(r.vz, gz * SPEC.boss.speed, 5, DT); r.x += r.vx * DT; r.z += r.vz * DT; slide(r, r.r, this.solids); if (turn > 0) r.yaw += wrapAngle((r.state === 'windup' ? r.dir : face) - r.yaw) * Math.min(1, turn * DT);
  }
  private hitPillar(x: number, z: number, r: number): number { return PROPS.findIndex((q, i) => q.kind === 'pillar' && !this.broken[i] && Math.hypot(q.x - x, q.z - z) < q.r + r - 0.1); }
  private bossHurt(r: Robot): void {
    const at = r.hp / r.max, want = at > 0.68 ? 1 : at > 0.35 ? 2 : 3;
    if (r.hp <= 0) { r.hp = 0; r.state = 'beaten'; r.t = 0; r.y = 0; r.vx = r.vz = 0; for (const o of this.robots) if (o !== r && o.state !== 'flat') { const a = o.yaw; this.flatten(o, Math.sin(a), Math.cos(a), 'peace'); } for (const s of this.shots) s.live = false; if (this.p.weapon === 'ladle') { this.p.weapon = 'pan'; this.swapT = 0.4; this.emit({ t: 'swap', weapon: 'pan' }); } this.act = null; this.emit({ t: 'beaten' }); return; }
    if (want > r.phase) { r.phase = want; this.bossPick = 0; if (r.y < 0.05) { r.state = 'dizzy'; r.stun = 1.8; r.t = 0; r.vx = r.vz = 0; } this.emit({ t: 'phase', phase: want }); if (want >= 2) for (const h of want === 2 ? [0, 1] : [0]) this.spawn({ type: 'greeter', hatch: h }); }
  }

  // ---- rooms, lifts and doors ----
  private enterHall(): void { this.hall = true; this.vaultAsked = false; this.room = 2; this.emit({ t: 'room', room: 2 }); this.emit({ t: 'hall' }); if (!this.vaultWaits) this.waveT = -1.2; }
  private progress(): void {
    const p = this.p, R = ROOMS[this.room];
    if (this.ride > 0) { const was = this.ride; this.ride -= DT; if (was > RIDE - 1 && this.ride <= RIDE - 1 && !this.active) { this.room = this.room === 0 ? 1 : 3; this.robots = []; this.boss = null; this.refresh(); this.emit({ t: 'room', room: this.room }); } if (this.ride <= 0) { this.ride = 0; this.door(this.room === 1 ? 'liftOut' : 'lift2Out', true); this.emit({ t: 'arrive', room: this.room }); } return; }
    if (this.hall) { if (this.vaultAsked) this.door('vault', true); if (!this.vaultWaits && !this.open.vault && (this.waveT += DT) >= 0) this.door('vault', true); if (p.z < R.enter - 2.3) { this.hall = false; this.door('vault', false); this.begin(); } return; }
    if (!this.active && !this.cleared) { if (p.z < (this.room === 0 ? 99 : roomEnds(R).near - 1.1)) { if (this.room === 1) this.door('liftOut', false); if (this.room === 3) this.door('lift2Out', false); this.begin(); } return; }
    if (this.active) {
      if (!(this.room === 2 && this.help)) { this.waveT += DT; const w = R.waves[this.wave]; if (w && this.alive.length <= w.at && this.waveT > 0.9 && (w.past === undefined || p.z < w.past)) { w.list.forEach((s) => this.spawn(s)); this.wave++; this.waveT = 0; } }
      const t = this.turret.state, done = this.room === 2 ? (t === 'asleep' || t === 'tipped' || (t === 'broken' && !this.alive.length)) : this.wave >= R.waves.length && !this.alive.length;
      if (this.room === 2 && t === 'broken') this.wave = R.waves.length;
      if (done && this.room !== 3) { this.active = false; this.cleared = true; this.emit({ t: 'clear', room: this.room }); this.door(this.room === 0 ? 'liftIn' : this.room === 1 ? 'office' : 'lift2In', true); }
      return;
    }
    // cleared: walk into the lift, or through to the security corridor
    if (this.room === 1) { if (p.z < -39.7) { this.cleared = false; this.robots = []; this.door('office', false); this.enterHall(); this.refresh(); } return; }
    const gate = this.room === 0 ? -11.95 : -67.95; if (p.z < gate) { this.cleared = false; this.door(this.room === 0 ? 'liftIn' : 'lift2In', false); this.ride = RIDE; this.emit({ t: 'ride', lift: this.room === 0 ? 1 : 2 }); }
  }
  private begin(): void { this.active = true; this.cleared = false; this.wave = 0; this.waveT = 0.7; this.emit({ t: 'fight', room: this.room }); }
  /** Where the player should be heading: a door, a robot, or the boss. */
  goal(): { x: number; z: number; kind: 'door' | 'robot' | 'turret' | 'boss' } {
    if (this.over || this.ride > 0) return { x: 0, z: this.p.z - 5, kind: 'door' };
    if (this.active && this.room === 3 && this.boss) return { x: this.boss.x, z: this.boss.z, kind: 'boss' };
    if (this.active) { let b: Robot | null = null, bd = 1e9; for (const r of this.alive) { const d = Math.hypot(r.x - this.p.x, r.z - this.p.z); if (d < bd) { bd = d; b = r; } } if (this.room === 2 && this.turret.hp > 0 && !this.help && bd > 7) return { x: TURRET.x, z: TURRET.z, kind: 'turret' }; if (b) return { x: b.x, z: b.z, kind: 'robot' }; }
    return { x: 0, z: DOORS[this.nextDoor].z - 2.4, kind: 'door' };
  }
  path(tx: number, tz: number, f = this.pathField): { x: number; z: number } { f.map(this.room, this.solids, 0.46); f.aim(tx, tz); const o = { x: 0, z: 0 }; f.step(this.p.x, this.p.z, o); return o; }
  private readonly pathField = new Field();
}
