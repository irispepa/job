import { Rng } from '../../core/rng';
import { clamp } from '../../core/math';
import { spec, type CarKind, type Kind } from './things';
import { bendAt, LAP } from './track';
import { roadOf, type CityMap } from './maps';

export interface Thing {
  id: number; kind: Kind; road: number; s: number; d: number; x: number; y: number; z: number; /** Facing, in world yaw. */ h: number;
  hit: boolean; /** Gentle sideways wander for things being carried across. */ sway: number; /** Look: colour or variant. */ look: number; at: number;
}
export interface Car { id: number; kind: CarKind; road: number; s: number; d: number; v: number; dir: 1 | -1; look: number; hit: boolean; passed: boolean; awake: boolean; x: number; y: number; z: number; h: number }
/** Width of the front of a garage, measured from where the road starts to bend. */
export const GATE_AT = LAP + 37;

/** Decides where everything goes. Same seed, same street. */
export class Dresser {
  readonly things: Thing[] = []; readonly cars: Car[] = []; private readonly rng: Rng;
  constructor(readonly map: CityMap, help: boolean, seed = 1) { this.rng = new Rng(seed * 977 + map.id * 31 + 5); if (map.id === 0) this.sunset(help); else this.night(help); this.crowd(); this.things.sort((a, b) => a.s - b.s); }
  put(kind: Kind, road: number, s: number, d: number, o: { yaw?: number; sway?: number; look?: number } = {}): Thing {
    const p = roadOf(this.map, road).spot(s, d), t: Thing = { id: this.things.length, kind, road, s, d, x: p.x, y: p.y, z: p.z, h: p.h + (o.yaw ?? 0), hit: false, sway: o.sway ?? 0, look: o.look ?? this.rng.int(0, 7), at: 0 }; this.things.push(t); return t;
  }
  private car(kind: CarKind, s: number, d: number, v: number, dir: 1 | -1 = 1): void { this.cars.push({ id: this.cars.length, kind, road: 0, s, d, v, dir, look: this.rng.int(0, 7), hit: false, passed: false, awake: false, x: 0, y: 0, z: 0, h: 0 }); }
  private row(kind: Kind, road: number, from: number, to: number, step: number, d: number, wobble = 0.3): void { for (let s = from; s <= to; s += step) this.put(kind, road, s + this.rng.range(-wobble, wobble), d + this.rng.range(-wobble, wobble), { yaw: this.rng.range(-0.3, 0.3) }); }
  private zone(tag: string): [number, number] { const z = this.map.main.zone(tag); return [z.from, z.to]; }
  /** Scatter a mix along both pavements. */
  private pavement(tag: string, mix: Kind[], gap: number, edge?: number): void {
    const [a, b] = this.zone(tag), m = this.map.main; for (const side of [-1, 1]) for (let s = a + this.rng.range(1, gap); s < b; s += gap * this.rng.range(0.65, 1.4)) { const f = m.at(s), k = this.rng.pick(mix), room = f.w - spec(k).r - 0.5; this.put(k, 0, s, side * clamp(edge ?? f.road + 1.4 + this.rng.range(0, 1.2), 0, room), { yaw: side * Math.PI / 2 + this.rng.range(-0.25, 0.25) }); }
  }
  /** A doughnut stand where a good drift goes: inside the bend, just past the middle. */
  private stand(tag: string, k = 0.62, in_ = 4.6): void { const m = this.map.main, s = m.mid(tag, k), side = Math.sign(m.at(s).k) || 1; this.put('stand', 0, s, side * in_, { yaw: side * Math.PI / 2 }); for (const q of [-4.5, 4.6]) this.put('board', 0, s + q, side * (in_ + 1.4)); }
  private ramp(road: number, s: number, d: number, over: () => void = () => {}): void { this.put('ramp', road, s, d); over(); }
  /** Two robots with something large and see-through. */
  private glass(tag: string, k: number, d = 0): void { this.put('glass', 0, this.map.main.mid(tag, k), d, { sway: 3.2 }); }
  /** Cones and a barrier that close one lane. */
  private works(s: number, side: number): void { for (let i = 0; i < 6; i++) this.put('cone', 0, s + i * 2.2, side * (6.6 - i * 0.85)); this.put('skip', 0, s + 17, side * 4.4, { yaw: 0 }); for (let i = 0; i < 4; i++) this.put('cone', 0, s + 21 + i * 2.4, side * (2.3 + i)); }
  private garage(help: boolean, kind: Kind): void {
    const L = this.map.cuts[0].path.length, a = GATE_AT + 9, b = L - GATE_AT - 6; for (let s = a; s < b; s += 5.4) { const c = Math.sin(s * 0.19) * 2.3; for (const q of [-4.9, -2.6, 2.6, 4.9]) if (this.rng.chance(0.82)) this.put(kind, 1, s + this.rng.range(-0.6, 0.6), clamp(c + q + this.rng.range(-0.3, 0.3), -5.6, 5.6), { yaw: Math.PI + this.rng.range(-0.5, 0.5) }); } void help;
  }
  private alley(mix: Kind[]): void { const L = this.map.cuts[1].path.length; for (let s = LAP + 32; s < L - LAP - 24; s += 3.3) this.put(this.rng.pick(mix), 2, s, this.rng.range(-4.6, 4.6), { yaw: this.rng.range(0, 6) }); }

  private sunset(help: boolean): void {
    const m = this.map.main, mid = (t: string, k = 0.5) => m.mid(t, k);
    this.pavement('forecourt', ['flamingo', 'flamingo', 'bin'], 9); this.row('cone', 0, 34, 60, 5, 5.4); this.pavement('first', ['bin', 'post', 'table'], 9); this.stand('first');
    this.pavement('market', ['fruit', 'fruit', 'crate', 'table', 'board', 'fruit', 'bin'], 6.2); this.put('fruit', 0, mid('market', 0.3), 3.8); this.put('fruit', 0, mid('market', 0.52), -3.6); this.glass('market', 0.78);
    this.pavement('second', ['bin', 'hydrant', 'table'], 9); this.stand('second'); this.pavement('cafes', ['table', 'table', 'chair', 'board'], 4.6); this.put('kiosk', 0, mid('cafes', 0.5), -5.4, { yaw: -Math.PI / 2 });
    const p = mid('plaza'); this.put('fountain', 0, p, 0); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 11.5 + (i % 5) * 1.9; this.put(this.rng.pick(['table', 'chair', 'table', 'flamingo', 'bin'] as Kind[]), 0, p + Math.cos(a) * r * 1.9, Math.sin(a) * r); } this.ramp(0, p - 27, -12); this.ramp(0, p - 27, 12);
    this.pavement('after', ['bin', 'post', 'hydrant'], 10); this.pavement('climb', ['table', 'bin', 'flamingo'], 8); this.pavement('hill', ['crate', 'post', 'bin', 'fruit'], 8); this.works(mid('hill', 0.2), 1); this.pavement('approach', ['bin', 'board', 'table'], 10); this.ramp(0, mid('approach', 0.1), 0);
    for (const t of ['gate.in', 'gate.a', 'gate.b', 'gate.long', 'gate.c', 'gate.d']) this.pavement(t, ['bin', 'table', 'crate', 'post', 'hydrant', 'chair'], 9); this.works(mid('gate.long', 0.2), -1); this.stand('gate.b', 0.6); this.pavement('rejoin', ['bin', 'board'], 11);
    this.stand('parkIn', 0.6); this.pavement('park', ['flamingo', 'flamingo', 'flamingo', 'chair', 'bin'], 3.6); this.row('flamingo', 0, mid('park', 0.45), mid('park', 0.7), 2.4, 3.2); this.ramp(0, mid('park', 0.22), 2); this.glass('park', 0.9);
    this.pavement('bendA', ['table', 'bin', 'post'], 7); this.pavement('bendB', ['table', 'fruit', 'bin'], 7); this.pavement('fork', ['board', 'bin'], 9); this.garage(help, 'duck'); this.alley(['fruit', 'crate', 'table', 'bin', 'fruit', 'chair', 'barrel']);
    for (const t of ['alley.in', 'alley.a', 'alley.b', 'alley.long', 'alley.c', 'alley.d']) this.pavement(t, ['bin', 'table', 'hydrant', 'crate'], 10); this.stand('alley.b', 0.6);
    const w = mid('wedding'); for (const [s, d] of [[-14, -4], [-2, 5], [13, -6], [22, 3]]) this.put('cake', 0, w + s, d); for (const side of [-1, 1]) for (let i = 0; i < 8; i++) for (const k of [0, 1.7]) this.put('chair', 0, w - 20 + i * 4.6, side * (10.5 + k + (i % 3) * 0.5)); this.row('flamingo', 0, w - 24, w + 20, 11, 0.5);
    this.stand('last', 0.58); this.pavement('last', ['bin', 'table'], 8); this.pavement('finale', ['fruit', 'table', 'bin', 'post', 'crate', 'hydrant'], 6); this.glass('finale', 0.3, 1); this.put('block', 0, mid('finale', 0.56), -5.2); this.put('block', 0, mid('finale', 0.56), 5.2); this.row('cone', 0, mid('finale', 0.48), mid('finale', 0.56), 2.4, -2.9); this.row('cone', 0, mid('finale', 0.48), mid('finale', 0.56), 2.4, 2.9);
    this.car('mini', mid('market', 0.25), 3.6, 9); this.car('icecream', mid('market', 0.95), 3.4, 8); this.car('mini', mid('cafes', 0.6), -3.6, 9, -1); this.car('van', mid('climb', 0.6), 3.5, 9); this.car('mini', mid('hill', 0.9), -3.5, 9, -1); this.car('lorry', mid('gate.long', 0.9), 3.4, 8); this.car('mini', mid('gate.out'), -3.5, 9, -1); this.car('van', mid('park', 0.5), -3.8, 9, -1); this.car('mini', mid('bendB'), 3.5, 9); this.car('icecream', mid('alley.long'), 3.4, 8); this.car('mini', mid('alley.out', 0.8), -3.5, 9, -1); this.car('mini', mid('finale', 0.2), 3.5, 9); this.car('van', mid('finale', 0.9), -3.5, 9, -1);
  }
  private night(help: boolean): void {
    const m = this.map.main, mid = (t: string, k = 0.5) => m.mid(t, k);
    this.pavement('slip', ['cone', 'cone', 'barrel'], 7); this.row('cone', 0, 30, 62, 4, -5); this.pavement('sweep', ['cone', 'barrel', 'bin'], 8); this.pavement('ring', ['cone', 'barrel', 'sack'], 7); this.works(mid('ring', 0.25), 1); this.stand('first'); this.pavement('first', ['barrel', 'crate'], 8);
    this.pavement('containers', ['crate', 'barrel', 'fish', 'crate'], 5); this.put('container', 0, mid('containers', 0.3), 5); this.put('container', 0, mid('containers', 0.62), -5); this.ramp(0, mid('containers', 0.4), 1.5); this.stand('second'); this.pavement('second', ['crate', 'barrel', 'bin'], 8);
    this.pavement('quay', ['fish', 'fish', 'barrel', 'crate', 'bin'], 4.6); this.put('fish', 0, mid('quay', 0.35), 3); this.glass('quay', 0.55); this.ramp(0, mid('quay', 0.78), -3); this.pavement('approach', ['bin', 'board', 'barrel'], 9);
    for (const t of ['gate.in', 'gate.a', 'gate.b', 'gate.long', 'gate.c', 'gate.d']) this.pavement(t, ['barrel', 'crate', 'bin', 'fish', 'hydrant'], 8); this.works(mid('gate.long', 0.25), 1); this.stand('gate.b', 0.6); this.pavement('rejoin', ['sack', 'bin'], 9); this.stand('yardIn', 0.6);
    const v = mid('vats'); this.put('vat', 0, v, 0); for (let i = 0; i < 20; i++) { const a = i * 2.4, r = 11.5 + (i % 4) * 2; this.put(this.rng.pick(['sack', 'ring', 'barrel', 'sack'] as Kind[]), 0, v + Math.cos(a) * r * 1.9, Math.sin(a) * r, { yaw: this.rng.range(0, 6) }); } this.ramp(0, v - 26, 12); this.ramp(0, v - 26, -12);
    this.pavement('factory', ['sack', 'ring', 'barrel', 'sack'], 5); this.put('ring', 0, mid('factory', 0.3), -2.5, { yaw: 0.4 }); this.put('ring', 0, mid('factory', 0.55), 2.8, { yaw: -0.5 }); this.put('ring', 0, mid('factory', 0.8), -1, { yaw: 0.2 });
    this.stand('neonIn', 0.6); this.pavement('neon', ['table', 'board', 'post', 'table', 'hydrant', 'bin'], 5); this.glass('neon', 0.4, -1); this.put('cake', 0, mid('neon', 0.62), 3); this.put('bus', 0, mid('neon', 0.8), 4.6); this.put('bus', 0, mid('neon', 0.8) + 2.6, 4.6); this.pavement('bendA', ['table', 'bin'], 7); this.pavement('bendB', ['board', 'bin', 'table'], 7); this.pavement('fork', ['board', 'bin'], 9);
    this.garage(help, 'statue'); this.alley(['crate', 'barrel', 'fish', 'sack', 'bin', 'crate']); for (const t of ['alley.in', 'alley.a', 'alley.b', 'alley.long', 'alley.c', 'alley.d']) this.pavement(t, ['bin', 'barrel', 'hydrant', 'crate'], 9); this.pavement('sheds', ['fish', 'crate', 'barrel'], 6); this.stand('last', 0.58);
    this.pavement('pier', ['fish', 'barrel', 'crate', 'flamingo'], 5); this.put('block', 0, mid('pier', 0.36), -5.6); this.put('block', 0, mid('pier', 0.36), 5.6); this.row('cone', 0, mid('pier', 0.28), mid('pier', 0.36), 2.5, 3.2); this.row('cone', 0, mid('pier', 0.28), mid('pier', 0.36), 2.5, -3.2); this.ramp(0, mid('pier', 0.68), 0);
    this.car('van', mid('slip', 0.9), 4.4, 10); this.car('lorry', mid('sweep', 0.9), -4.2, 10, -1); this.car('lorry', mid('ring', 0.8), 4.4, 9); this.car('mini', mid('first', 0.9), -3.5, 10, -1); this.car('van', mid('quay', 0.5), 3.6, 9); this.car('mini', mid('quay', 1), -3.8, 10, -1); this.car('lorry', mid('gate.long', 0.9), 3.4, 8); this.car('mini', mid('gate.out'), -3.5, 9, -1); this.car('mini', mid('neonIn', 0.9), 3.5, 9); this.car('icecream', mid('neon', 0.6), -3.5, 9, -1); this.car('mini', mid('bendB'), 3.5, 9); this.car('van', mid('alley.long'), 3.4, 8); this.car('mini', mid('alley.out'), -3.5, 9, -1); this.car('mini', mid('pier', 0.15), 3.8, 9);
  }
  /** Onlookers on the pavement. They are robots, and they leap. */
  private crowd(): void {
    const m = this.map.main, busy: Record<string, number> = { market: 5, cafes: 5, plaza: 6, wedding: 3.5, park: 9, finale: 6, neon: 5, containers: 14, quay: 11, pier: 9, ring: 26, slip: 20, vats: 12, factory: 12 };
    for (const z of m.zones) { if (z.tag === 'bridge' || z.tag === 'over' || z.tag === 'gate.in' || z.tag === 'gate.out') continue; const gap = busy[z.tag] ?? 11; for (const side of [-1, 1]) for (let s = z.from + this.rng.range(0, gap); s < z.to; s += gap * this.rng.range(0.5, 1.6)) { const f = m.at(s); this.put('ped', 0, s, side * clamp(f.road + 1.2 + this.rng.range(0, 2.6), 0, f.w - 0.8), { yaw: side > 0 ? Math.PI / 2 + this.rng.range(-0.8, 0.8) : -Math.PI / 2 + this.rng.range(-0.8, 0.8) }); } }
  }
}
export const mouthSide = (map: CityMap, cut: number): number => bendAt(map.main, map.cuts[cut]);
