import * as THREE from 'three';
import { Rng } from '../../core/rng';
import { clamp, lerp } from '../../core/math';
import { FIN, rbox, type V3 } from '../../kit/geo';
import { P, shade } from '../../kit/palette';
import { LAP, type Frame, type Path } from './track';
import { roadOf, type CityMap } from './maps';
import { GATE_AT, mouthSide } from './dress';
import { Mason, type Air, type Glow } from './mason';
import { SignSheet } from './signs';
import { awning, billboard, containers, crane, festoon, forgetBlocks, giantAt, glowBulb, house, shed, streetLamp, tree, type Look } from './blocks';
import { donut, thing } from './models';

const CHUNK = 62;
interface Chunk { road: number; from: number; to: number; mason: Mason; group: THREE.Group | null }
type Edge = 'shops' | 'flats' | 'park' | 'plaza' | 'wedding' | 'boxes' | 'sheds' | 'water' | 'barrier' | 'factory' | 'neon' | 'bridge' | 'open' | 'none' | 'vats';
const EDGES: Record<'sunset' | 'night', Record<string, Edge>> = {
  sunset: { forecourt: 'plaza', market: 'shops', cafes: 'shops', plaza: 'plaza', park: 'park', wedding: 'wedding', bridge: 'bridge', over: 'open', 'gate.in': 'flats', 'gate.a': 'flats', 'alley.a': 'flats' },
  night: { slip: 'barrier', sweep: 'barrier', ring: 'barrier', containers: 'boxes', second: 'boxes', quay: 'water', vats: 'vats', factory: 'factory', neon: 'neon', neonIn: 'neon', bendA: 'neon', bendB: 'neon', fork: 'neon', pier: 'water', over: 'water', first: 'sheds', sheds: 'sheds', last: 'sheds', approach: 'sheds', rejoin: 'sheds', yardIn: 'sheds' },
};
export const AIRS: Record<'sunset' | 'night', Air> = {
  sunset: { sky: '#b4c2ff', ground: '#c98a92', power: 0.66, lamp: 0.16 }, night: { sky: '#6a78d8', ground: '#5a4488', power: 0.56, lamp: 0.55 },
};

/** Builds a whole chase worth of street, lights it, and shows only the part you are in. */
export class City {
  /** Built and lit. */ ready = false; readonly group = new THREE.Group(); readonly signs: SignSheet; private readonly chunks: Chunk[] = []; private readonly look: Look; private readonly solid = new Set<number>(); private readonly rng: Rng; private readonly night: boolean; private readonly f: Frame;
  constructor(readonly map: CityMap, private readonly help: boolean) { this.night = map.mood === 'night'; this.rng = new Rng(4040 + map.id); this.signs = new SignSheet(map.id); this.look = { night: this.night, signs: this.signs, rng: this.rng }; this.f = map.main.at(0); this.group.name = 'city'; }

  /** Lay, light and hand over, a slice at a time so the loading bar moves. */
  async build(progress: (k: number) => void = () => {}, breathe: () => Promise<void> = () => new Promise((r) => setTimeout(r))): Promise<void> {
    const roads = [this.map.main, ...this.map.cuts.map((c) => c.path)]; roads.forEach((p, i) => { for (let s = 0; s < p.length; s += CHUNK) this.chunks.push({ road: i, from: s, to: Math.min(p.length, s + CHUNK), mason: new Mason(), group: null }); this.mark(p); });
    let t = performance.now(); const rest = async (k: number) => { if (performance.now() - t > 22) { progress(k); await breathe(); t = performance.now(); } };
    for (const c of this.chunks) { this.ground(c); await rest(0.05); } this.cutFronts(); const M = this.map.main;
    for (const z of M.zones) for (const side of [-1, 1] as const) { const kind = EDGES[this.map.mood][z.tag] ?? (this.night ? 'sheds' : this.rng.chance(0.75) ? 'shops' : 'flats'); await this.edge(0, side, z.from, z.to, kind, () => rest(0.1 + 0.45 * (z.from / M.length))); }
    for (const side of [-1, 1] as const) await this.edge(2, side, LAP - 2, this.map.cuts[1].path.length - LAP + 2, this.night ? 'sheds' : 'flats', () => rest(0.58)); const G = this.map.cuts[0].path.length; for (const side of [-1, 1] as const) for (const [a, b] of [[LAP - 2, GATE_AT - 2], [G - GATE_AT + 2, G - LAP + 2]]) await this.edge(1, side, a, b, this.night ? 'sheds' : 'flats', () => rest(0.6)); this.garage(); this.landmarks(); this.furniture(); await rest(0.62);
    const all = this.chunks.flatMap((c) => c.mason.lamps), lampsNear = (c: Chunk): Glow[] => { const p = roadOf(this.map, c.road), a = p.at((c.from + c.to) / 2); return all.filter((l) => Math.hypot(l.x - a.x, l.z - a.z) < CHUNK * 0.5 + 62); };
    for (let i = 0; i < this.chunks.length; i++) { const c = this.chunks[i]; c.group = c.mason.build(AIRS[this.map.mood], lampsNear(c), this.signs.material); c.group.visible = false; this.group.add(c.group); await rest(0.62 + 0.38 * (i / this.chunks.length)); } this.ready = true;
  }
  /** Only what the van could see from here. */
  show(road: number, s: number, prog: number, back = 34, front = this.night ? 158 : 168): void {
    const cuts = this.map.cuts; for (const c of this.chunks) {
      let on = false; if (c.road === 0) { on = c.to > prog - back && c.from < prog + front; if (road !== 0 && on) { const q = cuts[road - 1]; on = c.from < q.a + 42 || c.to > q.b - 46; } }
      else { const q = cuts[c.road - 1], L = q.path.length; if (road === c.road) on = c.to > s - back && c.from < s + front; else if (road === 0) on = (prog > q.a - front + 20 && prog < q.a + 40 && c.from < (q.gate && !this.help ? LAP + 62 : LAP + front * 0.7)) || (prog > q.b - 50 && prog < q.b + back && c.to > L - 110); }
      c.group!.visible = on;
    }
  }
  dispose(): void { this.signs.dispose(); forgetBlocks(); }

  // ---- finding room ----
  private static key(x: number, z: number): number { return (Math.floor(x / 1.5) + 4000) * 10000 + Math.floor(z / 1.5) + 4000; }
  private mark(p: Path): void { const f = { ...this.f }; for (let s = 0; s <= p.length; s += 1.2) { p.at(s, f); for (let d = -f.w + 0.5; d <= f.w - 0.5; d += 1.2) this.solid.add(City.key(f.x + Math.sin(f.h) * d, f.z + Math.cos(f.h) * d)); } }
  private free(x: number, z: number): boolean { return !this.solid.has(City.key(x, z)); }
  private chunkAt(road: number, s: number): Mason { const list = this.chunks.filter((c) => c.road === road); return (list.find((c) => s >= c.from && s < c.to) ?? list[list.length - 1]).mason; }
  /** Stand at a place beside the road, facing it. */
  private beside(road: number, s: number, d: number, fn: (m: Mason) => void, yaw = 0, lift = 0): void { const m = this.chunkAt(road, s), p = roadOf(this.map, road).spot(s, d); m.push(p.x, p.y + lift, p.z, p.h + (d > 0 ? Math.PI : 0) + yaw); fn(m); m.pop(); }

  /** Walk along one side putting up frontages that fit the curve and keep off the other roads. */
  private async edge(road: number, side: 1 | -1, from: number, to: number, kind: Edge, rest: () => Promise<void>): Promise<void> {
    if (kind === 'none') return; const path = roadOf(this.map, road), r = this.rng, f = { ...this.f }; let s = from + 0.1; const pt = (q: number, more = 0): { x: number; y: number; z: number } => { path.at(q, f); const d = side * (f.w + more); return { x: f.x + Math.sin(f.h) * d, y: f.y, z: f.z + Math.cos(f.h) * d }; };
    const back = kind === 'barrier' ? 9 : kind === 'park' ? 9 : kind === 'open' || kind === 'water' || kind === 'bridge' ? 0 : 0;
    while (s < to - 2) {
      await rest(); let W = kind === 'boxes' ? 8.5 : kind === 'sheds' || kind === 'factory' ? r.range(12, 18) : r.range(8.5, 14); W = Math.min(W, Math.max(5, to - s + 3)); const a = pt(s, back); let q = s + 2, b = pt(q, back); while (Math.hypot(b.x - a.x, b.z - a.z) < W && q < path.length - 0.5) { q += 0.4; b = pt(q, back); }
      const w = Math.hypot(b.x - a.x, b.z - a.z), mid = (s + q) / 2, c = pt(mid, back), ax = (a.x + b.x) / 2, az = (a.z + b.z) / 2, k = path.at(mid, f).k, hx = Math.sin(f.h) * side, hz = Math.cos(f.h) * side, bulge = Math.max(0, (c.x - ax) * hx + (c.z - az) * hz) + (Math.abs(k) > 0.004 ? 0.06 : 0);
      const ox = ax + hx * bulge, oz = az + hz * bulge, along: [number, number] = [(b.x - a.x) / w, (b.z - a.z) / w]; let out: [number, number] = [-along[1], along[0]]; if (out[0] * hx + out[1] * hz < 0) out = [-out[0], -out[1]]; const yaw = Math.atan2(-out[0], -out[1]);
      const fits = (D: number): boolean => { for (let u = -1; u <= 1; u += 0.25) for (const v of [0.12, 0.35, 0.6, 1]) if (!this.free(ox + along[0] * u * w * 0.49 + out[0] * D * v, oz + along[1] * u * w * 0.49 + out[1] * D * v)) return false; return true; };
      if (road === 0 && this.atMouth(mid, side, w)) { s = q; continue; } const m = this.chunkAt(road, mid), y = Math.min(a.y, b.y, c.y); let D = kind === 'sheds' || kind === 'factory' ? 13 : 9; while (D > 3 && !fits(D)) D -= 1.5;
      if (D > 3 || kind === 'water' || kind === 'bridge' || kind === 'open' || kind === 'barrier') { m.push(ox, y + 0.14, oz, yaw); this.front(m, kind, w, D, mid, side, road); m.pop(); } else if (fits(0.8)) { m.push(ox, y + 0.14, oz, yaw); m.box('brick', w, 3.4, 0.5, [0, 0, -0.25], this.night ? '#6a5a9a' : '#d98a78', FIN.matte, { skip: 'b' }); m.box('plaster', w, 0.25, 0.8, [0, 3.4, -0.25], P.paper, FIN.matte); m.pop(); }
      s = q;
    }
  }
  /** No buildings across the mouth of a way through. */
  private atMouth(s: number, side: number, w: number): boolean {
    const M = this.map.main, hole = (c: (typeof this.map.cuts)[number], at: number, dir: number): boolean => { for (const o of [-0.5, 0, 0.5]) { const q = s + o * w, u = (q - at) * dir; if (u < 3 || u > 46) continue; const f = M.at(q), d = side * f.w, e = c.path.project(f.x + Math.sin(f.h) * d, f.z + Math.cos(f.h) * d, dir > 0 ? LAP + u : c.path.length - LAP - u, 30); if (Math.abs(e.d) < c.w + 0.4) return true; } return false; };
    return this.map.cuts.some((c, i) => side === -mouthSide(this.map, i) && (hole(c, c.a, 1) || hole(c, c.b, -1)));
  }

  private front(m: Mason, kind: Edge, w: number, D: number, s: number, side: 1 | -1, road: number): void {
    const r = this.rng, L = this.look, night = this.night; switch (kind) {
      case 'shops': house(m, w, D, L); break; case 'flats': house(m, w, D, L, { shop: r.chance(0.35), floors: r.int(2, 4) }); break; case 'neon': house(m, w, D, L, { floors: r.int(2, 4), giant: r.chance(0.5) }); break;
      case 'plaza': case 'wedding': house(m, w, D, L, { floors: r.int(3, 4), giant: r.chance(0.5) }); break; case 'boxes': containers(m, w, L); break; case 'sheds': if (r.chance(0.55)) shed(m, w, D, L); else house(m, w, D, L, { floors: r.int(1, 3) }); break;
      case 'park': m.box('toy', w, 1.0, 0.8, [0, 0, 8.6], '#4f9a68', FIN.matte, { cut: 0.15 }); m.quad('concrete', [-w / 2 - 1, 0.02, 8.4], [w / 2 + 1, 0.02, 8.4], [w / 2 + 1, 0.02, 0], [-w / 2 - 1, 0.02, 0], '#7fb26a'); m.push(r.range(-w / 3, w / 3), 0, r.range(4, 7)); tree(m, r, r.range(1, 1.5), night); m.pop(); m.push(r.range(-w / 3, w / 3), 0, r.range(1, 3)); tree(m, r, r.range(0.8, 1.2), night); m.pop(); if (D > 4) house(m, w, D, L, { floors: r.int(1, 3), shop: false }); break;
      case 'barrier': { const k = 9; for (let i = 0, n = Math.round(w / 2.2); i < n; i++) m.box('concrete', w / n - 0.06, 0.95, 0.5, [-w / 2 + (i + 0.5) * (w / n), 0, k - 0.3], i % 2 ? P.glaze : P.cream, FIN.matte, { cut: 0.08, skip: 'b' }); m.quad('concrete', [-w / 2 - 2, -0.1, k - 0.5], [w / 2 + 2, -0.1, k - 0.5], [w / 2 + 2, -0.5, 0], [-w / 2 - 2, -0.5, 0], '#5a5590'); if (D > 5) { const fl = r.int(2, 5); m.push(0, -1, 0); house(m, w, D, L, { floors: fl, giant: r.chance(0.5) }); m.pop(); } if (r.chance(0.35)) { m.push(0, 0, 5); billboard(m, L, r.int(0, 3), 5, 2.4); m.pop(); } break; }
      case 'water': { const land = this.map.id === 1 && side < 0 && s < this.map.main.zone('pier').from; if (land) { if (r.chance(0.5)) containers(m, w, L); else shed(m, w, D > 6 ? D : 7, L); break; } this.quayside(m, w, r); break; }
      case 'bridge': { m.box('plaster', w, 1.0, 0.5, [0, 0, -0.25], P.cream, FIN.matte, { cut: 0.08, skip: 'b' }); for (let i = 0, n = Math.round(w / 3); i < n; i++) m.stamp(donut(0.6, P.glaze, 10, 0), [-w / 2 + (i + 0.5) * (w / n), 1.35, -0.25], 1); m.push(0, 0, 0); this.sea(m, w); m.pop(); break; }
      case 'open': { const over = s - this.map.main.zone('over').from; if (over < 44) { m.box('plaster', w, 0.9, 0.5, [0, 0, -0.25], P.cream, FIN.matte, { cut: 0.08, skip: 'b' }); this.sea(m, w); } else house(m, w, Math.max(4, D), L, { floors: r.int(2, 4) }); break; }
      case 'factory': { const H = 9; m.box('panel', w, H, 2, [0, 0, -1], r.pick(['#7a4a9a', '#4a5ab0', '#9a4a80']), FIN.matte, { rows: 2, skip: 'b' }); for (const y of [2.2, 5.4]) { const c = y < 3 ? P.glaze : P.mustard; m.rod('toy', [-w / 2, y, 0.5], [w / 2, y, 0.5], 0.28, c, FIN.gloss, 8); m.box('toy', 0.2, 0.8, 0.8, [0, y - 0.4, 0.45], P.ink, FIN.steel); } for (let i = 0; i < 3; i++) { m.box('toy', 2.2, 1.5, 0.1, [-w / 3 + (i * w) / 3, 6.3, 0.03], ['#ff9ac0', '#8fe0e0', '#ffd98a'][i], [0.5, 0, 1.5], { skip: 'kb' }); } if (r.chance(0.6)) m.sign(5.6, 1.4, [0, 3.95, 0.08], L.signs.shop(5), 1.2); else m.sign(3.2, 3.2, [0, 3.6, 0.2], L.signs.poster(r.int(0, 3)), 1); m.lamp([0, 6, 3], P.glaze, 2.6, 13); break; }
      case 'vats': { if (r.chance(0.6)) shed(m, w, Math.max(7, D), L); else { m.box('panel', w, 7, 3, [0, 0, -1.5], '#5a4a9a', FIN.matte, { rows: 2, skip: 'b' }); for (const x of [-w / 4, w / 4]) { m.post('toy', 1.7, 1.7, 8.5, [x, 0, 0.2], P.steel, FIN.steel, 14); m.post('toy', 0.2, 1.75, 1.2, [x, 8.5, 0.2], P.glaze, FIN.gloss, 14); m.post('toy', 1.74, 1.74, 0.4, [x, 3, 0.2], P.mustard, FIN.brass, 14, false); } } break; }
      default: break;
    } void road;
  }
  private sea(m: Mason, w: number): void { m.quad('glazed', [-w / 2 - 6, -4.2, 0], [w / 2 + 6, -4.2, 0], [w / 2 + 6, -4.2, -130], [-w / 2 - 6, -4.2, -130], this.night ? '#2f4a9a' : '#d98fa0'); const r = this.rng, glint = this.night ? '#8fa8ff' : '#ffe0a8'; for (let i = 0; i < 9; i++) { const x = r.range(-w / 2, w / 2), z = -r.range(4, 90), l = r.range(1, 3.4); m.quad('toy', [x - l, -4.12, z + 0.1], [x + l, -4.12, z + 0.1], [x + l * 0.7, -4.12, z - 0.16], [x - l * 0.7, -4.12, z - 0.16], glint, [0.4, 0, 0.9], 1, 1.6); }
    if (!this.night && r.chance(0.55)) { const c = r.pick([P.glaze, P.cream, P.teal, P.mustard]); m.push(r.range(-w / 3, w / 3), -4.1, -r.range(12, 46), r.range(-0.7, 0.7)); m.box('toy', 4.6, 0.9, 1.7, [0, 0, 0], c, FIN.vinyl, { cut: 0.35 }); m.post('toy', 0.05, 0.08, 6, [0.2, 0.8, 0], P.cocoa, FIN.matte, 5); for (const s of [1, -1]) { m.tri('toy', [0.35, 1.3, s * 0.02], [s > 0 ? 2.6 : 0.35, s > 0 ? 1.3 : 6.4, s * 0.02], [s > 0 ? 0.35 : 2.6, s > 0 ? 6.4 : 1.3, s * 0.02], P.white, FIN.cloth, 1.5); m.tri('toy', [s > 0 ? -2 : 0.05, 1.3, s * 0.02], [s > 0 ? 0.05 : -2, 1.3, s * 0.02], [0.05, 5.4, s * 0.02], c === P.cream ? P.glaze : P.blush, FIN.cloth, 1.5); } m.pop(); } m.quad('plaster', [-w / 2 - 0.5, -4.3, -0.5], [w / 2 + 0.5, -4.3, -0.5], [w / 2 + 0.5, 0.1, -0.5], [-w / 2 - 0.5, 0.1, -0.5], '#a8788a'); }
  private quayside(m: Mason, w: number, r: Rng): void {
    m.box('concrete', w, 0.35, 0.9, [0, 0, -0.45], P.mustard, FIN.matte, { cut: 0.06, skip: 'b' }); for (let x = -w / 2 + 1; x < w / 2; x += 3) { m.post('toy', 0.24, 0.16, 0.6, [x, 0.3, -0.4], P.ink, FIN.steel, 8); } m.rod('toy', [-w / 2, 1.05, -0.15], [w / 2, 1.05, -0.15], 0.05, P.cream, FIN.vinyl); this.sea(m, w);
    if (r.chance(0.34)) { const c = r.pick([P.tomato, P.teal, P.glaze]), z = -r.range(13, 24), l = 15; m.push(0, -4, z, r.range(-0.15, 0.15)); m.box('toy', l, 4, 5, [0, 0, 0], c, FIN.vinyl, { cut: 0.9 }); m.box('toy', l * 0.96, 0.5, 4.8, [0, 4, 0], P.cream, FIN.vinyl, { cut: 0.1 }); m.box('toy', 5, 3, 3.6, [-3.6, 4.5, 0], P.white, FIN.vinyl, { cut: 0.2 }); m.post('toy', 0.8, 0.9, 2.8, [-3.6, 7.5, 0], P.glaze, FIN.vinyl, 12); for (let i = 0; i < 6; i++) m.stamp(glowBulb(), [-6 + i * 2.2, 2.6, 2.56], 2, 0, '#ffd28a'); for (let i = 0; i < 3; i++) m.stamp(glowBulb(), [-5 + i * 1.4, 6.2, 1.9], 2.4, 0, '#ffd28a'); m.pop(); m.lamp([0, 2, z + 5], '#ffc07a', 2, 14); }
  }

  // ---- tarmac ----
  private flat(road: number, s: number, side: number): boolean { if (road) return false; return this.map.cuts.some((c, i) => { const out = -mouthSide(this.map, i); return side === out && ((s > c.a + 2 && s < c.a + 34) || (s > c.b - 34 && s < c.b - 2)); }); }
  /** Nothing but sea past the kerb here. */
  private wet(road: number, s: number, side: number): boolean { if (road) return false; const M = this.map.main, over = M.zone('over').from; if (!this.night) return s > M.zone('bridge').from - 1 && s < over + 46; const q = M.zone('quay'); return s > M.zone('pier').from + 4 || (side > 0 && s > q.from && s < q.to); }
  private ground(c: Chunk): void {
    const p = roadOf(this.map, c.road), m = c.mason, f = { ...this.f }, n = this.night, tar = n ? '#6f6894' : '#948a9c', slab = n ? '#7a74b4' : '#e6cbb8', kerb = n ? '#a8a0d8' : '#fff0dc', earth = n ? '#3a3a72' : '#c98a78', cut = c.road > 0, gate = cut && this.map.cuts[c.road - 1].gate, rows: V3[][] = [], L = p.length;
    const from = cut ? Math.max(c.from, LAP) : c.from, to = cut ? Math.min(c.to, L - LAP) : c.to; if (to <= from) return; const curvy = (s: number) => Math.abs(p.at(s, f).k) > 0.002, col: string[] = [], sh: number[] = []; const lay = (rs: V3[][]) => { if (rs.length > 1) m.sheet('concrete', rs, col, sh); };
    const inside = (s: number) => gate && s > GATE_AT - 1 && s < L - GATE_AT + 1, drop = cut ? -0.03 : 0, cols = [-1, -0.5, 0, 0.5, 1]; for (const k of cols) { col.push(tar); sh.push(Math.abs(k) === 1 ? 0.86 : 1); }
    const step = (s: number): number => (n ? 2 : curvy(s) ? 2 : 4); const marks: number[] = []; for (let s = from; s < to; s += step(s)) marks.push(s); marks.push(to);
    for (const s of marks) { p.at(s, f); rows.push(cols.map((k): V3 => { const d = k * f.road; return [f.x + Math.sin(f.h) * d, f.y + drop, f.z + Math.cos(f.h) * d]; })); } lay(rows);
    const front = cut ? (gate ? GATE_AT : LAP + 38) : 0; for (const side of [-1, 1]) { const rs: V3[][] = []; for (const s of marks) { if (cut && (s < front - 1 || s > L - front + 1)) continue; p.at(s, f); const low = this.flat(c.road, s, side) ? 0.005 : 0.14, D = [f.road, f.road + 0.02, f.road + 0.32, f.road + 0.34, f.w - 1.6, f.w + 0.4, f.w + (this.wet(c.road, s, side) ? 0.5 : cut ? 2 : 30)], Y = [0, low, low, low, low, low, low < 0.1 ? -0.05 : -0.5]; const row = D.map((d, i): V3 => [f.x + Math.sin(f.h) * d * side, f.y + Y[i] + drop, f.z + Math.cos(f.h) * d * side]); rs.push(side > 0 ? row : row.reverse()); } const cs = [kerb, kerb, kerb, slab, slab, slab, earth], ss = [0.6, 0.9, 1, 1, 0.94, 0.55, 0.7]; if (side < 0) { cs.reverse(); ss.reverse(); } if (rs.length > 1) m.sheet('concrete', rs, cs, ss); }
    // paint
    const line = (s: number, d: number, len: number, w: number, color: string = P.cream): void => { const a = p.spot(s, d - w / 2), b = p.spot(s, d + w / 2), e = p.spot(s + len, d + w / 2), g = p.spot(s + len, d - w / 2), y = 0.02 + drop; m.quad('toy', [a.x, a.y + y, a.z], [b.x, b.y + y, b.z], [e.x, e.y + y, e.z], [g.x, g.y + y, g.z], color, FIN.matte, 1, 1.9); };
    if (inside(from + 5) || inside(to - 5)) { for (let s = Math.max(from, GATE_AT); s < Math.min(to, L - GATE_AT); s += 2) for (let k = -3; k <= 3; k++) if ((Math.round(s / 2) + k) % 2 === 0) line(s, k * 2, 2, 2, n ? '#b06ab0' : P.blush); }
    else for (let s = Math.ceil(from / 6) * 6; s < to - 3; s += 6) { p.at(s, f); line(s, 0, 3, 0.2, n ? P.lemon : P.cream); if (f.road > 9.5) for (const q of [-1, 1]) line(s, q * f.road * 0.5, 3, 0.16); for (const q of [-1, 1]) { line(s, q * (f.road - 0.42), 3.05, 0.13, n ? P.glaze : P.lemon); line(s + 3, q * (f.road - 0.42), 3.05, 0.13, n ? P.glaze : P.lemon); } }
    if (!cut) for (const z of this.map.main.zones) { if (z.to - z.from < 50 || !['market', 'cafes', 'after', 'rejoin', 'finale', 'gate.long', 'neon', 'containers', 'quay', 'alley.long', 'pier'].includes(z.tag)) continue; const s = z.from + 6; if (s < from || s > to - 3) continue; p.at(s, f); for (let d = -f.road + 1; d < f.road - 0.4; d += 1.3) line(s, d, 3, 0.72); }
  }
  /** Lamps, strings of bulbs, closed side streets. */
  private furniture(): void {
    const M = this.map.main, skip = new Set(['bridge', 'factory', 'over']); for (const z of M.zones) { if (skip.has(z.tag)) continue; for (let s = z.from + 5, i = 0; s < z.to; s += this.night ? 21 : 24, i++) { const side = i % 2 ? 1 : -1, f = M.at(s); if (this.flat(0, s, side)) continue; this.beside(0, s, side * (f.road + 0.75), (m) => { m.push(0, 0.12, 0, 0); streetLamp(m, this.look, z.tag === 'neon' ? '#ffb0d0' : undefined); m.pop(); }); } }
    const lines: Array<[string, number, boolean]> = this.night ? [['neon', 13, false], ['pier', 20, false], ['quay', 30, false], ['bendA', 16, true]] : [['market', 12, true], ['cafes', 12, false], ['wedding', 11, true], ['finale', 17, false], ['gate.long', 18, true], ['bendA', 15, false], ['approach', 24, true]];
    for (const [tag, gap, flags] of lines) { const z = M.zone(tag); for (let s = z.from + 8, i = 0; s < z.to; s += gap, i++) { const f = M.at(s), a = M.spot(s, -f.w + 0.2), b = M.spot(s + (i % 2 ? 3 : -3), f.w - 0.2), y = f.y + 7.4, m = this.chunkAt(0, s); if (tag === 'pier' || tag === 'quay') for (const q of [a, b]) { m.push(q.x, q.y, q.z); m.post('toy', 0.07, 0.12, 7.6, [0, 0, 0], P.cream, FIN.vinyl, 6); m.pop(); } festoon(m, [a.x, y, a.z], [b.x, y, b.z], this.look, flags && i % 2 === 0); } }
    const c2 = this.map.cuts[1].path; for (let s = LAP + 40; s < c2.length - LAP - 20; s += 11) { const a = c2.spot(s, -6.4), b = c2.spot(s + 2, 6.4); festoon(this.chunkAt(2, s), [a.x, a.y + 6.6, a.z], [b.x, b.y + 6.6, b.z], this.look, s % 2 > 1); }
  }

  // ---- the way through ----
  private sign(m: Mason, i: number, w: number, at: V3, light = 1): void { m.box('toy', w + 0.24, w / 3 + 0.24, 0.16, [at[0], at[1] - w / 6 - 0.12, at[2] - 0.1], P.ink, FIN.vinyl, { cut: 0.04 }); m.sign(w, w / 3, at, this.signs.road(i), light); }
  /** What you see of a cut from the road: a gatehouse, or an archway full of washing. */
  private cutFronts(): void {
    this.map.cuts.forEach((c, i) => { const L = c.path.length, road = i + 1; for (const [s, turn, far] of [[c.gate ? GATE_AT : LAP + 38, 0, false], [L - (c.gate ? GATE_AT : LAP + 38), Math.PI, true]] as const) { const p = c.path.spot(s, 0), m = this.chunkAt(road, s + (far ? -1 : 1)); m.push(p.x, p.y, p.z, p.h - Math.PI / 2 + turn); if (c.gate) this.gatehouse(m, far); else this.arch(m, c.w); m.pop(); } });
  }
  private gatehouse(m: Mason, far: boolean): void {
    const n = this.night, wall = n ? '#8a4a8a' : '#e8806a', W = 7.4, H = 9.5; for (const s of [-1, 1]) { m.box('brick', 6.6, H, 4, [s * (W + 3.3), 0, -2], wall, FIN.matte, { rows: 3, skip: 'b' }); m.box('plaster', 7, 0.5, 4.6, [s * (W + 3.3), H, -2], P.cream, FIN.matte, { cut: 0.1 }); m.box('plaster', 1.1, 6.6, 1.0, [s * (W + 0.3), 0, 0.1], P.ink, FIN.matte, { cut: 0.1, skip: 'b' }); for (let y = 0; y < 6; y++) m.box('toy', 1.14, 0.55, 1.04, [s * (W + 0.3), 0.2 + y * 1.08, 0.1], P.mustard, FIN.vinyl, { skip: 'btk' }); m.box('toy', 2.2, 2.2, 0.1, [s * (W + 3.5), 3.6, 0.03], P.cream, FIN.matte, { skip: 'kb' }); m.quad('toy', [s * (W + 3.5) - 0.9, 3.8, 0.1], [s * (W + 3.5) + 0.9, 3.8, 0.1], [s * (W + 3.5) + 0.9, 5.6, 0.1], [s * (W + 3.5) - 0.9, 5.6, 0.1], '#ffcf86', [0.6, 0, 0.9]); m.stamp(donut(1.1, P.glaze, 18, 12), [s * (W + 3.3), H + 1.1, -1.6], 1, 0); }
    m.box('brick', W * 2, H - 6.1, 4, [0, 6.1, -2], wall, FIN.matte, { skip: '' }); m.box('plaster', W * 2 + 2.4, 0.7, 1.4, [0, 5.9, 0.2], P.ink, FIN.matte, { cut: 0.1 }); for (let i = 0; i < 9; i++) m.box('toy', 0.9, 0.72, 1.44, [-7.2 + i * 1.8, 5.89, 0.2], P.mustard, FIN.vinyl, { skip: 'k' });
    if (!far) { // you cannot miss it
      m.push(0, H + 0.3, 0); for (const s of [-1, 1]) m.post('toy', 0.16, 0.16, 2, [s * 4.5, -0.5, -0.4], P.ink, FIN.steel, 6, false); m.box('toy', 15.4, 4.7, 0.4, [0, 0.8, -0.25], P.ink, FIN.vinyl, { cut: 0.12 }); m.sign(13, 4.33, [0, 3.15, -0.02], this.signs.road(3), 1.35); m.tri('toy', [-3.1, 0.8, 0], [0, -2.5, 0.1], [3.1, 0.8, 0], P.mustard, [0.5, 0, 1.6], 1); for (let i = 0; i < 15; i++) for (const y of [0.88, 5.35]) m.stamp(glowBulb(), [-7.35 + i * 1.05, y, 0.06], 1.1, 0, i % 2 ? '#ffd06a' : '#ff8fb8'); m.pop(); m.lamp([0, 8, 5], P.mustard, n ? 7 : 2.4, 20); this.sign(m, 4, 4.4, [0, 7.4, 0.24], 1.1);
    } else this.sign(m, 4, 4.4, [0, 7.4, 0.24], 1);
  }
  private arch(m: Mason, w: number): void { for (const k of [-1, 1]) { m.push(k * (w + 7.2), 0, -1.2); house(m, 11.4, 9, this.look, { floors: this.rng.int(2, 3) }); m.pop(); } const c = this.night ? '#5a5ab0' : '#f0b070'; for (const s of [-1, 1]) { m.box('plaster', 1.5, 7.2, 1.5, [s * (w + 0.75), 0, -0.75], c, FIN.matte, { cut: 0.15, skip: 'b', rows: 2 }); m.stamp(donut(0.6, P.glaze, 14, 8), [s * (w + 0.75), 8.9, -0.75], 1); } m.box('plaster', w * 2 + 3.2, 1.5, 1.3, [0, 7.0, -0.75], c, FIN.matte, { cut: 0.15 }); m.sign(6.6, 2.2, [0, 7.75, 0.0], this.signs.road(7), this.night ? 1.25 : 1); m.lamp([0, 6, 2], '#ffc98a', this.night ? 4 : 1, 12); }
  /** The secret garage. Nobody knows why Glaze needs these. */
  private garage(): void {
    const c = this.map.cuts[0], p = c.path, L = p.length, w = 7.35, H = 7, n = this.night, stripe = n ? [P.plum, P.rose] : [P.teal, '#1fb3a8']; for (let s = GATE_AT + 3.9, i = 0; s < L - GATE_AT - 3; s += 6, i++) {
      const len = Math.min(6, L - GATE_AT - 3.9 - s); if (len < 1) break; const q = p.spot(s + len / 2, 0), m = this.chunkAt(1, s + 0.1); m.ao = (y) => 0.62 + 0.38 * Math.min(1, y / 4); m.push(q.x, q.y, q.z, q.h);
      for (const k of [-1, 1]) { const z = k * w, a: V3 = [-len / 2, 0, z], b: V3 = [len / 2, 0, z], e: V3 = [len / 2, H, z], g: V3 = [-len / 2, H, z]; if (k < 0) m.quad('plaster', a, b, e, g, stripe[i % 2], FIN.matte, 3); else m.quad('plaster', b, a, g, e, stripe[i % 2], FIN.matte, 3); m.box('toy', len, 0.12, 0.1, [0, 2.1, z - k * 0.1], P.mustard, FIN.brass); m.box('plaster', 0.6, H, 0.5, [-len / 2, 0, z - k * 0.2], P.cream, FIN.matte, { cut: 0.08 }); if (i % 2) { m.push(0, 0, z - k * 0.12, k > 0 ? Math.PI : 0); m.box('toy', 3.3, 3.3, 0.1, [0, 2.7, -0.02], P.mustard, FIN.brass); m.sign(3, 3, [0, 4.35, 0.06], this.signs.poster(i % 4), 1.15); m.pop(); m.lamp([0, 5.5, z - k * 2], '#ffdba0', 3.2, 9); } }
      m.quad('plaster', [-len / 2, H, w], [-len / 2, H, -w], [len / 2, H, -w], [len / 2, H, w], n ? '#4a2f70' : '#f7d9b8'); m.box('plaster', 0.6, 0.6, w * 2, [-len / 2, H - 0.6, 0], P.cream, FIN.matte, { cut: 0.08 }); for (const k of [-1, 1]) m.box('toy', len * 0.8, 0.12, 0.4, [0, H - 0.2, k * 3], i % 2 ? '#ffe0a0' : P.blush, [0.5, 0, 2.1]); m.lamp([0, H - 1, 0], i % 2 ? '#ffe0a8' : '#ffa8c8', 4.6, 12);
      if (i % 3 === 1) { m.stamp(giantAt(7), [0, H - 3.1, 0], [0.55, 0.55, 0.55]); m.rod('toy', [0, H, 0], [0, H - 1.5, 0], 0.03, P.ink); } m.pop();
    }
  }

  // ---- places worth looking at ----
  private landmarks(): void {
    const M = this.map.main, r = this.rng, L = this.look; if (!this.night) {
      this.beside(0, 0, 0, (m) => { m.push(0, 0, -30); m.quad('concrete', [-46, -0.06, 46], [46, -0.06, 46], [46, -0.06, -4], [-46, -0.06, -4], '#e6cbb8'); this.tower(m, 1); m.pop(); }, Math.PI / 2); for (const s of [22, 40, 58]) for (const k of [-1, 1]) this.beside(0, s, k * 11.5, (m) => { m.box('plaster', 2.2, 0.8, 2.2, [0, 0.1, 0], P.cream, FIN.matte, { cut: 0.12, skip: 'b' }); tree(m, r, 0.8); });
      // billboards where the road turns away from you
      for (const [tag, k] of [['first', 0.35], ['second', 0.35], ['climb', 0.3], ['parkIn', 0.35], ['last', 0.35]] as const) { const s = M.mid(tag, k), f = M.at(s); this.beside(0, s, -Math.sign(f.k) * (f.w - 0.1), (m) => billboard(m, L, r.int(0, 3), 5.6, 4.6)); }
      const chapel = M.mid('wedding', 0.7), F = M.at(chapel); this.beside(0, chapel, F.w - 0.1, (m) => { m.box('plaster', 7, 9, 2.4, [0, 0, 0.2], P.white, FIN.matte, { cut: 0.1, rows: 3, skip: 'b' }); m.box('plaster', 3, 15, 3, [0, 0, 0.3], P.white, FIN.matte, { cut: 0.12, rows: 4, skip: 'b' }); m.post('plaster', 0.05, 2.1, 5, [0, 15, 0.3], P.glaze, FIN.matte, 4); m.box('toy', 2, 3.6, 0.2, [0, 0, 1.82], P.rose, FIN.vinyl, { cut: 0.05 }); m.quad('toy', [-0.8, 9, 1.84], [0.8, 9, 1.84], [0.8, 11.6, 1.84], [-0.8, 11.6, 1.84], '#ffd890', [0.5, 0, 1.2]); this.sign(m, 10, 5.4, [0, 6.6, 1.95]); });
      const br = M.zone('bridge'); for (const s of [br.from + 4, br.to - 4]) for (const k of [-1, 1]) this.beside(0, s, k * 8.6, (m) => { m.box('plaster', 2.4, 13, 2.4, [0, -4, -0.6], '#f0b0a0', FIN.matte, { cut: 0.2, rows: 3 }); m.post('plaster', 0.1, 1.8, 2.6, [0, 9, -0.6], P.teal, FIN.matte, 8); m.stamp(donut(1, P.glaze, 16, 10), [0, 7, 0.72], 1); }); this.beside(0, br.from - 2, 0, (m) => { m.box('toy', 17, 0.5, 0.6, [0, 8.2, 0], P.cream, FIN.vinyl, { cut: 0.1 }); this.sign(m, 11, 6.5, [0, 7.0, 0.4]); }, -Math.PI / 2);
      for (let s = br.from + 10; s < br.to - 4; s += 8) for (const k of [-1, 1]) this.beside(0, s, k * 7.7, (m) => { m.post('toy', 0.06, 0.1, 3.4, [0, 0.1, 0], P.teal, FIN.vinyl, 6); m.stamp(glowBulb(), [0, 3.7, 0], 1.8, 0, '#ffe0a0'); });
    } else {
      for (const [tag, k, i] of [['slip', 0.72, 0], ['ring', 0.25, 1], ['ring', 0.8, 2]] as const) { const s = M.mid(tag, k), f = M.at(s); this.beside(0, s, 0, (m) => { for (const q of [-1, 1]) m.post('toy', 0.2, 0.28, 8.2, [q * (f.w - 0.6), 0, 0], P.slate, FIN.steel, 8); m.box('toy', f.w * 2, 0.5, 0.5, [0, 7.9, 0], P.slate, FIN.steel, { cut: 0.06 }); this.sign(m, i, 7.4, [-4.1, 7.9, 0.5], 1.3); this.sign(m, i === 1 ? 8 : 5, 6, [4.6, 7.9, 0.5], 1.3); m.lamp([0, 6.5, 2], '#ffe0b0', 3, 14); }, -Math.PI / 2); }
      for (const [tag, k, q] of [['containers', 0.5, 30], ['quay', 0.3, -32], ['quay', 0.9, 30], ['pier', 0.5, 34]] as const) this.beside(0, M.mid(tag, k), q, (m) => crane(m, tag === 'quay' ? P.tomato : P.mustard), 0, -1);
      const z = M.zone('factory'); for (let s = z.from + 4, i = 0; s < z.to; s += 11, i++) { const f = M.at(s); this.beside(0, s, 0, (m) => { m.box('toy', f.w * 2 + 1, 0.7, 0.5, [0, 8.6, 0], P.ink, FIN.steel, { cut: 0.08 }); m.box('toy', f.w * 1.5, 0.14, 0.3, [0, 8.4, 0.1], i % 2 ? P.glaze : P.lemon, [0.5, 0, 2.2]); for (let k = -4; k <= 4; k++) m.rod('toy', [k * 2.3, 9.2, 0], [(k + 0.5) * 2.3, 10.6, 0], 0.08, P.ink, FIN.steel, 3); m.lamp([0, 7.6, 0], i % 2 ? P.glaze : '#ffe0a0', 5, 15); }, -Math.PI / 2); for (const d of [-4.6, 4.6]) this.beside(0, s, d, (m) => { m.box('toy', 11.1, 0.16, 1.3, [0, 6.5, 0], P.slate, FIN.steel); for (const e of [-3.6, 0, 3.6]) m.stamp(donut(0.8, [P.glaze, P.cocoa, P.lemon][(i + Math.round(e)) % 3] ?? P.glaze, 14, 10), [e, 7.0, 0], 1); }); }
      for (const [tag, k] of [['first', 0.35], ['second', 0.35], ['yardIn', 0.35], ['neonIn', 0.35], ['last', 0.35]] as const) { const s = M.mid(tag, k), f = M.at(s); this.beside(0, s, -Math.sign(f.k) * (f.w - 0.1), (m) => billboard(m, L, r.int(0, 3), 5.6, 3.6)); }
      const end = M.zone('over'); this.beside(0, end.from + 60, 42, (m) => this.wheel(m), Math.PI / 2, -3);
    }
    // the perfect parking space, by the good Wi-Fi
    const o = this.parking(); { const m = this.chunkAt(0, o.s), p = M.spot(o.s, o.d); m.push(p.x, p.y + 0.14, p.z, p.h); const k = o.side; for (const x of [-3.1, 3.1]) m.quad('toy', [x - 0.09, 0.02, -1.4], [x + 0.09, 0.02, -1.4], [x + 0.09, 0.02, 1.4], [x - 0.09, 0.02, 1.4], P.cream, FIN.matte, 1, 1.9); m.quad('toy', [-3.1, 0.02, k * 1.35 - 0.09], [3.1, 0.02, k * 1.35 - 0.09], [3.1, 0.02, k * 1.35 + 0.09], [-3.1, 0.02, k * 1.35 + 0.09], P.cream, FIN.matte, 1, 1.9); m.post('toy', 0.1, 0.14, 5.2, [0, 0, k * 2.5], P.teal, FIN.vinyl, 8); m.push(0, 0, k * 2.5, k > 0 ? Math.PI : 0); this.sign(m, 6, 4.6, [0, 5.4, 0.24], 1.4); for (const [q, a] of [[0.5, 1.5], [1, 1.5], [1.5, 1.5]]) { const g = new THREE.TorusGeometry(q, 0.11, 6, 14, a); g.rotateZ(Math.PI / 2 - a / 2); m.stamp(withFin(g, P.mint), [0, 6.5, 0.1]); } m.pop(); m.lamp([0, 4, k * 0.4], P.mint, this.night ? 7 : 2, 14); m.pop(); }
  }
  /** Where the winning van ends up. */
  parking(): { s: number; d: number; side: 1 | -1 } { const M = this.map.main, s = M.zone('over').from + 62, f = M.at(s); return { s, d: f.road + 1.6, side: 1 }; }
  /** Glaze Tower. The building everyone is leaving in a hurry. Faces +z. */
  tower(m: Mason, k = 1): void {
    const a = '#f2a0b0', b = P.cream; let y = 0; const tiers: Array<[number, number]> = [[30, 16], [23, 22], [16, 24], [10, 14]]; for (const [w, h] of tiers) { m.box('plaster', w * k, h * k, w * k * 0.8, [0, y, 0], a, FIN.matte, { cut: 0.6, rows: 3, skip: y ? 'b' : 'b' }); m.box('plaster', w * k + 1, 1, w * k * 0.8 + 1, [0, y + h * k - 0.5, 0], b, FIN.matte, { cut: 0.2 }); const n = Math.round(w / 2.4); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 2.3 * k; m.box('plaster', 0.5, h * k - 1, 0.7, [x + 1.15, y, w * k * 0.4 + 0.1], b, FIN.matte, { skip: 'kb' }); for (let q = 1; q < h / 3.2; q++) m.quad('toy', [x - 0.7, y + q * 3.1, w * k * 0.4 + 0.06], [x + 0.7, y + q * 3.1, w * k * 0.4 + 0.06], [x + 0.7, y + q * 3.1 + 2, w * k * 0.4 + 0.06], [x - 0.7, y + q * 3.1 + 2, w * k * 0.4 + 0.06], (i * 7 + q * 3) % 4 ? '#ffd28a' : '#5a68a8', (i * 7 + q * 3) % 4 ? [0.6, 0, 1] : FIN.gloss); } y += h * k; }
    m.stamp(giantAt(7), [0, y + 0.5, 0], 4.2 * k); const z = 12 * k; for (const s of [-1, 1]) { m.box('plaster', 2.2, 8.4, 2.6, [s * 7.4, 0, z + 0.9], b, FIN.matte, { cut: 0.2, rows: 2, skip: 'b' }); m.stamp(donut(1.1, P.glaze, 18, 12), [s * 7.4, 9.6, z + 1.2], 1); for (let i = 0; i < 2; i++) m.box('toy', 0.12, 6.2, 0.16, [s * (1.7 + i * 2.4), 0.4, z + 0.3], P.mustard, FIN.brass); } m.box('toy', 12.4, 6.6, 0.2, [0, 0.3, z + 0.1], '#ffc27a', [0.5, 0, 0.75]); m.box('toy', 17.4, 1.1, 3.4, [0, 7.2, z + 1.2], P.rose, FIN.vinyl, { cut: 0.2 }); for (let i = 0; i < 17; i++) m.stamp(glowBulb(), [-8 + i, 7.75, z + 2.95], 1.2, 0, '#ffe2a8'); for (let i = 0; i < 4; i++) m.box('plaster', 15 + i * 1.2, 0.24, 1.2, [0, 0.72 - i * 0.24, z + 1.6 + i * 0.7], b, FIN.matte); m.box('toy', 4, 0.06, 13, [0, 0.03, z + 8.6], P.rose, FIN.cloth); m.sign(7, 7, [0, 12, 12.6 * k], this.signs.poster(0), 1);
  }
  private wheel(m: Mason): void { const R = 15, cs = [P.glaze, P.mint, P.lemon, P.sky]; for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283, b = ((i + 1) / 20) * 6.283, q = (t: number, r: number): V3 => [Math.cos(t) * r, 18 + Math.sin(t) * r, 0]; m.rod('toy', q(a, R), q(b, R), 0.22, cs[i % 4], [0.5, 0, 1.9], 4); if (i % 2) { m.rod('toy', [0, 18, 0], q(a, R), 0.08, P.cream, FIN.steel, 3); m.stamp(donut(1, cs[(i >> 1) % 4], 12, 0), [q(a, R)[0], q(a, R)[1] - 1.6, 0], 1); } } for (const s of [-1, 1]) m.rod('toy', [s * 7, 0, 0], [0, 18, 0], 0.4, P.cream, FIN.steel, 6); m.stamp(giantAt(7), [0, 16.2, 0.3], 1.2); }
}
const withFin = (g: THREE.BufferGeometry, c: string): THREE.BufferGeometry => { const n = g.attributes.position.count, k = new THREE.Color(c), C = new Float32Array(n * 3), S = new Float32Array(n * 3); for (let i = 0; i < n; i++) { C.set([k.r, k.g, k.b], i * 3); S.set([0.5, 0, 2.2], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('surf', new THREE.BufferAttribute(S, 3)); return g; };
void awning; void clamp; void lerp; void shade; void rbox; void thing;
