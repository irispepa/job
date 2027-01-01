import * as THREE from 'three';
import type { CrewId, GameContext } from '../core/types';
import { Fx } from '../kit/fx';
import { P } from '../kit/palette';
import { ORDER } from '../core/combination';
import { MANNERS, type ClipName } from '../characters/clips';
import { ease, clamp, lerp } from '../core/math';
import { contactMaterial } from '../kit/materials';
import { Bag, Rng } from '../core/rng';
import type { LightRig } from '../kit/lighting';
import type { Set as Garage } from './set';
import { SAFE } from './set';
import { Night } from './sky';
import { Fireworks, SHELLS, type Going, type Shell } from './fireworks';
import { Balloons, Paper } from './confetti';
import { Sign } from './sign';
import { Inspector, Owner, Robot } from './guests';
import { GRIP, bun, dots, gift, mirror } from './gifts';
import { Bubbles, type Mouth } from './bubbles';
import { Lens, type Shot } from './lens';
import { Script, type Scene } from './script';
import type { Cast } from './cast';
import { BEAT, onBeat, type Move } from './poses';
import { CHEERS, GIFTS, GIFT_ORDER, GLAZE, LOOKS_UP, PARTY, type Said } from './lines';

/** Where everybody dances. */
export const FLOOR: Record<CrewId, [number, number]> = { muscle: [-2.15, 0.35], insideman: [-1.0, 0.1], safecracker: [0.2, 0.75], driver: [1.45, 0.25], lookout: [2.6, 0.55] };
const WIDE: Shot = { p: [0.5, 1.15, 8.3], t: [0.5, 3.5, -6], fov: 45, drift: [0, 0.02, -0.06] };
/** Camera moves while the party looks after itself. */
const ROAM: Shot[] = [
  WIDE, { p: [-4.4, 1.5, 6.4], t: [1.2, 2.9, -5], fov: 44, drift: [0.35, 0.03, 0] }, { p: [0.5, 0.45, 5.4], t: [0.4, 2.7, -4], fov: 50, drift: [0, 0, -0.1] }, { p: [5.9, 1.9, 6.2], t: [-0.6, 2.7, -5], fov: 42, drift: [-0.32, 0, 0] }, { p: [0.5, 5.6, 10.4], t: [0.3, 2.9, -8], fov: 44, drift: [0, -0.12, -0.1] }, { p: [-1.6, 1.25, 4.4], t: [-0.3, 2.1, -4], fov: 46, drift: [0.3, 0, 0] },
];
const POW: Partial<Record<Shell, string>> = { crackle: 'fin.crackle', willow: 'fin.willow', doughnut: 'fin.chime', heart: 'fin.chime', star: 'fin.chime', year: 'fin.pow2', palm: 'fin.pow1', ring: 'fin.pow1' };
const GIFT_SOUND: Record<CrewId, string> = { muscle: 'fin.ladle', safecracker: 'fin.safe', lookout: 'fin.router', insideman: 'fin.paper', driver: 'fin.stamp' };

interface Flying { id: CrewId; g: THREE.Group; t: number; landed: boolean }
/** Midnight. Owns everything that came out of the safe. */
export class Party {
  readonly group = new THREE.Group(); readonly night = new Night(); readonly works = new Fireworks(); readonly paper = new Paper(); readonly loons = new Balloons(); readonly sign = new Sign(); readonly robots = [0, 1, 2].map((n) => new Robot(n)); readonly inspector = new Inspector(); readonly owner = new Owner(); readonly fx = new Fx(['star', 'puff', 'sprinkle']);
  private readonly disco = mirror(); private readonly gifts = new Map<CrewId, THREE.Group>(); private flying: Flying[] = []; private readonly bun = bun(); private readonly blobs: THREE.InstancedMesh; private readonly white: THREE.Texture; private readonly dots = dots();
  readonly script = new Script(); private readonly talk = new Script(); readonly mouths: { robot: Mouth[]; inspector: Mouth; owner: Mouth }; private readonly rng: Rng; private readonly cheers: Bag<Said>; private readonly robotLines: Bag<string>;
  on = false; /** Seconds and beats since the bang. */ t = 0; beat = 0; private lastBeat = -1; /** Seconds of show already scripted are over; now it just goes on. */ free = false; lookedUp = false; given: CrewId[] = []; private upVoice = 0; private nextSong = 0; private ownerIn = false; private ownerHappy = false; private readonly solo = new Map<CrewId, number>(); taps = 0; quiet = false; private stamps = 0;

  constructor(private readonly ctx: GameContext, private readonly garage: Garage, private readonly cast: Cast, private readonly lens: Lens, private readonly say: Bubbles, private readonly rig: LightRig, private readonly spot: THREE.SpotLight, white: THREE.Texture, private readonly actors: THREE.Group) {
    this.rng = ctx.rng.fork(); this.white = white; this.cheers = new Bag(CHEERS, this.rng); this.robotLines = new Bag(PARTY.robots, this.rng); this.sign.group.position.set(0.5, 3.0, -9.6); this.sign.group.scale.setScalar(0.74);
    this.blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), contactMaterial(), 5); this.blobs.frustumCulled = false; this.blobs.renderOrder = 1; this.disco.root.position.set(-4.9, 6.5, -3.6);
    this.group.add(this.night.group, this.works.mesh, this.paper.group, this.loons.mesh, this.sign.group, this.disco.root, this.blobs, this.fx.group); for (const g of [...this.robots, this.inspector, this.owner]) this.group.add(g.root); for (const id of ORDER) { const g = gift(id, ctx.ui.portrait(id)); g.visible = false; this.gifts.set(id, g); this.group.add(g); } this.bun.visible = false; this.group.add(this.bun);
    this.mouths = { robot: this.robots.map((r) => ({ voice: 'robot', up: 0.55, wide: 0.3, head: (o: THREE.Vector3) => { r.head(o).y += 0.2; return o; } })), inspector: { voice: null, up: 0.5, wide: 0.2, head: (o) => { this.inspector.head(o).y += 0.2; return o; } }, owner: { voice: null, up: 0.35, wide: 0.34, head: (o) => { this.owner.head(o).y += 0.28; return o; } } };
    this.works.onBurst = (g) => this.boomed(g); this.hide();
  }
  private hide(): void { this.night.group.visible = this.sign.group.visible = this.disco.root.visible = this.blobs.visible = false; for (const g of [...this.robots, this.inspector, this.owner]) g.root.visible = false; }
  /** Draw every bit of it once, so the bang does not stutter. */
  warm(): void { const was = new Map<THREE.Object3D, [boolean, boolean]>(); this.group.traverse((o) => { was.set(o, [o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); this.ctx.stage.render(this.ctx.scene, this.ctx.camera); for (const [o, [v, f]] of was) { o.visible = v; o.frustumCulled = f; } }

  // ---- the bang ----
  start(): void {
    const { audio, feel, stage, scene } = this.ctx; if (this.on) return; this.on = true; this.t = 0; this.beat = 0; this.lastBeat = -1; audio.music.play('party'); audio.music.intensity = 1;
    for (const o of [this.night.group, this.sign.group, this.blobs]) o.visible = true; scene.fog = new THREE.Fog('#3a1c48', 30, 130); scene.background = new THREE.Color('#1a1236'); this.garage.portal.material.uniforms.fun.value = 1; this.garage.front.visible = false;
    feel.impact(1); feel.flash(0.42, '#ffe3c0', 7); audio.play('fin.bang', { gain: 1 }); audio.play('fin.weight', { gain: 0.9 }); audio.play('cheer', { gain: 0.5, delay: 0.25 });
    const mouth = new THREE.Vector3(SAFE.x, 1.35, SAFE.z + 0.4), out = new THREE.Vector3(-0.05, 0.62, 1); this.paper.throw(mouth, 1150, out, { speed: [5, 38], spread: 0.55, jitter: 0.7 }); this.paper.throw(mouth, 350, new THREE.Vector3(0, 1.4, 0.35), { speed: [8, 20], spread: 0.5 }); this.paper.curl(mouth, 28, out, [5, 15], 0.75); this.fx.burst({ kind: 'sprinkle', at: mouth, count: 60, dir: out, spread: 0.6, speed: [5, 15], floor: 0.05, linger: 3 }); this.loons.release(mouth, 16);
    this.rig.key.intensity = 2.0; this.rig.key.color.set('#ffc69a'); this.rig.fill.color.set('#8d86ea'); this.rig.fill.groundColor.set('#d45a90'); this.rig.fill.intensity = 1.25; scene.environmentIntensity = 0.6; stage.look.exposure = 1; stage.look.bloom = 0.62; stage.look.vignette = 0.3; stage.look.saturation = 1.1; stage.look.shadowTint.setRGB(0.94, 0.93, 1.12);
    this.cast.wind = 0.4; for (const id of ORDER) { const [x, z] = FLOOR[id]; this.cast.put(id, x, z, 0); this.cast.play(id, id === 'lookout' ? 'phone' : 'cheer', { speed: onBeat('cheer'), restart: true }); } this.cast.look(null); this.cast.mood('happy'); this.cast.jolt(5); this.cast.shadows(true);
    ([[-19, 25, 0.34, 'peony'], [20, 23, 0.46, 'peony'], [0, 29, 0.58, 'crackle'], [-34, 19, 0.74, 'ring'], [34, 20, 0.86, 'willow']] as Array<[number, number, number, Shell]>).forEach(([x, y, dur, kind]) => this.works.launch(new THREE.Vector3(x, y, -50), { kind, dur, size: 1.15 })); this.launchSound(0); this.lens.cut({ p: [0.95, 1.2, 3.6], t: [1.0, 1.75, -3], fov: 50 }); this.lens.move(WIDE, 3.4, ease.out); this.script.run(this.show()); this.talk.run(this.chatter());
  }
  private *show(): Scene {
    yield { hold: 0.5 }; this.cast.wind = 0; this.say.say(this.cast.mouth('safecracker'), PARTY.first[1], { hold: 0.9, cls: 'loud huge' }); yield { hold: 0.9 };
    for (const [k, x] of [[0, -0.55], [1, 0.6], [2, 0.05]] as const) { this.up((['peony', 'ring', 'doughnut'] as const)[k], x, 0.74 + k * 0.05, 1.05); yield { hold: BEAT }; }
    yield () => this.beat >= 7.9; const size = [5, 3, 4]; let n = 0; for (const w of size) { for (let i = 0; i < w; i++) { this.sign.raise(n); this.ctx.audio.play('fin.letter', { gain: 0.55, rate: 0.8 + n * 0.055, pan: (n / 12 - 0.5) * 0.8 }); n++; yield { hold: BEAT / 3 }; } yield { hold: BEAT * 0.5 }; }
    yield () => this.beat >= 19.9; this.sign.light(); this.ctx.audio.play('fin.bulbs', { gain: 0.6 }); this.volley(4, ['peony', 'crackle', 'palm', 'willow']);
    this.talk.also(this.guests()); yield { hold: 2.4 }; yield* this.lampUp(); yield { hold: 1.2 };
    for (const id of GIFT_ORDER) { if (id === 'lookout') continue; yield* this.reveal(id); if (id === 'driver') yield* this.storm(); }
    yield* this.reveal('lookout'); yield* this.peak(); this.free = true;
  }
  /** The mirror doughnut squeezes out of a safe half its size. */
  private *lampUp(): Scene {
    const d = this.disco.root, to = d.position.clone(), from = new THREE.Vector3(SAFE.x, 1.3, SAFE.z + 0.2); d.visible = true; this.ctx.audio.play('fin.rise', { gain: 0.7 }); this.pop(from, 90); this.garage.portal.scale.setScalar(1);
    for (let t = 0; t < 1.5; t += 1 / 60) { const k = t / 1.5, e = ease.inOut(k); d.position.lerpVectors(from, to, e); d.position.z += Math.sin(k * Math.PI) * 2.2; d.scale.setScalar(Math.max(0.05, lerp(0.16, 1, ease.back(clamp(k * 1.15))))); d.rotation.y = (1 - e) * 9; yield { hold: 1 / 60 }; }
    d.position.copy(to); d.scale.setScalar(1); d.rotation.y = 0; this.ctx.audio.play('star', { gain: 0.6 }); this.glitter();
  }
  /** Turn the light from the safe into light from the mirror. */
  private glitter(): void { const s = this.spot; s.map = this.dots; s.color.set('#ffffff'); s.position.set(-1.6, 6.6, -1.2); s.target.position.set(0.5, 0, 0.4); s.target.updateMatrixWorld(); s.angle = 1.02; s.penumbra = 0.25; s.distance = 22; s.decay = 0.7; s.intensity = 60; this.cast.shadows(false); s.shadow.needsUpdate = true; this.cleared = 2; }
  private cleared = 0; private readonly half = new THREE.Color();

  // ---- who came ----
  private *guests(): Scene {
    const spots: Array<[number, number, number]> = [[-3.45, -0.35, 0.35], [-4.55, 0.85, 0.5], [2.9, -1.25, -0.1]];
    for (const [i, r] of this.robots.entries()) { const [x, z, yaw] = spots[i]; r.root.visible = true; this.pop(new THREE.Vector3(SAFE.x, 1, SAFE.z + 0.4), 40); this.ctx.audio.play('pop', { gain: 0.6 }); this.talk.also(this.roll(r.root, [[SAFE.x, 0.3, SAFE.z - 0.3], [SAFE.x - 0.1, 0, SAFE.z + 1.1], [x, 0, z]], yaw, 2.1)); yield { hold: 1.1 }; r.wave = 2.2; if (!this.quiet) this.say.say(this.mouths.robot[i], this.robotLines.draw(), { hold: 1, mute: this.ctx.audio.voice.who !== null }); r.talk = 1; yield { hold: 1.5 }; }
    this.inspector.root.visible = true; this.ctx.audio.play('pop', { gain: 0.6, rate: 0.8 }); this.talk.also(this.roll(this.inspector.root, [[SAFE.x, 0.3, SAFE.z - 0.3], [SAFE.x, 0, SAFE.z + 1.2], [-3.35, 0, 1.35]], 0.35, 2.8)); yield { hold: 3.2 }; yield* this.stamp();
  }
  private *roll(o: THREE.Object3D, path: number[][], yaw: number, secs: number): Scene { const c = new THREE.CatmullRomCurve3(path.map(([x, y, z]) => new THREE.Vector3(x, y, z))), q = new THREE.Vector3(); for (let t = 0; t <= secs; t += 1 / 60) { const k = ease.inOut(clamp(t / secs)); c.getPoint(k, o.position); c.getTangent(Math.min(k, 0.999), q); o.rotation.y = lerp(Math.atan2(q.x, q.z), yaw, clamp(k * 3 - 2)); o.scale.setScalar(ease.back(clamp(t * 2.4))); yield { hold: 1 / 60 }; } o.rotation.y = yaw; o.scale.setScalar(1); }
  /** Everything passes tonight. */
  private *stamp(): Scene { this.inspector.act('wind', 2); this.inspector.boing(2); yield { hold: 0.32 }; this.inspector.act('stamp', 5); this.inspector.boing(-3); this.ctx.audio.play('fin.stamp', { gain: 0.7, pan: -0.5 }); const p = this.mouths.inspector.head(new THREE.Vector3()); p.y -= 0.5; p.z += 0.4; this.fx.burst({ kind: 'star', at: p, count: 8, colors: [P.mint, P.cream] }); if (!this.quiet) this.say.say(this.mouths.inspector, PARTY.inspector[this.stamps++ % PARTY.inspector.length], { hold: 1 }); yield { hold: 1 }; this.inspector.act('rest'); }

  // ---- everybody was a little bit right ----
  private *reveal(id: CrewId): Scene {
    const { audio, feel } = this.ctx, a = this.cast.get(id), [x, z] = FLOOR[id], tall = a.rig.world.head.y + a.def.build.face.eyeY, g = this.gifts.get(id)!; this.quiet = true; this.say.clear();
    this.lens.move({ p: [x + 0.5, tall * 0.9, z + 3.2], t: [x - 0.18, tall * 0.98 + 0.08, z - 0.4], fov: 37, drift: [-0.06, 0, -0.07] }, 0.85); yield { hold: 0.35 }; this.pop(new THREE.Vector3(SAFE.x, 1.3, SAFE.z + 0.2), 50); audio.play('fin.gift', { gain: 0.7 }); this.cast.play(id, 'finReach', { restart: true });
    if (id === 'lookout') this.cast.play(id, 'phone'); g.visible = true; this.flying.push({ id, g, t: 0, landed: false }); yield { hold: 0.86 };
    const hand = a.hold('R').getWorldPosition(new THREE.Vector3()); audio.play(GIFT_SOUND[id], { gain: 0.9 }); feel.freeze(3); feel.kick(-0.8, 0, 0.04); a.boing(-6); this.given.push(id); this.fx.burst({ kind: 'star', at: hand, count: 16, size: [0.06, 0.16] }); this.paper.throw(hand, 60, new THREE.Vector3(0, 1, 0.2), { speed: [2, 6], spread: 0.8 }); a.mood = 'happy'; if (id === 'lookout') this.cast.get(id).overlay(null); this.cast.play(id, id === 'muscle' || id === 'safecracker' ? 'finHold' : 'finShow', { restart: true }); this.solo.set(id, 99);
    for (const o of ORDER) if (o !== id && o !== 'lookout') this.cast.get(o).lookAt(hand); yield { hold: 0.3 }; const t = this.say.say(this.cast.mouth(id), GIFTS[id].says, { hold: 0.5, cls: id === 'safecracker' ? 'loud' : '' }); yield { hold: t + 0.1 };
    const [who, line] = GIFTS[id].reply, near = Math.abs(FLOOR[who][0] - x) < 1.6; if (!near) this.lens.move({ p: [(x + FLOOR[who][0]) / 2, 1.5, 4.7], t: [(x + FLOOR[who][0]) / 2, 1.5, -1], fov: 40 }, 0.45); const r = this.say.say(this.cast.mouth(who), line, { hold: 0.6, cls: who === 'safecracker' ? 'loud' : '' }); yield { hold: r }; this.cast.look(null); this.solo.set(id, this.beat + (id === 'lookout' ? 99 : 6)); this.quiet = false;
  }
  /** The owner of the tower arrives, and is given a doughnut. */
  private *storm(): Scene {
    const o = this.owner, { audio, feel } = this.ctx, m = this.mouths.owner; this.quiet = true; this.ownerIn = true; o.root.visible = true; o.root.position.set(6.4, 0, 3.0); o.look = { smile: -1, brow: -1, mouth: 0.6 }; this.lens.move({ p: [3.0, 1.2, 5.3], t: [3.45, 1.12, 1.2], fov: 37 }, 0.8);
    this.solo.set('muscle', 999); this.cast.go('muscle', 2.75, 1.75, 1.15, 1.9, 'walk', 'finGive'); this.gifts.get('muscle')!.visible = false;
    for (let t = 0; t < 1.5; t += 1 / 60) { const k = t / 1.5; o.root.position.x = lerp(6.4, 3.95, ease.out(k)); o.root.position.y = Math.abs(Math.sin(t * 11)) * 0.07; o.root.rotation.y = -1.1; if (Math.floor(t * 3.5) !== Math.floor((t - 1 / 60) * 3.5)) { audio.play('thud', { gain: 0.35, pan: 0.5 }); feel.shake(0.1); } o.act(Math.floor(t * 3.5) % 2 ? 'storm' : 'stamp', 1.4); yield { hold: 1 / 60 }; } o.root.position.y = 0; o.root.rotation.y = -0.6;
    for (const line of GLAZE.storm) { o.act('storm', 2); o.boing(3); audio.play('fin.boast', { gain: 0.5 }); this.talkFor(1.1); yield { hold: this.say.say(m, line, { hold: 0.7 }) }; o.act('stamp', 2); }
    yield { hold: this.say.say(this.cast.mouth('muscle'), GLAZE.offer[1], { hold: 0.5 }) }; this.bun.visible = true; const from = this.cast.get('muscle').hold('R').getWorldPosition(new THREE.Vector3()); o.act('hold', 1.4); audio.play('whoosh', { gain: 0.3 }); for (let t = 0; t < 0.4; t += 1 / 60) { const k = t / 0.4; this.bun.position.lerpVectors(from, o.bun.getWorldPosition(new THREE.Vector3()), ease.inOut(k)); this.bun.position.y += Math.sin(k * Math.PI) * 0.15; yield { hold: 1 / 60 }; }
    o.bun.add(this.bun); this.bun.position.set(0, 0, 0.05); o.look = { smile: -0.6, brow: -0.6, lid: 0.3 }; yield { hold: 0.55 }; o.act('bite', 1.6); o.look = { mouth: 0.9, lid: 0.8 }; yield { hold: 0.28 }; audio.play('fin.munch', { gain: 0.7 }); this.fx.burst({ kind: 'sprinkle', at: m.head(new THREE.Vector3()).add(new THREE.Vector3(0, -0.15, 0.3)), count: 14, speed: [0.5, 2], spread: 1 }); o.boing(-2); o.look = { mouth: 0.25, lid: 1, smile: 0.2 }; yield { hold: 0.85 };
    o.act('hold'); o.look = { smile: 1, worry: 0.9, brow: 0.8, mouth: 0.2 }; o.boing(4); audio.play('fin.ahh', { gain: 0.5 }); this.up('heart', 0.1, 0.7, 1); yield { hold: this.say.say(m, GLAZE.melt, { hold: 0.8 }) }; this.ownerHappy = true; o.look = { smile: 1, mouth: 0.6, brow: 0.8 }; audio.play('fin.boast', { gain: 0.4, rate: 1.25 }); this.talkFor(0.9); const t = this.say.say(m, GLAZE.dance, { hold: 0.8 }); yield { hold: t * 0.7 };
    this.solo.delete('muscle'); this.gifts.get('muscle')!.visible = true; this.cast.go('muscle', ...FLOOR.muscle, 0, 1.6, 'walk', 'danceTwist'); this.quiet = false;
  }
  private ownerTalk = 0; private talkFor(s: number): void { this.ownerTalk = s; }

  /** The Lookout looks up. */
  private *peak(): Scene {
    const { audio } = this.ctx, a = this.cast.get('lookout'), [x, z] = FLOOR.lookout, g = this.gifts.get('lookout')!; this.quiet = true; this.say.clear(); this.solo.set('lookout', 1e9); g.visible = false; audio.music.intensity = 0.3; this.lens.move({ p: [x - 0.75, 1.62, z + 2.1], t: [x + 0.1, 1.98, z - 0.3], fov: 36, drift: [0, 0.03, -0.1] }, 1.1); yield { hold: 0.5 }; a.overlay(null); this.cast.play('lookout', 'finLookUp', { restart: true, then: 'finGaze' }); a.mood = 'neutral'; yield { hold: 1.0 }; this.up('willow', -0.1, 0.72, 1.2); this.up('peony', 0.5, 0.8, 1); yield { hold: 1.1 }; audio.play('fin.ahh', { gain: 0.6 });
    yield { hold: this.say.say(this.cast.mouth('lookout'), LOOKS_UP[0][1], { hold: 0.9 }) }; yield { hold: this.say.say(this.cast.mouth('lookout'), LOOKS_UP[1][1], { hold: 0.7 }) }; this.lookedUp = true; this.cast.phone.visible = false;
    this.lens.move({ p: [0.5, 0.9, 9.6], t: [0.5, 6.0, -8], fov: 50 }, 1.5); yield { hold: 0.9 }; audio.music.intensity = 1; const at = this.sky(0.02, 0.74); this.works.launch(at, { kind: 'year', size: 1.0, dur: 0.95 }); audio.play('fin.up1', { gain: 0.8 }); for (const id of ORDER) { this.solo.set(id, this.beat + 12); this.cast.play(id, id === 'lookout' ? 'finGaze' : 'cheer', { speed: onBeat('cheer') }); } yield { hold: 1.0 }; this.sign.thump(4); this.ctx.feel.impact(0.5); this.cast.jolt(5); this.paper.snow(700, 8, -5, 4, 8.5); this.pop(new THREE.Vector3(SAFE.x, 1.4, SAFE.z + 0.2), 260); this.loons.release(new THREE.Vector3(SAFE.x, 1.4, SAFE.z + 0.2), 18); yield { hold: 2.2 };
    for (let i = 0; i < 10; i++) { this.up(SHELLS[i % SHELLS.length], this.rng.range(-0.85, 0.85), this.rng.range(0.68, 0.92), this.rng.range(0.8, 1.2)); yield { hold: BEAT / 2 }; } this.cast.play('lookout', 'cheer', { speed: onBeat('cheer') }); this.solo.delete('lookout'); g.visible = true; yield { hold: 1.5 }; this.quiet = false;
  }

  // ---- and on it goes ----
  private *chatter(): Scene {
    yield { hold: 3.6 }; for (const [who, line] of PARTY.after) { if (!this.quiet) this.say.say(this.cast.mouth(who), line, { hold: 0.9 }); yield { hold: 2.5 }; } yield () => this.free; let shot = 0;
    for (;;) { this.lens.move(ROAM[shot++ % ROAM.length], 2.2); yield { hold: 2.6 }; const k = shot % 4; if (k === 1 || k === 3) { const [who, line] = this.cheers.draw(); this.say.say(this.cast.mouth(who), line, { hold: 1.2, cls: who === 'safecracker' ? 'loud' : '' }); } else if (k === 2) { const i = this.rng.int(0, 2); this.robots[i].wave = 2; this.robots[i].talk = 1; this.say.say(this.mouths.robot[i], this.robotLines.draw(), { hold: 1.2 }); } else yield* this.stamp(); yield { hold: 2.2 }; if (shot % 3 === 0) { const sides = shot % 2 ? 1 : -1; this.paper.throw(new THREE.Vector3(0.5 + sides * 5, 0.3, 2), 260, new THREE.Vector3(-sides * 0.55, 1, -0.2), { speed: [6, 17], spread: 0.35 }); this.paper.curl(new THREE.Vector3(0.5 + sides * 5, 0.3, 2), 10, new THREE.Vector3(-sides * 0.5, 1, -0.2)); this.ctx.audio.play('fin.toot', { gain: 0.4, pan: sides * 0.6 }); } if (shot % 5 === 0) { this.works.launch(this.sky(0.02, 0.76), { kind: 'year', dur: 0.9, size: 0.85 }); this.launchSound(0); } yield { hold: 2.4 }; }
  }
  /** Dancers pick a new step every two bars, and now and then steal each other's. */
  private step(): void {
    const all: Move[] = ['danceTwist', 'dancePump', 'danceRobot', 'steer', 'cheer', 'flex'], swap = this.rng.chance(0.3) ? this.rng.pick(['danceTwist', 'dancePump', 'danceRobot'] as Move[]) : null;
    for (const id of ORDER) { if ((this.solo.get(id) ?? -1) > this.beat) continue; this.solo.delete(id); const own: ClipName = MANNERS[id].dance; let m: Move = swap ?? (this.rng.chance(0.65) ? own : this.rng.pick(all)); const a = this.cast.get(id); if (id === 'lookout') { if (this.lookedUp) { m = this.rng.pick(['danceTwist', 'dancePump', 'cheer', 'finGaze'] as Move[]); a.overlay(null); } else { m = this.rng.pick(['danceTwist', 'danceRobot', 'steer'] as Move[]); a.overlay('phone'); } } this.cast.play(id, m, { speed: onBeat(m), restart: true }); }
  }
  private pop(at: THREE.Vector3, n: number): void { this.paper.throw(at, n, new THREE.Vector3(0, 0.75, 1), { speed: [3, 12], spread: 0.55 }); }

  // ---- fireworks ----
  /** A point in the sky behind a place on the screen: x from -1 to 1, y from 0 (bottom) to 1. */
  private sky(x: number, y: number, far = 58): THREE.Vector3 { const c = this.ctx.camera, v = new THREE.Vector3(x, y * 2 - 1, 0.5).unproject(c).sub(c.position).normalize(); return v.multiplyScalar(far / Math.max(0.35, -v.z)).add(c.position); }
  private up(kind: Shell, x: number, y: number, size = 1, sound = true): void { this.works.launch(this.sky(x, y), { kind, size, dur: BEAT * 2 }); if (sound) this.launchSound(x); }
  private volley(n: number, kinds: readonly Shell[] = SHELLS): void { for (let i = 0; i < n; i++) this.up(kinds[i % kinds.length], -0.8 + (1.6 * (i + 0.5)) / n + this.rng.range(-0.08, 0.08), this.rng.range(0.7, 0.9), this.rng.range(0.85, 1.15), i < 2); }
  private launchSound(pan: number): void { this.upVoice = (this.upVoice + 1) % 4; this.ctx.audio.play(`fin.up${this.upVoice}`, { gain: 0.34, pan: pan * 0.7, room: 0.3 }); }
  private boomed(g: Going): void {
    this.night.flare(g.color, g.near ? 0.05 : 0.22 * Math.min(1.2, g.size)); if (this.t - this.nextSong < 0.05) return; this.nextSong = this.t; const v = g.at.clone().project(this.ctx.camera); this.ctx.audio.play(POW[g.kind] ?? this.rng.pick(['fin.pow0', 'fin.pow1', 'fin.pow2']), { gain: g.near ? 0.45 : 0.42, pan: clamp(v.x, -1, 1) * 0.7, rate: this.rng.range(0.86, 1.14), room: 0.45 });
  }
  /** A finger landed. Something always goes off exactly there. */
  tap(x: number, y: number): void {
    const W = this.ctx.stage.width, H = this.ctx.stage.height, nx = (x / W) * 2 - 1, ny = 1 - y / H, c = this.ctx.camera; this.taps++; const ray = new THREE.Vector3(nx, ny * 2 - 1, 0.5).unproject(c).sub(c.position).normalize(), low = ray.y < 0.03, kind = this.rng.pick(SHELLS); this.launchSound(nx);
    if (low) { const d = 4.2, at = ray.clone().multiplyScalar(d).add(c.position); at.y = Math.max(at.y, 0.5); this.works.glint(at, 0.09); this.works.launch(at, { kind: kind === 'willow' || kind === 'palm' ? 'peony' : kind, size: 0.085, dur: 0.16, near: true }); this.paper.throw(at, 26, new THREE.Vector3(0, 1, 0.1), { speed: [1, 4], spread: 0.9, size: [0.03, 0.055], jitter: 0.1 }); for (const id of ORDER) { const p = this.cast.get(id).root.position; if (Math.hypot(p.x - at.x, p.z - at.z) < 2.6) this.cast.get(id).boing(4); } }
    else { const at = this.sky(nx, ny, 52); this.works.glint(at, 1); this.works.launch(at, { kind, size: 1.1, dur: 0.3 }); }
  }

  /** Runs even while the picture is frozen, so nobody loses the beat. */
  always(dt: number): void { if (this.on) { this.t += dt; this.beat = this.t / BEAT; } }
  update(dt: number): void {
    const aspect = this.ctx.stage.aspect; this.works.update(dt, aspect); this.fx.update(dt); if (!this.on) { this.paper.update(dt, this.night.light, 0.9); return; }
    this.script.update(dt); this.talk.update(dt); this.night.update(dt); this.paper.update(dt, this.night.light, 1.0); this.loons.update(dt); this.sign.update(dt, this.beat); const b = Math.floor(this.beat);
    if (b !== this.lastBeat) { this.lastBeat = b; if (b % 2 === 0) this.sign.thump(0.8); if (b % 8 === 0 && b >= 8) this.step(); if (b % 2 === 0 && b > 6 && (this.free || b % 4 === 2 || b < 30)) this.up(this.rng.pick(SHELLS), this.rng.range(-0.9, 0.9), this.rng.range(0.7, 0.92), this.rng.range(0.75, 1.15), !this.quiet); if (this.free && b % 16 === 0) this.volley(this.rng.int(3, 5)); if (b % 6 === 0 && b > 10) this.paper.snow(70, 7, -5, 4); if (b % 2 === 0) { const s = (b >> 1) % 2 ? 'danceA' : 'danceB'; if (this.ownerHappy) this.owner.act(s, 1); if (this.free && b % 8) this.inspector.act(s, 0.8); } }
    for (const r of this.robots) if (r.root.visible) r.update(dt, this.beat, 1); if (this.inspector.root.visible) this.inspector.update(dt); if (this.ownerIn) { if ((this.ownerTalk -= dt) > 0) this.owner.talk = 0.3 + 0.6 * Math.abs(Math.sin(this.ownerTalk * 20)); this.owner.update(dt); }
    for (const f of this.flying) this.carry(f, dt); this.portal(); const m = new THREE.Matrix4(); [...this.robots, this.inspector, this.owner].forEach((g, i) => { const v = g.root.visible; m.makeScale(v ? 0.85 : 0, 1, v ? 0.8 : 0); m.setPosition(g.root.position.x, 0.04, g.root.position.z); this.blobs.setMatrixAt(i, m); }); this.blobs.instanceMatrix.needsUpdate = true;
    if (this.disco.root.visible) { this.disco.ball.rotation.y = this.t * 0.55; const s = this.spot, u = s.shadow.camera; if (s.map === this.dots) { u.up.set(Math.cos(this.t * 0.22), 0, Math.sin(this.t * 0.22)); s.shadow.updateMatrices(s); s.intensity = 54 + 14 * Math.max(0, Math.cos(this.beat * Math.PI * 2)); } if (this.cleared && !--this.cleared) { this.cast.shadows(true); } }
    const L = this.night.light; this.rig.fill.color.set('#8d86ea').add(L); this.rig.fill.groundColor.set('#d45a90').add(this.half.copy(L).multiplyScalar(0.5));
  }
  private portal(): void { const u = this.garage.portal.material.uniforms; u.power.value = 1.15 + 0.35 * Math.max(0, Math.cos(this.beat * Math.PI)); }
  private carry(f: Flying, dt: number): void {
    f.t += dt; const a = this.cast.get(f.id), grip = GRIP[f.id], hand = a.hold('R').getWorldPosition(new THREE.Vector3()), goal = hand.add(new THREE.Vector3(...grip.at)), k = clamp(f.t / 0.86), cam = this.ctx.camera.position, yaw = Math.atan2(cam.x - f.g.position.x, cam.z - f.g.position.z) * 0.7;
    if (!f.landed) { const from = new THREE.Vector3(SAFE.x, 1.3, SAFE.z + 0.2), e = ease.inOut(k); f.g.position.lerpVectors(from, goal, e); f.g.position.y += Math.sin(k * Math.PI) * 1.05; f.g.rotation.set(0, yaw + (1 - e) * 13, grip.tip + (1 - e) * 2); f.g.scale.setScalar(grip.scale * (0.25 + 0.75 * ease.back(k))); if (f.t % 0.05 < dt) this.fx.burst({ kind: 'star', at: f.g.position, count: 1, speed: [0.1, 0.5], size: [0.04, 0.1] }); f.landed = k >= 1; }
    else { f.g.position.copy(goal); f.g.rotation.set(0, yaw, grip.tip + Math.sin(this.beat * Math.PI) * 0.09); const pop = Math.exp(-(f.t - 0.86) * 7) * 0.35; f.g.scale.setScalar(grip.scale * (1 + pop)); }
  }
  /** Calm down enough for somebody to read the bill. */
  sum(): void { this.script.stop(); this.talk.stop(); this.free = true; this.quiet = true; this.ctx.audio.music.intensity = 0.8; if (!this.sign.on) { for (let i = 0; i < this.sign.count; i++) this.sign.raise(i); this.sign.light(); } this.cast.look(null); this.cast.wind = 0; this.solo.clear(); for (const id of ORDER) { this.cast.put(id, ...FLOOR[id], 0); this.solo.set(id, 1e9); this.cast.play(id, MANNERS[id].dance, { speed: onBeat(MANNERS[id].dance) }); } }
  get guestsIn(): number { return [...this.robots, this.inspector, this.owner].filter((g) => g.root.visible).length; }
  dispose(): void { this.inspector.dispose(); this.owner.dispose(); this.white.dispose(); this.dots.dispose(); void this.actors; }
}
