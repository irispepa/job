import * as THREE from 'three';
import type { GameContext } from '../../core/types';
import { Spring, clamp, damp, lerp, smooth } from '../../core/math';
import { LightRig, type Mood } from '../../kit/lighting';
import { P } from '../../kit/palette';
import { FIN, ball, drum, join, lathe, part, rbox, ring } from '../../kit/geo';
import { toyMaterial } from '../../kit/materials';
import type { Ambient } from '../../kit/bake';
import { DOORS, ROOMS, type DoorId, type RoomId } from './layout';
import { RoomProps } from './props';
import { RoomSet } from './rooms/set';
import { dressLobby } from './rooms/lobby';
import { dressOffices } from './rooms/offices';
import { dressSecurity } from './rooms/security';
import { dressPenthouse } from './rooms/penthouse';
import { STEP, dressDoorstep, dressHall, dressLift } from './rooms/passages';

export type PlaceName = 'lobby' | 'lift1' | 'offices' | 'hall' | 'security' | 'lift2' | 'penthouse' | 'step';
type Lit = Mood & { at: [number, number]; exposure: number; bloom: number; shadow: [number, number, number]; light: [number, number, number] };
const warm: Lit = { key: '#ffb071', keyPower: 0, keyFrom: [-4, 9, 3], sky: '#ffe2c6', ground: '#c0607a', fill: 1.9, haze: '#a8606e', hazeNear: 8, hazeFar: 60, shadowSize: 6, environment: 0.5, at: [0, -12.5], exposure: 1, bloom: 0.5, shadow: [0.95, 0.94, 1.08], light: [1.03, 1, 0.95] };
/** One palette, seven times of day. */
export const MOODS: Record<PlaceName, Lit> = {
  lobby: { key: '#ffb071', keyPower: 11, keyFrom: [-10, 7.4, 3.4], sky: '#ffdcc0', ground: '#b0566a', fill: 1.15, haze: '#e59a8c', hazeNear: 8, hazeFar: 70, shadowSize: 12.5, environment: 0.5, at: [0, 0], exposure: 1, bloom: 0.5, shadow: [0.93, 0.95, 1.1], light: [1.03, 1, 0.95] },
  offices: { key: '#ffa585', keyPower: 15, keyFrom: [10, 5.2, 2.6], sky: '#d5e4ff', ground: '#7a6aa8', fill: 1.15, haze: '#b690b8', hazeNear: 7, hazeFar: 62, shadowSize: 14, environment: 0.5, at: [0, -26], exposure: 1, bloom: 0.5, shadow: [0.9, 0.96, 1.14], light: [1.03, 1, 0.97] },
  security: { key: '#cfdcff', keyPower: 5, keyFrom: [1.6, 12, 2.6], sky: '#9fb4ff', ground: '#b04a6a', fill: 0.95, haze: '#33407f', hazeNear: 6, hazeFar: 48, shadowSize: 12.5, environment: 0.45, at: [0, -56], exposure: 1.08, bloom: 0.62, shadow: [0.86, 0.94, 1.2], light: [1.02, 1, 1] },
  penthouse: { key: '#a9bdff', keyPower: 8, keyFrom: [-10, 7.6, 3], sky: '#c9ceff', ground: '#c0507a', fill: 1.05, haze: '#5a4688', hazeNear: 10, hazeFar: 80, shadowSize: 14.5, environment: 0.5, at: [0, -82], exposure: 1.05, bloom: 0.6, shadow: [0.9, 0.93, 1.16], light: [1.04, 1, 0.96] },
  lift1: warm, lift2: { ...warm, at: [0, -68.5] }, hall: { ...warm, at: [0, -41.5], haze: '#8a5570', fill: 1.5 },
  step: { key: '#ffb58a', keyPower: 2.6, keyFrom: [8, 7, 9], sky: '#b4a8ff', ground: '#a0507a', fill: 1.15, haze: '#8a6aa8', hazeNear: 12, hazeFar: 70, shadowSize: 8, environment: 0.5, at: [STEP.x, 3], exposure: 1, bloom: 0.55, shadow: [0.92, 0.94, 1.12], light: [1.03, 1, 0.96] },
};
const AMB: Record<PlaceName, Ambient> = {
  lobby: { sky: '#ffe3cc', ground: '#c9705f', power: 0.5, bounce: 0.6, bounceColor: '#d9776a', reach: 2.4 },
  offices: { sky: '#d8deff', ground: '#b08fb8', power: 0.6, bounce: 0.55, bounceColor: '#8a8fc0', reach: 2.2 },
  security: { sky: '#aab6f2', ground: '#8f6aa8', power: 0.5, bounce: 0.5, bounceColor: '#4f5aa8', reach: 2.2 },
  penthouse: { sky: '#b9b4f0', ground: '#a04a78', power: 0.4, bounce: 0.6, bounceColor: '#a04a78', reach: 2.6 },
  lift1: { sky: '#ffe3cc', ground: '#c9705f', power: 0.42, bounce: 0.6, reach: 1.4 }, lift2: { sky: '#ffe3cc', ground: '#c9705f', power: 0.42, bounce: 0.6, reach: 1.4 }, hall: { sky: '#ffe0cc', ground: '#a0607a', power: 0.4, bounce: 0.6, reach: 1.8 },
  step: { sky: '#a99cf0', ground: '#9a5f90', power: 0.34, bounce: 0.5, reach: 2.2 },
};
const ROOM_NAME: readonly PlaceName[] = ['lobby', 'offices', 'security', 'penthouse'];

interface Leaf { door: DoorId; mesh: THREE.Object3D; set: (open: number) => void }
/** Every room, lit and streamed: only what you can see is ever drawn. */
export class World {
  readonly root = new THREE.Group(); readonly rig: LightRig; private readonly sets = new Map<PlaceName, RoomSet>(); private readonly leaves: Leaf[] = []; private readonly doorK = new Map<DoorId, { k: Spring; open: boolean }>(); private readonly shutters: Array<{ room: RoomId; hatch: number; mesh: THREE.Mesh; k: number; hold: number }> = [];
  readonly props: RoomProps[] = []; place: PlaceName = 'lobby'; private from: Lit = MOODS.lobby; private to: Lit = MOODS.lobby; private blend = 1; private blendT = 0.6; private forced: PlaceName | null = null;
  private readonly dialA: THREE.Object3D; private dial = 0; private readonly a = new THREE.Color(); private readonly b = new THREE.Color();

  constructor(private readonly ctx: GameContext, private readonly lasagna: boolean) { this.rig = new LightRig(ctx.scene, ctx.stage, MOODS.lobby); this.root.name = 'world'; ctx.scene.add(this.root); this.dialA = new THREE.Object3D(); }

  async build(progress: (k: number) => void): Promise<void> {
    const plan: Array<[PlaceName, (s: RoomSet) => void]> = [['lobby', dressLobby], ['lift1', (s) => dressLift(s, -11, 'MEZZANINE OF WORK')], ['offices', dressOffices], ['hall', dressHall], ['security', (s) => dressSecurity(s, this.lasagna)], ['lift2', (s) => dressLift(s, -67, 'PENTHOUSE')], ['penthouse', dressPenthouse], ['step', dressDoorstep]], cost = [3, 1, 4, 1, 4, 1, 4, 2], sum = cost.reduce((a, b) => a + b, 0); let done = 0;
    for (let i = 0; i < plan.length; i++) { const [name, dress] = plan[i], s = new RoomSet(AMB[name]); dress(s); const g = await s.build((k) => progress((done + k * cost[i]) / sum)); g.name = name; this.sets.set(name, s); this.root.add(g); done += cost[i]; progress(done / sum); }
    for (const r of ROOMS) { const p = new RoomProps(r.id, (x, y, z) => this.tint(ROOM_NAME[r.id], x, y, z)); this.props.push(p); this.sets.get(ROOM_NAME[r.id])!.group.add(p.group); }
    this.makeDoors(); this.makeShutters();
  }
  set(name: PlaceName): RoomSet { return this.sets.get(name)!; }
  /** Colour to multiply into a loose thing so it sits in the room's baked light. */
  tint(name: PlaceName, x: number, y: number, z: number, out = new THREE.Color()): THREE.Color { const c = this.sets.get(name)!.probe(x, y, z, out), l = Math.max(0.02, c.r * 0.3 + c.g * 0.5 + c.b * 0.2), k = clamp(0.5 + l * 0.75, 0.5, 1.25) / l; return c.setRGB(lerp(c.r * k, k * l, 0.55), lerp(c.g * k, k * l, 0.55), lerp(c.b * k, k * l, 0.55)); }

  // ---- doors ----
  private makeDoors(): void {
    const mat = toyMaterial(), add = (door: DoorId, geo: THREE.BufferGeometry, set: (m: THREE.Mesh, k: number) => void): void => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.name = `door-${door}`; this.root.add(m); this.leaves.push({ door, mesh: m, set: (k) => set(m, k) }); if (!this.doorK.has(door)) this.doorK.set(door, { k: new Spring(0, 0, 60, 13), open: false }); set(m, 0); };
    const lift = (): THREE.BufferGeometry => join([part(rbox(1.26, 2.7, 0.09, 0.02, 2), '#ffcf66', [0.34, 0.85, 0]), part(rbox(0.9, 1.0, 0.03, 0.02, 1), '#ffe09a', [0.3, 0.85, 0], { at: [0, 0.62, 0.05] }), part(rbox(0.9, 1.0, 0.03, 0.02, 1), '#ffe09a', [0.3, 0.85, 0], { at: [0, -0.62, 0.05] }), part(rbox(0.9, 1.0, 0.03, 0.02, 1), '#ffe09a', [0.3, 0.85, 0], { at: [0, 0.62, -0.05] }), part(rbox(0.9, 1.0, 0.03, 0.02, 1), '#ffe09a', [0.3, 0.85, 0], { at: [0, -0.62, -0.05] }), ...[0.05, -0.05].map((z) => part(ring(0.2, 0.07, 24, 8), P.glaze, FIN.gloss, { at: [0, 0.62, z * 1.3] }))]);
    for (const d of ['liftIn', 'liftOut', 'lift2In', 'lift2Out'] as const) for (const k of [-1, 1]) add(d, lift(), (m, o) => m.position.set(k * (0.635 + o * 1.2), 1.36, DOORS[d].z));
    const swing = (k: number): THREE.BufferGeometry => join([part(rbox(1.24, 2.48, 0.09, 0.03, 2), P.tomato, FIN.vinyl, { at: [k * 0.62, 0, 0] }), ...[0.05, -0.05].flatMap((z) => [part(drum(0.27, 0.03, 0.01, 24), '#bfe6ff', [0.1, 0, 0.5], { at: [k * 0.66, 0.42, z], rot: [Math.PI / 2, 0, 0] }), part(ring(0.28, 0.045, 24, 8), P.mustard, FIN.brass, { at: [k * 0.66, 0.42, z] }), part(rbox(0.8, 0.5, 0.02, 0.01, 1), P.mustard, FIN.brass, { at: [k * 0.62, -0.92, z] }), part(rbox(0.06, 0.5, 0.06, 0.02, 1), P.cream, FIN.vinyl, { at: [k * 1.12, -0.1, z * 1.6] })])]);
    for (const k of [1, -1]) add('office', swing(k), (m, o) => { m.position.set(-k * 1.25, 1.25, DOORS.office.z); m.rotation.y = k * o * 1.75; });
    const vault = join([part(lathe([[0, -0.2], [1.66, -0.2], [1.72, -0.12], [1.72, 0.1], [1.6, 0.2], [0, 0.2]], 44, 1), '#9fb0da', [0.34, 0.8, 0], { rot: [Math.PI / 2, 0, 0] }), part(ring(1.36, 0.09, 40, 8), P.mustard, FIN.brass, { at: [0, 0, 0.2] }), part(ring(1.36, 0.09, 40, 8), P.mustard, FIN.brass, { at: [0, 0, -0.2] }), ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 6.283; return [0.22, -0.22].map((z) => part(ball(0.085, 10), P.cream, FIN.steel, { at: [Math.cos(a) * 1.55, Math.sin(a) * 1.55, z] })); }).flat(), part(drum(0.5, 0.16, 0.05, 28), P.glaze, FIN.gloss, { at: [0, 0, 0.26], rot: [Math.PI / 2, 0, 0] }), part(drum(0.16, 0.24, 0.04, 18), P.dough, FIN.matte, { at: [0, 0, 0.28], rot: [Math.PI / 2, 0, 0] }), ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * 6.283; return part(rbox(0.1, 0.95, 0.1, 0.04, 2), P.mustard, FIN.brass, { at: [Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0.3], rot: [0, 0, a - Math.PI / 2] }); }), ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * 6.283; return part(ball(0.11, 10), P.tomato, FIN.gloss, { at: [Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0.32] }); })]);
    add('vault', vault, (m, o) => { m.position.set(o * 3.7, 1.72, DOORS.vault.z - 0.42); m.rotation.z = -o * 3.7 / 1.72; });
  }
  private makeShutters(): void {
    const g = join([...Array.from({ length: 8 }, (_, i) => part(rbox(0.07, 0.25, 1.5, 0.03, 1), i % 2 ? P.blush : P.cream, FIN.vinyl, { at: [0, -0.14 - i * 0.27, 0] })), part(ring(0.3, 0.12, 24, 8), P.glaze, FIN.gloss, { at: [0.03, -1.0, 0], rot: [0, Math.PI / 2, 0] })]);
    for (const r of ROOMS) r.hatches.forEach((h, i) => { const m = new THREE.Mesh(g, toyMaterial()); m.castShadow = m.receiveShadow = true; m.position.set(h.x + h.dir * 1.06, 2.24, h.z); m.rotation.y = h.dir > 0 ? 0 : Math.PI; m.name = 'shutter'; this.root.add(m); this.shutters.push({ room: r.id, hatch: i, mesh: m, k: 0, hold: 0 }); });
  }
  openDoor(d: DoorId, open: boolean, now = false): void { const e = this.doorK.get(d)!; e.open = open; e.k.target = open ? 1 : 0; if (now) e.k.snap(open ? 1 : 0); }
  doorOpen(d: DoorId): number { return clamp(this.doorK.get(d)!.k.x); }
  openHatch(room: RoomId, hatch: number): void { const s = this.shutters.find((q) => q.room === room && q.hatch === hatch); if (s) s.hold = 1.9; }

  // ---- mood ----
  go(name: PlaceName, seconds = 0.6): void { if (this.place === name && this.blend >= 1) return; if (this.place === name) return; this.from = this.now(); this.to = MOODS[name]; this.place = name; this.blend = 0; this.blendT = Math.max(0.01, seconds); this.aimKey(); }
  /** Show one set only, for the ending outside. */
  force(name: PlaceName | null): void { this.forced = name; if (name) this.go(name, 0.01); }
  private now(): Lit { if (this.blend >= 1) return this.to; const k = smooth(this.blend), A = this.from, B = this.to, mix = (p: string, q: string) => `#${this.a.set(p).lerp(this.b.set(q), k).getHexString()}`, n = (p: number, q: number) => lerp(p, q, k); return { ...B, key: mix(A.key, B.key), keyPower: n(A.keyPower, B.keyPower), sky: mix(A.sky, B.sky), ground: mix(A.ground, B.ground), haze: mix(A.haze, B.haze), fill: n(A.fill, B.fill), hazeNear: n(A.hazeNear, B.hazeNear), hazeFar: n(A.hazeFar, B.hazeFar), exposure: n(A.exposure, B.exposure), bloom: n(A.bloom, B.bloom), environment: n(A.environment ?? 0.5, B.environment ?? 0.5), shadow: A.shadow.map((v, i) => n(v, B.shadow[i])) as [number, number, number], light: A.light.map((v, i) => n(v, B.light[i])) as [number, number, number] }; }
  /** The shadow map covers one whole room and stays put, so sun never leaks past its edge. */
  private aimKey(): void { const t = this.to, k = this.rig.key, n = t.shadowSize; k.target.position.set(t.at[0], 0, t.at[1]); k.position.copy(k.target.position).add(new THREE.Vector3(...t.keyFrom).multiplyScalar(1.5)); Object.assign(k.shadow.camera, { left: -n, right: n, top: n, bottom: -n, near: 0.5, far: 60 }); k.shadow.camera.updateProjectionMatrix(); }
  private apply(): void {
    const m = this.now(), s = this.ctx.scene, L = this.ctx.stage.look; this.rig.key.color.set(m.key); this.rig.key.intensity = m.keyPower; this.rig.fill.color.set(m.sky); this.rig.fill.groundColor.set(m.ground); this.rig.fill.intensity = m.fill; const f = s.fog as THREE.Fog; f.color.set(m.haze); f.near = m.hazeNear; f.far = m.hazeFar; (s.background as THREE.Color).set(m.haze); s.environmentIntensity = m.environment ?? 0.5; L.exposure = m.exposure; L.bloom = m.bloom; L.shadowTint.setRGB(...m.shadow); L.lightTint.setRGB(...m.light);
  }
  /** Point everything at a place at once, without blending. */
  jump(name: PlaceName): void { this.place = name; this.to = this.from = MOODS[name]; this.blend = 1; this.aimKey(); this.apply(); }

  update(dt: number, room: RoomId, hall: boolean, riding: boolean, z: number): void {
    for (const s of this.sets.values()) for (const q of s.spin) q.rotation.y += dt * 0.35;
    for (const [d, e] of this.doorK) { e.k.step(dt); void d; } for (const l of this.leaves) l.set(clamp(this.doorK.get(l.door)!.k.x, 0, 1.04));
    for (const s of this.shutters) { s.hold -= dt; s.k = damp(s.k, s.hold > 0 ? 1 : 0, s.hold > 0 ? 9 : 6, dt); s.mesh.scale.y = 1 - s.k * 0.93; }
    for (const p of this.props) p.update(dt);
    // who is lit by what
    if (!this.forced) { const want: PlaceName = riding || (room === 0 && z < -11.5) || (room === 1 && z > -14) ? 'lift1' : room === 3 && z > -70 ? 'lift2' : room === 2 && !hall && z < -67.4 ? 'lift2' : hall || (room === 1 && z < -38.6) ? 'hall' : ROOM_NAME[room], lift = want === 'lift1' && room >= 2 ? 'lift2' : want, doorAhead = room === 1 ? this.doorOpen('liftOut') : room === 3 ? this.doorOpen('lift2Out') : 0; const name = (lift === 'lift1' && room === 1) || (lift === 'lift2' && room === 3) ? (doorAhead > 0.01 || !riding ? ROOM_NAME[room] : lift) : lift === 'lift1' && this.doorOpen('liftIn') > 0.03 ? 'lobby' : lift === 'lift2' && room === 2 && this.doorOpen('lift2In') > 0.03 ? 'security' : lift === 'hall' && this.doorOpen('office') > 0.03 ? 'offices' : lift === 'hall' && this.doorOpen('vault') > 0.01 ? 'security' : lift; this.go(name, 0.45); }
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / this.blendT); } this.apply();
    const show = new Set<PlaceName>(); if (this.forced) show.add(this.forced);
    else if (room === 0) { show.add('lobby'); if (this.doorOpen('liftIn') > 0.002 || z < -11) show.add('lift1'); if (riding && this.doorOpen('liftIn') < 0.002) show.delete('lobby'); }
    else if (room === 1) { if (!riding) show.add('offices'); if (z > -14.4 || this.doorOpen('liftOut') > 0.002) show.add('lift1'); if (this.doorOpen('office') > 0.002 || z < -38) show.add('hall'); }
    else if (room === 2) { if (hall) { show.add('hall'); if (this.doorOpen('office') > 0.002) show.add('offices'); if (this.doorOpen('vault') > 0.002) show.add('security'); } else { if (!(riding && this.doorOpen('lift2In') < 0.002)) show.add('security'); if (this.doorOpen('vault') > 0.002) show.add('hall'); if (this.doorOpen('lift2In') > 0.002 || z < -67) show.add('lift2'); } }
    else { if (!riding) show.add('penthouse'); if (z > -70.4 || this.doorOpen('lift2Out') > 0.002) show.add('lift2'); }
    for (const [n, s] of this.sets) s.group.visible = show.has(n);
    for (const l of this.leaves) { const D = l.door; l.mesh.visible = D === 'liftIn' ? show.has('lobby') || (show.has('lift1') && room === 0) : D === 'liftOut' ? show.has('offices') || show.has('lift1') : D === 'office' ? show.has('offices') || show.has('hall') : D === 'vault' ? show.has('hall') || show.has('security') : D === 'lift2In' ? show.has('security') || show.has('lift2') : show.has('penthouse') || show.has('lift2'); }
    for (const s of this.shutters) s.mesh.visible = show.has(ROOM_NAME[s.room]); this.dial += dt; void this.dialA;
  }
  showAll(): void { for (const s of this.sets.values()) s.group.visible = true; for (const l of this.leaves) l.mesh.visible = true; for (const s of this.shutters) s.mesh.visible = true; }
}
