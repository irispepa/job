import * as THREE from 'three';
import { Rng } from '../../core/rng';
import { clamp, smooth } from '../../core/math';
import { P } from '../../kit/palette';
import { toyMaterial } from '../../kit/materials';
import type { Fx } from '../../kit/fx';
import type { Car, Thing } from './dress';
import type { Sim } from './sim';
import { THINGS, type CarKind, type Kind } from './things';
import { BITS, bit, car, extra, stallOwner, thing, type BitKind } from './models';

/** Everything loose in the street: standing, flying, and lying about afterwards. One instanced mesh per shape. */
type Name = Kind | `bit:${BitKind}` | `car:${CarKind}` | 'ped2' | 'leap';
interface Pool { mesh: THREE.InstancedMesh; cap: number; n: number; /** How many of them are near enough to throw a shadow. */ near: number; half: THREE.Vector3; mid: THREE.Vector3 }
interface Flier { name: Name; p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; w: THREE.Vector3; floor: number; half: THREE.Vector3; mid: THREE.Vector3; color: THREE.Color; scale: number; age: number; rest: boolean; bounce: number }
interface Leaper { from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; h: number; high: number; color: THREE.Color }
const CAST = new Set<Name>(['table', 'fruit', 'stand', 'cake', 'glass', 'bus', 'fountain', 'vat', 'skip', 'block', 'container', 'kiosk', 'ramp', 'ped', 'ped2', 'duck', 'ring', 'statue', 'car:mini', 'car:van', 'car:lorry', 'car:icecream', 'crate']);
/** Worth drawing from the far end of the street. */
const FAR = new Set<Kind>(['stand', 'fountain', 'vat', 'bus', 'container', 'skip', 'block', 'ramp', 'ring', 'glass', 'kiosk']);
const CLOTHES = ['#ffffff', P.blush, P.mint, P.lemon, '#a9d8ff', '#ffc9a0', '#d9c2ff', '#ffffff'].map((c) => new THREE.Color(c)), PAINT = ['#ff6a5a', '#ffd060', '#5fc8b8', '#7ab4ff', '#ff9ac4', '#fff0d4', '#b79cf0', '#8fd070'].map((c) => new THREE.Color(c)), CRATES = ['#2f8f96', '#c8475a', '#d8953a', '#4a68c0', '#8a5ab0', '#3f9a78', '#ffffff', '#c8475a'].map((c) => new THREE.Color(c)), WHITE = new THREE.Color(1, 1, 1);
const FRUIT = ['#ff8a1f', P.tomato, P.lemon, '#7ab83a', P.rose], GLAZES = [P.glaze, P.cocoa, P.lemon, P.sky, P.white, P.blush];

export class Clutter {
  readonly group = new THREE.Group(); private pools = new Map<Name, Pool>(); readonly fliers: Flier[] = []; private leapers: Leaper[] = []; private readonly rng = new Rng(31); private readonly roads: Thing[][]; readonly owner: THREE.Mesh; private ownerSpin = 0; private jets: Array<{ p: THREE.Vector3; t: number }> = [];
  /** Cars that never move, such as the two either side of the perfect space. */
  readonly parked: Array<{ kind: CarKind; x: number; y: number; z: number; h: number; color: number }> = [];
  /** Set by the game. Loose things shrink as they reach the lens, so nobody drives blind. */
  readonly eye = new THREE.Vector3(0, -999, 0);
  constructor(private readonly sim: Sim, private readonly fx: Fx) {
    this.group.name = 'clutter'; this.roads = [0, 1, 2].map((r) => sim.things.filter((t) => t.road === r)); const most = new Map<Name, number>(); for (const list of this.roads) { const here = new Map<Name, number[]>(); for (const t of list) { const l = here.get(t.kind) ?? []; l.push(t.s); here.set(t.kind, l); } for (const [k, l] of here) { let a = 0, top = 0; for (let b = 0; b < l.length; b++) { while (l[b] - l[a] > 190) a++; top = Math.max(top, b - a + 1); } most.set(k, Math.max(most.get(k) ?? 0, top)); } }
    for (const [k, n] of most) if (k !== 'ped') this.add(k, thing(k as Kind), Math.min(90, n * 2 + 8)); this.add('ped', extra('bowler', P.teal), 70); this.add('ped2', extra('bonnet', P.rose), 70); this.add('leap', extra('none', P.mustard, true), 24); for (const k of BITS) this.add(`bit:${k}`, bit(k), { donut: 130, fruit: 80, plank: 46, tier: 9, shard: 60, fish: 40, cup: 16, sheet: 60 }[k]); for (const k of ['mini', 'van', 'lorry', 'icecream'] as CarKind[]) this.add(`car:${k}`, car(k), 6);
    this.owner = new THREE.Mesh(stallOwner(), toyMaterial()); this.owner.castShadow = true; this.owner.visible = false; this.group.add(this.owner);
  }
  private add(name: Name, geo: THREE.BufferGeometry, cap: number): void {
    geo.computeBoundingBox(); const b = geo.boundingBox!, mesh = new THREE.InstancedMesh(geo, toyMaterial(), cap); mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); mesh.frustumCulled = false; mesh.castShadow = CAST.has(name); mesh.receiveShadow = !name.startsWith('bit'); mesh.count = 0; mesh.name = name; this.group.add(mesh); const pool: Pool = { mesh, cap, n: 0, near: 0, half: b.getSize(new THREE.Vector3()).multiplyScalar(0.5), mid: b.getCenter(new THREE.Vector3()) }; this.pools.set(name, pool); // nearest are written first, so shadows can stop early
    mesh.onBeforeShadow = () => { mesh.count = pool.near; }; mesh.onAfterShadow = () => { mesh.count = pool.n; };
  }
  private put(name: Name, m: THREE.Matrix4, c: THREE.Color = WHITE, near = true): void { const p = this.pools.get(name); if (!p || p.n >= p.cap) return; p.mesh.setMatrixAt(p.n, m); p.mesh.setColorAt(p.n, c); p.n++; if (near) p.near = p.n; }
  private tint(t: Thing): THREE.Color { return t.kind === 'container' ? CRATES[t.look] : WHITE; }

  // ---- hits ----
  /** Send something flying. Position is where its feet were. */
  launch(name: Name, x: number, y: number, z: number, h: number, v: THREE.Vector3, spin: number, color: THREE.Color = WHITE, scale = 1, bounce = 0.36): Flier | null {
    const p = this.pools.get(name); if (!p) return null; if (this.fliers.length > 230) this.fliers.shift(); const r = this.rng, q = new THREE.Quaternion().setFromAxisAngle(UP, h), mid = p.mid.clone().multiplyScalar(scale), w = new THREE.Vector3(v.z, 0, -v.x).normalize().multiplyScalar(spin * r.range(0.6, 1.3)).add(new THREE.Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).multiplyScalar(spin * 0.45));
    const f: Flier = { name, p: new THREE.Vector3(x, y, z).add(mid.clone().applyQuaternion(q)), v: v.clone(), q, w, floor: y, half: p.half.clone().multiplyScalar(scale), mid, color, scale, age: 0, rest: false, bounce }; this.fliers.push(f); return f;
  }
  /** A handful of bits, thrown outward and mostly forward. */
  spill(k: BitKind, n: number, at: THREE.Vector3, vx: number, vz: number, o: { up?: [number, number]; spread?: number; colors?: readonly string[]; floor?: number; scale?: [number, number]; push?: number; wide?: number } = {}): void {
    const r = this.rng; for (let i = 0; i < n; i++) { const a = r.range(0, 6.28), s = r.range(0.3, 1) * (o.spread ?? 4), v = new THREE.Vector3(vx * (o.push ?? 0.55) * r.range(0.5, 1.15) + Math.cos(a) * s, r.range(...(o.up ?? [3, 8])), vz * (o.push ?? 0.55) * r.range(0.5, 1.15) + Math.sin(a) * s); this.launch(`bit:${k}`, at.x + r.range(-1, 1) * (o.wide ?? 0.6), o.floor ?? 0, at.z + r.range(-1, 1) * (o.wide ?? 0.6), a, v, r.range(5, 13), o.colors ? new THREE.Color(r.pick(o.colors)) : WHITE, r.range(...(o.scale ?? [0.85, 1.15])), 0.42)!.p.y = at.y + r.range(-0.3, 0.6); }
  }
  smash(t: Thing, vx: number, vz: number, hard = 1): void {
    const r = this.rng, y = t.y, at = new THREE.Vector3(t.x, y + 1, t.z), dx = t.x - this.sim.van.x, dz = t.z - this.sim.van.z, l = Math.hypot(dx, dz) || 1, speed = Math.hypot(vx, vz), out = new THREE.Vector3(vx * 0.72 + (dx / l) * speed * 0.34, r.range(5, 8.5) * hard, vz * 0.72 + (dz / l) * speed * 0.34), whole = (spin = 9, k = 1, b = 0.36) => this.launch(t.kind, t.x, y, t.z, t.h, out.clone().multiplyScalar(k), spin, WHITE, 1, b), spill = (k: BitKind, n: number, o: Parameters<Clutter['spill']>[5] = {}) => this.spill(k, n, at, vx, vz, { floor: y, ...o }), dust = (n: number, colors: readonly string[]) => this.fx.burst({ kind: 'puff', at, count: n, colors, size: [0.4, 1.1], speed: [2, 6], dir: new THREE.Vector3(vx / speed || 0, 0.7, vz / speed || 0), spread: 1 });
    switch (t.kind) {
      case 'fruit': whole(6, 0.8); spill('fruit', 20, { colors: FRUIT, spread: 5 }); spill('plank', 3); dust(3, [P.paper]); break;
      case 'cake': for (let i = 0; i < 3; i++) this.launch('bit:tier', t.x, y, t.z, i, new THREE.Vector3(out.x * r.range(0.6, 1.1), 7 + i * 2, out.z * r.range(0.6, 1.1)), 8, WHITE, 1.15 - i * 0.26)!.p.y = y + 1 + i * 0.5; spill('tier', 2, { scale: [0.4, 0.5] }); dust(9, [P.white, P.blush]); this.fx.burst({ kind: 'sprinkle', at, count: 36, dir: new THREE.Vector3(vx, speed, vz).normalize(), spread: 0.8, speed: [5, 12], size: [0.08, 0.16], floor: y + 0.05, linger: 3 }); break;
      case 'glass': spill('shard', 26, { spread: 6, up: [2, 8], scale: [0.7, 1.9] }); for (const s of [1, -1]) this.leap(t.x + Math.cos(t.h + Math.PI / 2) * 1.6 * s, y, t.z - Math.sin(t.h + Math.PI / 2) * 1.6 * s, t.h, (t.h + Math.PI / 2) * 1, s * 3.6, 2.4, CLOTHES[4]); break;
      case 'table': whole(8); spill('cup', 3); spill('plank', 2); break; case 'bin': whole(11); spill('sheet', 6, { colors: [P.cream, P.sky, P.blush, P.lemon], up: [4, 9] }); break; case 'post': whole(7, 0.8); spill('sheet', 16, { up: [6, 12], spread: 5, colors: [P.white, P.cream, P.blush] }); break;
      case 'crate': whole(8, 0.9); spill('plank', 5); spill('fruit', 6, { colors: [P.mustard, '#ff8a1f'] }); break; case 'barrel': whole(12, 1, 0.5); dust(2, [P.blush]); break; case 'fish': whole(6, 0.8); spill('fish', 14, { colors: [P.steel, P.blush, P.sky, P.white], up: [5, 11], spread: 5 }); break;
      case 'sack': whole(8); dust(12, [P.white, P.cream]); break; case 'hydrant': whole(12); this.jets.push({ p: new THREE.Vector3(t.x, y, t.z), t: 3.2 }); break; case 'duck': { const f = whole(7, 0.95, 0.66); if (f) f.v.y *= 1.1; break; } case 'statue': whole(9, 0.9); this.fx.burst({ kind: 'spark', at, count: 8 }); break;
      case 'ring': { const f = whole(0, 1.1, 0.5); if (f) f.w.set(-vz, 0, vx).multiplyScalar(-0.35); this.fx.burst({ kind: 'sprinkle', at, count: 24, speed: [4, 10], size: [0.1, 0.18], floor: y + 0.05, linger: 3 }); break; }
      case 'board': whole(12); spill('sheet', 1, { colors: [P.ink] }); break; default: whole(13); break;
    }
  }
  /** The one that matters: a whole stall of doughnuts goes up at once. */
  stand(t: Thing, vx: number, vz: number): void {
    const at = new THREE.Vector3(t.x, t.y + 1.5, t.z), dir = new THREE.Vector3(vx, 0, vz).normalize(), C = Math.cos(t.h), S = -Math.sin(t.h); this.spill('donut', 54, at, vx, vz, { up: [3, 15], spread: 9, wide: 1.3, colors: GLAZES, scale: [0.8, 1.5], floor: t.y, push: 0.62 }); this.spill('plank', 9, at, vx, vz, { spread: 5, floor: t.y, scale: [0.9, 1.6], colors: [P.glaze, P.white, P.dough] });
    this.fx.burst({ kind: 'sprinkle', at, count: 76, dir: dir.clone().setY(1).normalize(), spread: 0.95, speed: [5, 17], size: [0.09, 0.2], life: [1.4, 2.4], floor: t.y + 0.05, linger: 1.6 }); this.fx.burst({ kind: 'crumb', at, count: 34, dir: dir.clone().setY(0.8), spread: 1, speed: [4, 13], size: [0.08, 0.22], floor: t.y + 0.05, linger: 2 }); this.fx.burst({ kind: 'puff', at, count: 9, dir, spread: 1.2, speed: [4, 10], size: [0.5, 1.1], life: [0.4, 0.9], colors: [P.white, P.blush, P.cream] });
    this.owner.position.set(t.x - C * 1.5, t.y, t.z - S * 1.5); this.owner.rotation.y = t.h; this.owner.visible = true; this.ownerSpin = 9 * Math.PI * 2;
  }
  car(c: Car, vx: number, vz: number, power: number): void { const side = Math.sign((c.x - this.sim.van.x) * vz - (c.z - this.sim.van.z) * vx) || 1, l = Math.hypot(vx, vz) || 1, v = new THREE.Vector3(vx * 0.72 + (vz / l) * side * 6, 5 + power * 0.14, vz * 0.72 - (vx / l) * side * 6); this.launch(`car:${c.kind}`, c.x, c.y, c.z, c.h, v, 3.4, PAINT[c.look], 1, 0.34); const at = new THREE.Vector3(c.x, c.y + 0.8, c.z); this.fx.burst({ kind: 'spark', at, count: 26, dir: new THREE.Vector3(vx, l * 0.5, vz).normalize() }); this.fx.burst({ kind: 'puff', at, count: 6, size: [0.5, 1.2] }); this.spill('plank', 2, at, vx, vz, { colors: [P.steel], floor: c.y }); }
  /** Jump clear, sideways, arms up. */
  leap(x: number, y: number, z: number, _h: number, dir: number, far: number, high: number, color: THREE.Color): void { this.leapers.push({ from: new THREE.Vector3(x, y, z), to: new THREE.Vector3(x + Math.cos(dir) * far, y, z - Math.sin(dir) * far), t: 0, dur: 0.62, h: dir, high, color }); if (this.leapers.length > 22) this.leapers.shift(); }
  startle(t: Thing): void { const s = Math.sign(t.d) || 1, f = this.sim.map.main.at(t.s), right = f.h - Math.PI / 2, far = clamp(f.w - 0.7 - Math.abs(t.d), 0.4, 2.6); this.leap(t.x, t.y, t.z, t.h, right + (s < 0 ? Math.PI : 0), far, this.rng.range(1.3, 2.3), CLOTHES[t.look]); }
  /** Any other shape that has come loose, such as a door. Returns its flier so the caller can draw it. */
  free(p: THREE.Vector3, v: THREE.Vector3, q: THREE.Quaternion, half: THREE.Vector3, floor: number, spin = 7): Flier { const r = this.rng, f: Flier = { name: 'cone', p: p.clone(), v: v.clone(), q: q.clone(), w: new THREE.Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).multiplyScalar(spin), floor, half, mid: new THREE.Vector3(), color: WHITE, scale: 1, age: 0, rest: false, bounce: 0.4 }; return f; }

  // ---- motion ----
  move(f: Flier, dt: number): void {
    f.age += dt; if (f.rest) return; f.v.y -= 19 * dt; f.p.addScaledVector(f.v, dt); const a = f.w.length(); if (a > 1e-3) f.q.premultiply(Q1.setFromAxisAngle(V1.copy(f.w).divideScalar(a), a * dt)).normalize();
    M1.makeRotationFromQuaternion(f.q); const e = M1.elements, ax = Math.abs(e[1]) * f.half.x, ay = Math.abs(e[5]) * f.half.y, az = Math.abs(e[9]) * f.half.z, low = f.floor + ax + ay + az; if (f.p.y > low) return;
    f.p.y = low; const fast = Math.abs(f.v.y); if (f.v.y < 0) f.v.y = fast > 1.4 ? fast * f.bounce : 0; f.v.x *= 0.8; f.v.z *= 0.8; f.w.multiplyScalar(0.78); // fall over onto the nearest flat side
    const big = Math.max(ax / f.half.x, ay / f.half.y, az / f.half.z), i = big === ax / f.half.x ? 0 : big === ay / f.half.y ? 1 : 2; V1.set(e[i * 4], e[i * 4 + 1], e[i * 4 + 2]); if (V1.y < 0) V1.negate(); V2.crossVectors(V1, UP); f.w.addScaledVector(V2, Math.min(7, 2.2 + fast * 0.5)); if (fast < 1.5 && f.v.lengthSq() < 0.5 && V2.lengthSq() < 0.004) { f.rest = true; } else if (f.age > 9) f.rest = true;
  }
  /** Things in the air go in first: they always deserve a shadow. */
  private flying(dt: number): void {
    const v = this.sim.van;
    for (let i = this.fliers.length - 1; i >= 0; i--) { const f = this.fliers[i]; this.move(f, dt); const back = (f.p.x - v.x) * Math.cos(v.vh) - (f.p.z - v.z) * Math.sin(v.vh); if (back < -26 && f.age > 1.2) { this.fliers.splice(i, 1); continue; } this.put(f.name, M1.compose(V1.copy(f.mid).applyQuaternion(f.q).negate().add(f.p), f.q, V2.setScalar(f.scale * clamp((f.p.distanceTo(this.eye) - f.half.length() - 1.1) / 2.6, 0.02, 1))), f.color); }
    for (let i = this.leapers.length - 1; i >= 0; i--) { const l = this.leapers[i]; l.t += dt; if (l.t > 5) { this.leapers.splice(i, 1); continue; } const k = clamp(l.t / l.dur), e = 1 - (1 - k) ** 1.6, land = clamp((l.t - l.dur) / 0.25), sq = 1 - Math.sin(land * Math.PI) * 0.24; this.put('leap', M1.compose(V1.lerpVectors(l.from, l.to, e).setY(l.from.y + Math.sin(k * Math.PI) * l.high), Q1.setFromEuler(E1.set(k < 1 ? Math.sin(k * Math.PI) * 0.7 : 0, l.h + Math.PI + smooth(k) * 0.4, k < 1 ? Math.sin(k * 6.28) * 0.35 : 0)), V2.set(2 - sq, sq, 2 - sq)), l.color); }
  }
  update(dt: number): void {
    const S = this.sim, v = S.van, time = S.time, prog = S.prog; for (const p of this.pools.values()) p.n = p.near = 0; this.flying(dt);
    for (let r = 0; r < 3; r++) {
      const list = this.roads[r]; let from: number, to: number; if (r === 0) { from = prog - 26; to = prog + 150; if (v.road) { const c = S.map.cuts[v.road - 1]; if (v.s < 70) to = c.a + 46; else from = Math.max(from, c.b - 40); } } else { const c = S.map.cuts[r - 1]; if (v.road === r) { from = v.s - 26; to = v.s + 130; } else if (v.road === 0 && prog > c.a - 110 && prog < c.a + 36 && S.open(r - 1)) { from = 0; to = 150 + prog - c.a; } else continue; }
      let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].s < from) lo = m + 1; else hi = m; }
      for (let i = lo; i < list.length && list[i].s < to; i++) {
        const t = list[i]; if (t.hit || (t.s > (r ? v.s : prog) + 112 && !FAR.has(t.kind))) continue; let y = t.y + (Math.abs(t.d) > S.map.main.road[Math.min(S.map.main.n - 1, Math.floor(r ? 0 : t.s))] ? 0.14 : 0), yaw = t.h, tip = 0; const close = Math.abs(t.s - (r ? v.s : prog) - 10) < 36; if (t.kind === 'ped') { if (t.s > (r ? v.s : prog) + 92) continue; const b = Math.sin(time * 5 + t.id * 1.7); y += Math.max(0, b) * 0.07; yaw += Math.sin(time * 1.3 + t.id) * 0.25; tip = b * 0.05; this.put(t.look % 2 ? 'ped' : 'ped2', M1.compose(V1.set(t.x, y, t.z), Q1.setFromEuler(E1.set(tip, yaw, 0)), ONE), CLOTHES[t.look], close); continue; }
        if (t.kind === 'glass') y += Math.abs(Math.sin(time * 4 + t.id)) * 0.06; this.put(t.kind, M1.compose(V1.set(t.x, y, t.z), Q1.setFromAxisAngle(UP, yaw), ONE), this.tint(t), close || t.kind === 'fountain' || t.kind === 'vat');
      }
    }
    for (const c of S.cars) if (!c.hit && c.awake && Math.abs(c.s - prog) < 150) this.put(`car:${c.kind}`, M1.compose(V1.set(c.x, c.y + Math.sin(time * 19 + c.id) * 0.012, c.z), Q1.setFromAxisAngle(UP, c.h), ONE), PAINT[c.look]); for (const c of this.parked) if (Math.hypot(c.x - v.x, c.z - v.z) < 170) this.put(`car:${c.kind}`, M1.compose(V1.set(c.x, c.y, c.z), Q1.setFromAxisAngle(UP, c.h), ONE), PAINT[c.color]);
    for (let i = this.jets.length - 1; i >= 0; i--) { const j = this.jets[i]; j.t -= dt; if (j.t <= 0) { this.jets.splice(i, 1); continue; } this.fx.burst({ kind: 'puff', at: j.p, count: 2, dir: UP, spread: 0.14, speed: [9, 13], size: [0.3, 0.6], life: [0.5, 0.8], gravity: -15, drag: 0.6, colors: [P.sky, P.white] }); }
    if (this.ownerSpin > 0.002) { this.owner.rotation.y += this.ownerSpin * dt; this.ownerSpin *= Math.exp(-9 * dt); }
    for (const p of this.pools.values()) { p.mesh.count = p.n; p.mesh.visible = p.n > 0; if (p.n) { p.mesh.instanceMatrix.needsUpdate = true; p.mesh.instanceColor!.needsUpdate = true; } }
  }
  /** One of each, so nothing compiles mid-chase. */
  warm(): void { for (const p of this.pools.values()) { p.mesh.count = 1; p.mesh.visible = true; p.mesh.setMatrixAt(0, M1.makeTranslation(0, -50, 0)); } }
  dispose(): void { for (const p of this.pools.values()) p.mesh.dispose(); }
}
export const heightOf = (k: Kind): number => THINGS[k].h;
const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), M1 = new THREE.Matrix4(), E1 = new THREE.Euler(0, 0, 0, 'YXZ');
