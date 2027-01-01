import { Rng } from '../../core/rng';
import { clamp, damp, lerp, wrapAngle } from '../../core/math';
import { LAP, bendAt, type Frame, type Path } from './track';
import { cityMap, progressOf, type CityMap } from './maps';
import { Dresser, GATE_AT, type Car, type Thing } from './dress';
import { CARS, RAMP, spec, type CopKind, type Kind } from './things';

/** The chase, with no drawing. The van lives in road coordinates, so it can never be lost, stuck in a wall or facing the wrong way. */
export interface Tune { steering: number; drift: number; vanSpeed: number }
export interface Controls { /** -1 left to 1 right. */ steer: number; drift: boolean }
export type Ev =
  | { type: 'smash'; thing: Thing; speed: number; vx: number; vz: number }
  | { type: 'stand'; thing: Thing; speed: number; vx: number; vz: number; drifting: boolean }
  | { type: 'car'; car: Car; speed: number; vx: number; vz: number }
  | { type: 'solid'; kind: Kind | 'gate'; speed: number; x: number; z: number; nx: number; nz: number }
  | { type: 'wall'; speed: number; side: number; x: number; z: number }
  | { type: 'scrape'; side: number; x: number; z: number }
  | { type: 'near' } | { type: 'leap'; thing: Thing } | { type: 'driftOn' } | { type: 'driftOff'; boost: number } | { type: 'jump' } | { type: 'land'; air: number; speed: number }
  | { type: 'hurt'; from: number; to: number } | { type: 'recover' } | { type: 'gain'; metres: number; why: string }
  | { type: 'lunge' } | { type: 'ram'; side: number } | { type: 'shunt'; cop: Cop } | { type: 'gateShut' } | { type: 'closing' } | { type: 'cutIn'; cut: number } | { type: 'cutOut'; cut: number } | { type: 'garage' } | { type: 'boxing' } | { type: 'free' } | { type: 'won' } | { type: 'lost'; why: 'boxed' | 'wrecked' };

export interface Cop { kind: CopKind; /** Progress along the main road. */ s: number; d: number; v: number; x: number; y: number; z: number; h: number; mode: 'chase' | 'lunge' | 'spun' | 'away'; t: number; side: number; back: number }
export interface Van {
  road: number; s: number; d: number; v: number; /** Direction of travel against the road, right positive. */ rel: number; x: number; y: number; z: number; /** Nose, and direction of travel. */ h: number; vh: number;
  steer: number; slip: number; drifting: boolean; dir: number; charge: number; boost: number; boostPower: number; air: number; vy: number; up: number; hp: number; grip: number; ghost: number; pitch: number;
}
export const CRUISE = 22.5, VAN_R = 1.0, VAN_LEN = 1.35, STAGES = [78, 56, 34, 14] as const;
/** How close to the buildings a van may get. Awnings need the room. */
const KEEP = [0.95, 0.1, 0.3];
const MAX_REL = 0.56, GRAVITY = 15;
/** How many bits have fallen off: bumper, one back door, the other, then the doughnut. */
export const stageOf = (hp: number): number => STAGES.filter((s) => hp <= s).length;

export class Sim {
  readonly map: CityMap; readonly things: Thing[]; readonly cars: Car[]; readonly events: Ev[] = []; readonly cops: Cop[]; private readonly rng: Rng; private readonly roads: Path[]; private readonly byRoad: Thing[][];
  readonly van: Van = { road: 0, s: 34, d: 0, v: 12, rel: 0, x: 0, y: 0, z: 0, h: 0, vh: 0, steer: 0, slip: 0, drifting: false, dir: 1, charge: 0, boost: 0, boostPower: 0, air: 0, vy: 0, up: 0, hp: 100, grip: 1, ghost: 0, pitch: 0 };
  time = 0; /** Metres between us and the nearest of them. */ gap = 46; /** 0 to 1: how boxed in we are. */ box = 0; private debt = 0; private lunge = 11; private slowT = 0; private lastProg = 0; private wallHold = 0; private scrapeT = 0; private solidHold = 0; private boxing = false; private gateSaid = false; private shaken = 0; private closing = false;
  state: 'run' | 'won' | 'lost' = 'run'; why: 'boxed' | 'wrecked' = 'boxed'; readonly laws = new Map<string, number>(); knocked = 0; near = 0; top = 0; stands = 0; worst = 999;
  private readonly f: Frame = { x: 0, y: 0, z: 0, h: 0, k: 0, w: 0, road: 0 }; private readonly g: Frame = { ...this.f }; private idx = [0, 0, 0];

  constructor(chase: 0 | 1, readonly help: boolean, seed = 1, readonly tune: Tune = { steering: 1, drift: 1, vanSpeed: 1 }) {
    this.map = cityMap(chase); this.rng = new Rng(seed * 131 + chase); this.roads = [this.map.main, ...this.map.cuts.map((c) => c.path)];
    const d = new Dresser(this.map, help, seed); this.things = d.things; this.cars = d.cars; this.byRoad = this.roads.map((_, i) => this.things.filter((t) => t.road === i));
    const cop = (kind: CopKind, back: number): Cop => ({ kind, s: -40, d: 0, v: 0, x: 0, y: 0, z: 0, h: 0, mode: 'chase', t: this.rng.range(0, 6), side: this.rng.sign(), back });
    this.cops = chase === 0 ? [cop('siren', 0), cop('cart', 8), cop('limo', 17), cop('cart', 999)] : [cop('siren', 0), cop('cart', 8), cop('roller', 20), cop('cart', 999)]; this.cops[3].mode = 'away'; this.place(0); this.lastProg = this.prog; this.moveCops(1 / 60, 0);
  }
  /** Distance along the main road, whichever way we went. */
  get prog(): number { return progressOf(this.map, this.van.road, this.van.s); }
  get left(): number { return Math.max(0, this.map.finish - this.prog); }
  get path(): Path { return this.roads[this.van.road]; }
  open(cut: number): boolean { return !this.map.cuts[cut].gate || this.help; }
  private emit(e: Ev): void { this.events.push(e); }
  private law(name: string): void { this.laws.set(name, (this.laws.get(name) ?? 0) + 1); }
  /** Make the law late. */
  gain(metres: number, why: string): void { if (metres <= 0) return; this.debt += metres; if (metres >= 4) this.emit({ type: 'gain', metres: Math.round(metres), why }); }
  hurt(n: number): void { const v = this.van; if (n <= 0 || this.state !== 'run') return; const from = stageOf(v.hp); v.hp = Math.max(0, v.hp - n * 1.16); const to = stageOf(v.hp); if (to > from) this.emit({ type: 'hurt', from, to }); if (v.hp <= 0) this.lose('wrecked'); }
  private lose(why: 'boxed' | 'wrecked'): void { if (this.state !== 'run') return; this.state = 'lost'; this.why = why; this.emit({ type: 'lost', why }); }

  step(dt: number, c: Controls): void {
    const v = this.van; this.time += dt; if (this.state === 'lost') return;
    this.drive(dt, c); this.follow(dt); this.fly(dt); this.place(dt); this.collide(dt); this.place(dt); this.traffic(dt); const p = this.prog, dp = p - this.lastProg; this.lastProg = p; this.law_(dt, dp); this.rescue(dt, dp);
    this.top = Math.max(this.top, v.v); v.ghost = Math.max(0, v.ghost - dt); if (this.state === 'run' && p >= this.map.finish) { this.state = 'won'; this.emit({ type: 'won' }); }
  }

  /** Thumbs to heading and speed. */
  private drive(dt: number, c: Controls): void {
    const v = this.van, P = this.path, f = P.at(v.s, this.f), ahead = P.at(v.s + 4 + v.v * 0.12, this.g), k = ahead.k, T = this.tune, want = this.state === 'run' ? clamp(c.steer, -1, 1) : 0; v.steer += clamp(want - v.steer, -7.5 * dt, 7.5 * dt); const air = v.air > 0;
    if (c.drift && !v.drifting && v.v > 11 && !air && this.state === 'run') { v.drifting = true; v.charge = 0; v.dir = Math.abs(want) > 0.18 ? Math.sign(want) : Math.abs(k) > 0.004 ? Math.sign(k) : v.dir; this.law('Driving sideways'); this.emit({ type: 'driftOn' }); }
    if (v.drifting && !c.drift) this.release();
    if (v.drifting) { if (Math.abs(want) > 0.55 && Math.sign(want) !== v.dir && Math.abs(k) < 0.008) v.dir = Math.sign(want); v.charge = Math.min(1.6, v.charge + dt * (0.55 + Math.min(1, Math.abs(k) * 34) * 0.75)); }
    // the road does most of the steering; speed pushes the van gently wide, and a drift cancels that
    const wide = clamp((k * v.v * v.v) / 17.6, -1.3, 1.3) * 0.21 * (v.drifting ? 0.05 : 1), L = f.w - VAN_R - KEEP[v.road], carve = v.drifting ? v.dir * 0.085 : 0; let aim = v.steer * MAX_REL * T.steering * (v.drifting ? 1.1 : 1) + carve - wide;
    aim += this.magnet(want); // soft edges: heading for a wall eases off before it arrives
    const room = v.d > 0 ? L - v.d : L + v.d; if (Math.sign(aim) === Math.sign(v.d) && room < 3.2) aim *= clamp(0.3 + room / 4.6); if (this.wallHold > 0) { this.wallHold -= dt; aim = lerp(aim, -Math.sign(v.d) * 0.16, 0.7); }
    if (this.state === 'won') aim = clamp(-v.d * 0.08, -0.3, 0.3);
    if (!air) v.rel += (aim - v.rel) * (1 - Math.exp(-(v.drifting ? 4.6 : 5.6) * Math.sqrt(T.steering) * dt)); v.rel = clamp(v.rel, -0.95, 0.95);
    const slip = v.drifting ? v.dir * (0.5 + 0.16 * Math.min(1, v.charge)) * T.drift + v.steer * 0.2 : v.steer * 0.1; v.slip = damp(v.slip, air ? v.slip * 0.6 : slip, v.drifting ? 8 : 6.5, dt);
    v.boost = Math.max(0, v.boost - dt); const top = CRUISE * T.vanSpeed * (v.drifting ? 0.93 : 1) + (v.boost > 0 ? v.boostPower : 0), goal = this.state === 'won' ? CRUISE * T.vanSpeed : top, gainRate = v.boost > 0 ? 34 : v.v < goal ? 13 : 7; if (!air) v.v += clamp(goal - v.v, -gainRate * dt, gainRate * dt); v.v = Math.max(4, v.v);
  }
  private release(): void { const v = this.van, k = v.charge; v.drifting = false; const b = k > 0.32 ? Math.min(1, k / 1.25) : 0; if (b > 0) { v.boost = 0.45 + b * 0.75; v.boostPower = 5 + b * 6.5; this.gain(b * 5, 'Drift'); } this.emit({ type: 'driftOff', boost: b }); v.charge = 0; }
  /** Doughnut stands pull, unless the player is steering away. */
  private magnet(want: number): number { const v = this.van; if (this.funnel(want)) return clamp(-v.d / Math.max(10, GATE_AT - v.s) * 1.3, -0.4, 0.4); for (const t of this.around(3, 34)) if (t.kind === 'stand' && !t.hit && t.s > v.s + 2) { const gap = t.d - v.d, far = t.s - v.s; if (Math.abs(gap) < 7 && !(Math.abs(want) > 0.5 && Math.sign(want) !== Math.sign(gap))) return clamp(gap / Math.max(7, far) * 1.25, -0.34, 0.34); }
    // and big solid things push, a little, so nobody meets the fountain by doing nothing
    for (const t of this.around(0, 42)) { const S = spec(t.kind); if (!S.solid || t.s < v.s + S.r) continue; const gap = v.d - t.d, need = S.r + 2.1, far = t.s - S.r - v.s; if (Math.abs(gap) > need) continue; const way = Math.abs(want) > 0.3 ? Math.sign(want) : Math.sign(gap) || (t.d > 0 ? -1 : 1); return way * clamp((need - gap * way) / Math.max(6, far), 0, 0.3); } return 0; }

  /** An open garage draws the van in, unless the player is plainly steering past it. */
  private funnel(want: number): boolean { const v = this.van; if (!v.road || v.s > GATE_AT + 4) return false; const c = this.map.cuts[v.road - 1]; return c.gate && want * bendAt(this.map.main, c) < 0.72; }

  /** Move along the road, meet the walls, and change road at a junction. */
  private follow(dt: number): void {
    const v = this.van, before = v.s, f = this.path.at(v.s, this.f); v.s += (v.v * Math.cos(v.rel) * dt) / clamp(1 - f.k * v.d, 0.45, 1.8); v.d += v.v * Math.sin(v.rel) * dt; this.junctions(before); this.path.at(v.s, this.f);
    const L = this.f.w - VAN_R - KEEP[v.road]; this.scrapeT -= dt; if (Math.abs(v.d) <= L) return; if (this.funnel(v.steer) && v.s < GATE_AT - 6) { v.d = damp(v.d, Math.sign(v.d) * L, 12, dt); return; } if (this.slideOver()) return;
    const side = Math.sign(v.d), push = v.v * Math.sin(v.rel) * side; v.d = side * L; const q = this.path.spot(v.s, side * this.f.w, this.g);
    if (push > 3.4) { this.emit({ type: 'wall', speed: push, side, x: q.x, z: q.z }); v.v *= 1 - Math.min(0.34, push * 0.032); v.rel = -side * Math.min(0.26, 0.06 + push * 0.018); this.wallHold = 0.28; this.hurt(push > 5.5 ? 2.5 + (push - 5.5) * 1.5 : 1); if (v.drifting && push > 6) this.release(); }
    else { v.rel = Math.min(v.rel * side, 0.02) * side; v.v = Math.max(13, v.v - 9 * dt); if (this.scrapeT <= 0) { this.scrapeT = 0.07; this.emit({ type: 'scrape', side, x: q.x, z: q.z }); } }
  }
  private junctions(before: number): void {
    const v = this.van; if (v.road && this.map.cuts[v.road - 1].gate && before < GATE_AT && v.s >= GATE_AT) { v.boost = 2.2; v.boostPower = 9; v.hp = Math.min(100, v.hp + 22); this.emit({ type: 'garage' }); } this.map.cuts.forEach((c, i) => {
      if (v.road === 0) { const at = c.a - 3; if (before < at && v.s >= at) { const away = v.steer * bendAt(this.map.main, c) > (c.gate ? 0.72 : 0.4); if (this.open(i) && !away) { v.road = i + 1; v.s = v.s - c.a + LAP; this.emit({ type: 'cutIn', cut: i }); if (c.gate) this.law('Breaking and entering and exiting'); } else if (!this.open(i) && !this.gateSaid) { this.gateSaid = true; this.emit({ type: 'gateShut' }); } } }
      else if (v.road === i + 1 && v.s >= c.path.length - LAP * 0.5) { v.road = 0; v.s = c.b + v.s - (c.path.length - LAP); this.emit({ type: 'cutOut', cut: i }); }
    });
  }
  /** At a mouth the wall of one road is the middle of another. */
  private slideOver(): boolean {
    const v = this.van, p = this.path.spot(v.s, v.d, this.g), vh = this.f.h - v.rel; const into = (road: number, near: number): boolean => { const P = this.roads[road], q = P.project(p.x, p.z, near), g = P.at(q.s, this.g); if (Math.abs(q.d) > g.w - VAN_R - KEEP[road]) return false; v.road = road; v.s = q.s; v.d = q.d; v.rel = clamp(wrapAngle(g.h - vh), -0.9, 0.9); this.path.at(v.s, this.f); return true; };
    if (v.road === 0) { for (let i = 0; i < this.map.cuts.length; i++) { const c = this.map.cuts[i]; if (!this.open(i)) continue; if (v.s > c.a && v.s < c.a + 46) { if (into(i + 1, LAP + v.s - c.a)) { this.emit({ type: 'cutIn', cut: i }); return true; } } } return false; }
    const c = this.map.cuts[v.road - 1], L = c.path.length; if (v.s < GATE_AT) return into(0, c.a + v.s - LAP); if (v.s > L - GATE_AT) return into(0, c.b - (L - LAP - v.s)); return false;
  }
  private fly(dt: number): void {
    const v = this.van; let base = 0, ramp = 0; for (const t of this.around(1, RAMP.len)) if (t.kind === 'ramp') { const u = (v.s - t.s) / RAMP.len + 0.5; if (u > 0 && u < 1 && Math.abs(v.d - t.d) < RAMP.half + 0.5) { base = u * u * (1.6 - 0.6 * u) * RAMP.h; ramp = 1; } }
    if (v.up > base + 0.02 || v.vy > 0) { v.vy -= GRAVITY * dt; v.up += v.vy * dt; v.air += dt; v.pitch = damp(v.pitch, clamp(v.vy * 0.045, -0.24, 0.3), 5, dt); if (v.up <= base && v.vy <= 0) { const hard = -v.vy; v.up = base; v.vy = 0; if (v.air > 0.25) this.emit({ type: 'land', air: v.air, speed: hard }); v.air = 0; } return; }
    const was = v.up; v.up = base; v.air = 0; v.pitch = damp(v.pitch, ramp ? 0.25 : 0, 14, dt); if (was > RAMP.h * 0.72 && !ramp) { v.up = was; v.vy = clamp(v.v * 0.24, 2.5, 7.2); v.air = dt; this.law('Operating an aircraft'); this.emit({ type: 'jump' }); this.gain(8, 'Flight'); }
  }
  /** Road coordinates to world. */
  private place(_dt: number): void { const v = this.van, f = this.path.at(v.s, this.f); v.x = f.x + Math.sin(f.h) * v.d; v.z = f.z + Math.cos(f.h) * v.d; const kerb = clamp((Math.abs(v.d) - f.road + 0.4) * 1.4) * 0.14; v.y = f.y + v.up + (v.air > 0 ? 0 : kerb); v.vh = f.h - v.rel; v.h = v.vh - v.slip; }
  /** Things on this road within reach, from a cursor that only moves forward. */
  around(back: number, front: number): Thing[] { const r = this.van.road, list = this.byRoad[r], s = this.van.s; let i = this.idx[r]; while (i > 0 && list[i - 1].s > s - 40) i--; while (i < list.length && list[i].s < s - 40) i++; this.idx[r] = i; const out: Thing[] = []; for (; i < list.length && list[i].s < s + front; i++) if (list[i].s > s - back) out.push(list[i]); return out; }

  private touch(x: number, z: number, r: number): { nx: number; nz: number; deep: number } | null {
    const v = this.van, c = Math.cos(v.h), s = -Math.sin(v.h); let best: { nx: number; nz: number; deep: number } | null = null; for (const o of [VAN_LEN, 0, -VAN_LEN]) { const dx = v.x + c * o - x, dz = v.z + s * o - z, d = Math.hypot(dx, dz), deep = r + VAN_R - d; if (deep > 0 && (!best || deep > best.deep)) best = { nx: dx / (d || 1), nz: dz / (d || 1), deep }; } return best;
  }
  private collide(dt: number): void {
    const v = this.van, vx = Math.cos(v.vh) * v.v, vz = -Math.sin(v.vh) * v.v; this.solidHold = Math.max(0, this.solidHold - dt);
    for (const t of this.around(10, 12)) {
      if (t.sway && !t.hit) { const d = t.d + Math.sin(this.time * 0.7 + t.id) * t.sway, p = this.path.spot(t.s, d, this.g); t.x = p.x; t.z = p.z; }
      if (t.hit || t.kind === 'ramp') continue; const S = spec(t.kind);
      if (t.kind === 'ped') { const dx = t.x - v.x, dz = t.z - v.z, ahead = (dx * vx + dz * vz) / Math.max(1, v.v), off = Math.abs(dx * vz - dz * vx) / Math.max(1, v.v); if (ahead < v.v * 0.5 && ahead > -3 && off < 3.1) { t.hit = true; t.at = this.time; this.law(S.law); this.emit({ type: 'leap', thing: t }); } continue; }
      if (v.up > S.h) continue; const hit = this.touch(t.x, t.z, S.r); if (!hit) continue;
      if (S.solid) { if (v.ghost <= 0) this.bounce(hit, t.kind, dt); continue; }
      t.hit = true; t.at = this.time; this.knocked++; this.law(S.law); v.v *= 1 - S.slow; this.gain(S.gain * (v.drifting || t.kind !== 'stand' ? 1 : 0.7), t.kind === 'stand' ? 'Doughnuts' : S.law);
      if (t.kind === 'stand') { this.stands++; this.emit({ type: 'stand', thing: t, speed: v.v, vx, vz, drifting: v.drifting }); } else this.emit({ type: 'smash', thing: t, speed: v.v, vx, vz });
    }
  }
  private bounce(hit: { nx: number; nz: number; deep: number }, kind: Kind | 'gate', dt: number): void {
    const v = this.van, f = this.path.at(v.s, this.f), side = hit.nx * Math.sin(f.h) + hit.nz * Math.cos(f.h), along = hit.nx * Math.cos(f.h) - hit.nz * Math.sin(f.h), vx = Math.cos(v.vh) * v.v, vz = -Math.sin(v.vh) * v.v, into = -(vx * hit.nx + vz * hit.nz);
    v.d += side * hit.deep; v.s += along * hit.deep; const way = Math.abs(side) > 0.25 ? Math.sign(side) : v.d > 0 ? -1 : 1; if (Math.abs(side) < 0.75) v.d += way * 7 * dt;
    if (into > 3 && this.solidHold <= 0) { this.solidHold = 0.7; this.emit({ type: 'solid', kind, speed: into, x: v.x - hit.nx * VAN_R, z: v.z - hit.nz * VAN_R, nx: hit.nx, nz: hit.nz }); this.law(kind === 'gate' ? 'Knocking' : spec(kind).law); v.v = Math.max(7, v.v * (1 - Math.min(0.6, into * 0.028))); v.rel = clamp(v.rel + way * (0.25 + into * 0.012), -0.7, 0.7); this.hurt(4 + into * 0.6); if (v.drifting && into > 9) this.release(); }
  }

  private traffic(dt: number): void {
    const v = this.van, p = this.prog; for (const c of this.cars) {
      if (c.hit) continue; if (!c.awake) { if (c.s - p > 135 || c.s < p - 20) continue; c.awake = true; } c.s += c.v * c.dir * dt; if (c.s < p - 60) { c.hit = true; continue; }
      const q = this.map.main.spot(c.s, c.d, this.g); c.x = q.x; c.y = q.y; c.z = q.z; c.h = q.h + (c.dir < 0 ? Math.PI : 0); if (v.road !== 0 || Math.abs(c.s - v.s) > 9) continue; const S = CARS[c.kind]; let hit = null; if (v.up < 1.5) for (const o of [S.len, -S.len]) { const h = this.touch(c.x + Math.cos(c.h) * o, c.z - Math.sin(c.h) * o, S.r); if (h && (!hit || h.deep > hit.deep)) hit = h; }
      if (hit && v.ghost <= 0) { const vx = Math.cos(v.vh) * v.v, vz = -Math.sin(v.vh) * v.v, into = Math.max(4, -((vx - Math.cos(c.h) * c.v) * hit.nx + (vz + Math.sin(c.h) * c.v) * hit.nz)); c.hit = true; this.law('Overtaking, forcefully'); v.v *= 1 - Math.min(0.42, 0.14 + into * 0.011); const f = this.path.at(v.s, this.f), side = Math.sign(hit.nx * Math.sin(f.h) + hit.nz * Math.cos(f.h)) || 1; v.rel = clamp(v.rel + side * 0.22, -0.7, 0.7); this.emit({ type: 'car', car: c, speed: into, vx, vz }); this.hurt(7 + into * 0.42); continue; }
      const behind = c.s < v.s - 1; if (behind && !c.passed) { c.passed = true; if (Math.abs(c.d - v.d) < 3.9 && v.up < 1.5) { this.near++; this.law('Breathing on a wing mirror'); this.emit({ type: 'near' }); this.gain(7, 'Near miss'); } }
    }
  }

  /** The law: a pack that closes when we dawdle, and a golf cart that tries its luck. */
  private law_(dt: number, dp: number): void {
    const v = this.van, T = this.tune; if (this.state !== 'run') { this.gap += dp; this.moveCops(dt, dp); return; }
    // rubber band: a long lead shrinks faster, a tiny one barely at all
    const close = (this.gap > 90 ? 9 : this.gap > 55 ? 6.6 : this.gap > 28 ? 3.9 : this.gap > 12 ? 2.4 : 2) * clamp(0.3 + this.time / 16) + this.detour(), late = Math.min(this.debt, (4 + this.debt * 0.9) * dt); this.debt -= late; const pace = (CRUISE * T.vanSpeed + close) * dt - late; this.gap = clamp(this.gap + dp - pace, 0, 150); this.worst = Math.min(this.worst, this.gap);
    if (this.gap < 5) { if (!this.boxing) { this.boxing = true; this.emit({ type: 'boxing' }); } const shake = v.drifting || v.boost > 0 ? -0.6 : 0.22; if (v.drifting && v.charge > 0.7 && this.shaken < this.time) { this.shaken = this.time + 4; this.gain(14, 'Shaken off'); } this.box = clamp(this.box + shake * dt); if (this.box >= 1) this.lose('boxed'); } else { this.box = Math.max(0, this.box - dt * 0.6); if (this.boxing && this.gap > 9) { this.boxing = false; this.emit({ type: 'free' }); } }
    this.lunge -= dt; const c = this.cops[3]; if (this.lunge <= 0 && c.mode === 'away' && v.road === 0 && this.gap > 9 && this.left > 130 && this.time > 9) { c.mode = 'lunge'; c.t = 0; c.side = v.d > 1 ? -1 : v.d < -1 ? 1 : this.rng.sign(); c.s = this.prog - 26; c.d = clamp(v.d + c.side * 3.6, -9, 9); this.emit({ type: 'lunge' }); } this.moveCops(dt, dp);
  }
  /** The long way round a shut garage is where the law makes up ground. */
  private detour(): number { const c = this.map.cuts[0], p = this.prog; if (this.help || p < c.a + 12 || p > c.b - 4) return 0; if (!this.closing) { this.closing = true; this.emit({ type: 'closing' }); } return clamp((this.gap - 11) / 12) * 5.5; }
  private moveCops(dt: number, dp: number): void {
    const v = this.van, p = this.prog, M = this.map.main; this.cops.forEach((c, i) => {
      c.t += dt; if (c.mode === 'away') { c.s = p - 200; return; }
      if (i === 3) { this.lunger(c, dt, dp); } else {
        const boxed = this.gap < 7, k = clamp((7 - this.gap) / 5), place = boxed ? [1.5, -0.5, -7.5][i] : 0, lane = boxed ? [3.3, -3.3, 0][i] : Math.sin(c.t * 0.5 + i * 2) * 3; const goal = lerp(p - this.gap - c.back, p + place, k); c.s = Math.abs(goal - c.s) > 90 ? goal : damp(c.s, goal, 7, dt) + 0; c.d = damp(c.d, lerp(lane, v.d + lane, k), boxed ? 4 : 1.4, dt); if (i === 2 && c.kind === 'roller' && boxed) c.s = Math.min(c.s, p - 7);
      }
      const f = M.at(c.s, this.g); c.d = clamp(c.d, -f.w + 1.2, f.w - 1.2); c.x = f.x + Math.sin(f.h) * c.d; c.z = f.z + Math.cos(f.h) * c.d; c.y = f.y; if (c.mode !== 'spun') c.h = f.h;
    });
  }
  private lunger(c: Cop, dt: number, dp: number): void {
    const v = this.van, p = this.prog; if (c.mode === 'spun') { c.s += dp * Math.exp(-c.t * 2.2); c.d += c.side * 9 * Math.exp(-c.t * 2.5) * dt; c.h += 11 * Math.exp(-c.t * 1.2) * dt; if (c.t > 2.6) { c.mode = 'away'; this.lunge = this.rng.range(12, 17); } return; }
    if (v.road !== 0) { c.s -= dt * 10; c.s += dp * 0.5; if (c.s < p - 60) { c.mode = 'away'; this.lunge = 9; } return; }
    const t = c.t, rel = t < 1.5 ? lerp(-26, 0.4, 1 - (1 - t / 1.5) ** 2) : t < 4.6 ? 0.4 : 0.4 - (t - 4.6) * 9; c.s = p + rel; const swing = t > 3.2 && t < 3.9 ? 1.5 : 3.7; c.d = damp(c.d, v.d + c.side * swing, t < 1.5 ? 3 : t > 3.2 ? 7 : 3.4, dt);
    if (t > 1.2 && t < 4.8 && Math.abs(rel) < 2.5 && v.up < 1) { const near = Math.abs(c.d - v.d), toward = Math.sin(v.rel) * v.v * c.side; if (near < 2.25) { if (v.drifting || v.boost > 0 || toward > 3.2) { c.mode = 'spun'; c.t = 0; this.knocked++; this.law('Discourtesy to an officer'); this.gain(12, 'Shunt'); this.emit({ type: 'shunt', cop: c }); return; } if (t > 3.2) { c.t = 4.6; v.rel = clamp(v.rel - c.side * 0.34, -0.7, 0.7); v.v *= 0.86; this.emit({ type: 'ram', side: c.side }); this.gap = Math.max(0, this.gap - 5); this.hurt(9); return; } } }
    if (rel < -40) { c.mode = 'away'; this.lunge = this.rng.range(11, 16); }
  }
  /** Going nowhere for most of a second: hop back onto the road, facing the right way. */
  private rescue(dt: number, dp: number): void {
    const v = this.van; if (this.state !== 'run') return; this.slowT = dp / dt < 5 ? this.slowT + dt : Math.max(0, this.slowT - dt * 2); if (this.slowT < 0.8) return; this.slowT = 0; const f = this.path.at(v.s, this.f); let best = 0, room = -1; for (let d = -f.road + 1; d <= f.road - 1; d += 1.5) { let r = 9; for (const t of this.around(3, 14)) if (spec(t.kind).solid) r = Math.min(r, Math.abs(t.d - d) - spec(t.kind).r); r -= Math.abs(d - v.d) * 0.12; if (r > room) { room = r; best = d; } }
    v.d = best; v.rel = 0; v.v = 15; v.ghost = 1.1; v.up = Math.max(v.up, 0.3); v.vy = 4; v.air = 0.01; v.drifting = false; this.emit({ type: 'recover' });
  }
}
