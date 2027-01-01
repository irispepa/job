import * as THREE from 'three';
import './safecracker.css';
import type { GameContext, GameModule } from '../../core/types';
import type { Touch } from '../../core/input';
import type { LoopHandle } from '../../audio/audio';
import { Actor } from '../../characters/actor';
import { CLIPS } from '../../characters/clips';
import { Timeline } from '../../core/timeline';
import { Spring, clamp, damp, ease, lerp, smooth } from '../../core/math';
import { LightRig } from '../../kit/lighting';
import { Fx } from '../../kit/fx';
import { P } from '../../kit/palette';
import { glowMaterial, toyMaterial, toyMaterialOwn } from '../../kit/materials';
import { h, ICON } from '../../ui/ui';
import { COLS, Puzzle, TRAY, bend, type Change, type Dir, type Move } from './sim';
import { advise, routes, type Route } from './solver';
import { LEVELS, PAR } from './levels';
import { LINES, RESULT, ROBOT, SHUTTER } from './lines';
import { SKINS, backPoster, buildChamber, buildDoor, namePlate, remoteOnCushion, safePlate, safeParts } from './safe';
import { ClockView, Furniture, LockView, PieceView, Shapes, lightSpill, shutter } from './views';
import { Laser, litToy, litWorld } from './laser';
import { defineSounds } from './sounds';
import { BEAM_Z, DOOR, FIXED_Z, INNER, K, TRAY_X, TRAY_Y, cellX, cellY } from './space';

type Phase = 'intro' | 'play' | 'alarm' | 'open' | 'end';
type Shout = keyof typeof LINES;
const SOLVED = 'safecracker.solved', BEST = 'safecracker.best', MOVES = 'safecracker.moves', ALARMS = 'safecracker.alarms', N = LEVELS.length;
const FOV = 20, PITCH = 31 * Math.PI / 180, YAW = -4 * Math.PI / 180, UNIT = 60, SPOT = new THREE.Vector3(-6.05, -4.5, 0.55), SIZE = 3.35;

class Safecracker implements GameModule {
  private ctx!: GameContext; private rig!: LightRig; private fx = new Fx(['spark', 'star', 'puff', 'confetti']); private time = new Timeline(); private clock = 0;
  private phase: Phase = 'intro'; private n = 0; private puzzle!: Puzzle; private known: Route[] = []; private shapes!: Shapes; private best = Infinity;
  // the safe
  private chamber!: THREE.Group; private within = new THREE.Group(); private safe = new THREE.Group(); private door = new THREE.Group(); private board = new THREE.Group(); private cover = new THREE.Group(); private wheel!: THREE.Mesh; private plate!: ReturnType<typeof namePlate>; private nextPlate!: ReturnType<typeof namePlate>; private decoy = new THREE.Group(); private prize!: THREE.Group;
  private enamel = toyMaterialOwn(); private nextEnamel = toyMaterialOwn(); private velvet = litWorld('fabric'); private brass = litWorld('gold'); private toy = litToy(); private laser = new Laser(); private spill = lightSpill(); private blinds!: THREE.Mesh; private notice!: ReturnType<typeof namePlate>; private tray!: THREE.Mesh; private trayX = 7;
  private furniture: Furniture | null = null; private pieces: PieceView[] = []; private locks: LockView[] = []; private clocks: ClockView[] = [];
  private jolt = new Spring(0, 0, 260, 9); private leak = 0; private rays = 0; private hingeAngle = 0;
  // camera
  private home = { pos: new THREE.Vector3(), at: new THREE.Vector3() }; private zoom = 1; private wide = new Spring(0, 0, 60, 15); private lean = new THREE.Vector2(); private leanTo = new THREE.Vector2();
  // hands
  private touch: Touch | null = null; private held: PieceView | null = null; private dragging = false; private over: number | null = null; private grabAt = new THREE.Vector2(); private warned = false; private litKnown = new Set<number>(); private trippedKnown = new Set<number>(); private goalRing!: THREE.Mesh; private ringWant = 0; private ringAt = new THREE.Vector2();
  // company
  private actor!: Actor; private spot = SPOT.clone(); private duck = new Spring(0, 0, 130, 15); private act = 0; private peer = 0; private say!: HTMLElement; private sayLeft = 0; private bot!: HTMLElement; private botLeft = 0; private speaker: 'safecracker' | 'robot' | null = null; private gaze = new THREE.Vector3();
  private stuck = 0; private patience = 38; private idle = 0; private hintGlow = 0; private alarmLeft = 0; private alarmsHere = 0; private db = 96; private hum: LoopHandle | null = null; private siren: LoopHandle | null = null;
  private undoBtn!: HTMLButtonElement; private againBtn!: HTMLButtonElement; private row!: HTMLElement; private lesson = ''; private asking = false; private offered = false; private hurry = 1;
  private bot2 = { on: false, wait: 0, script: [] as Array<() => void> }; private offs: Array<() => void> = []; private paused = false; private keyPower = 3.1;

  // ---- setting up ----
  async mount(ctx: GameContext): Promise<void> {
    this.ctx = ctx; const { scene, save, ui, audio } = ctx; defineSounds(audio); ctx.feel.scale = 3; ui.layer.classList.add('sc');
    this.rig = new LightRig(scene, ctx.stage, { key: '#ffdca6', keyPower: this.keyPower, keyFrom: [-6, 11, 9], sky: '#b9b4ff', ground: '#a4485c', fill: 0.85, haze: '#3a1c48', hazeNear: 23, hazeFar: 52, shadowSize: 6.4, environment: 0.62 });
    Object.assign(ctx.stage.look, { bloom: 0.62, bloomThreshold: 1.25, vignette: 0.42, saturation: 1.1, exposure: 1.04 });
    this.shapes = new Shapes(); ctx.progress(0.1); this.chamber = await buildChamber((k) => ctx.progress(0.1 + k * 0.45)); scene.add(this.chamber);
    const parts = safeParts(), shadow = (m: THREE.Mesh, cast = true) => { m.castShadow = cast; m.receiveShadow = true; return m; };
    // the same safe twice: the one in hand, and the next one waiting inside it
    const shell = (enamel: THREE.Material, plate: THREE.Mesh, cast: boolean) => { const g = new THREE.Group(); g.add(shadow(new THREE.Mesh(parts.body, enamel), cast), shadow(new THREE.Mesh(parts.trim, toyMaterial()), false), shadow(new THREE.Mesh(parts.feet, toyMaterial()), cast)); const c = new THREE.Group(), w = new THREE.Mesh(parts.wheel, toyMaterial()); w.position.set(1.6, 0.15, 1.5); c.add(shadow(new THREE.Mesh(parts.cover, enamel), cast), shadow(new THREE.Mesh(parts.coverTrim, toyMaterial()), false), shadow(w, cast), plate); return { g, c, w }; };
    this.plate = safePlate(); this.nextPlate = safePlate(); const a = shell(this.enamel, this.plate.mesh, true), b = shell(this.nextEnamel, this.nextPlate.mesh, true); this.cover = a.c; this.wheel = a.w; this.safe.add(a.g, a.c); this.decoy.add(b.g, b.c);
    const d = await buildDoor(); d.velvet.material = this.velvet; for (const m of d.frame.children as THREE.Mesh[]) if (m !== d.velvet && m.name === 'static-gold') m.material = this.brass; ctx.progress(0.7);
    const leaf = new THREE.Group(); leaf.position.x = -DOOR.hinge; leaf.add(d.frame, backPoster(), this.board); this.board.add(this.laser.group); this.door.position.x = DOOR.hinge; this.door.add(leaf); this.safe.add(this.door); scene.add(this.safe);
    this.goalRing = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.58, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(P.lemon).multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); this.goalRing.position.z = 0.12; this.board.add(this.goalRing);
    this.within.add(this.chamber.clone(), this.decoy); this.prize = remoteOnCushion(); this.prize.position.y = -0.6; this.within.add(this.prize); this.within.scale.setScalar(K); this.within.position.set(INNER.x, INNER.y, INNER.z); this.within.visible = false; scene.add(this.within);
    this.spill.mesh.position.z = 0.4; scene.add(this.spill.mesh); this.tray = shadow(new THREE.Mesh(this.shapes.tray, toyMaterial())); this.tray.position.set(TRAY_X + this.trayX, TRAY_Y, 0.22); scene.add(this.tray);
    this.blinds = shadow(new THREE.Mesh(shutter(), toyMaterial()), false); this.blinds.visible = false; this.notice = namePlate(SHUTTER, 5.6, 1.15, [0, 0.35, 0.36], P.cream, P.ink); this.notice.mesh.rotation.z = -0.035; this.blinds.add(this.notice.mesh); this.safe.add(this.blinds); scene.add(this.fx.group);
    this.actor = new Actor('safecracker', save.data.worn.safecracker); this.actor.root.scale.setScalar(SIZE); this.actor.root.rotation.set(-0.34, 0.16, 0); scene.add(this.actor.root); this.actor.root.position.copy(this.spot); ctx.progress(0.85);
    this.hud(); this.fit(); this.offs.push(ctx.stage.onResize(() => this.fit()), ctx.input.on('down', (t) => this.down(t)), ctx.input.on('move', (t) => this.move(t)), ctx.input.on('up', (t) => this.up(t)));
    this.hum = audio.loop('hum'); const notes = save.data.notes, at = clamp(Math.floor(notes[SOLVED] ?? 0), 0, N - 1); if (!at) save.change((s) => { s.notes[MOVES] = 0; s.notes[ALARMS] = 0; });
    this.load(at); this.warm(); this.enter(true); audio.prepare(['pieceTurn', 'pieceUp', 'pieceDown', 'lockLit', 'charge', 'clunk', 'boltBack', 'beamOn']);
  }
  /** Show everything once while compiling, so nothing stutters later. */
  private warm(): void { this.within.visible = true; this.blinds.visible = true; this.spill.set(0.01, 0.01, 0); this.fx.warm(); this.time.after(0.02, () => { if (this.phase !== 'open' && this.phase !== 'end') this.within.visible = false; if (this.phase !== 'alarm') this.blinds.visible = false; }); }

  private hud(): void {
    const { ui, save } = this.ctx; this.row = h('div', 'sc-safes', '', ui.layer); this.row.dataset.act = 'safes'; for (let i = 0; i < N; i++) { const e = h('i', '', '', this.row), s = 27 - i * 1.9; e.style.width = `${s}px`; e.style.height = `${s * 0.92}px`; }
    if ((save.data.notes[BEST] ?? 0) > 0) { this.row.classList.add('live'); this.row.addEventListener('click', () => this.pick()); }
    this.say = h('div', 'sc-say', '', ui.layer); this.bot = h('div', 'sc-bot', '', ui.layer);
    const b = h('div', 'sc-btns', '', ui.layer), again = '<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 1 1-7.700 5.800" fill="none" stroke="#24142f" stroke-width="3.400" stroke-linecap="round"/><path d="M13.500 0v8L7 4z" fill="#24142f"/></svg>';
    this.undoBtn = ui.round(ICON.undo, 'Undo', () => this.back(), b); this.againBtn = ui.round(again, 'Start this safe again', () => this.fresh(), b);
  }
  private showProgress(): void { [...this.row.children].forEach((e, i) => { e.className = i < this.n ? 'done' : i === this.n ? 'now' : ''; }); this.row.setAttribute('aria-label', `Safe ${Math.min(this.n + 1, N)} of ${N}`); }
  /** After a win, any safe can be revisited. */
  private pick(): void {
    if (this.phase !== 'play' || this.asking) return; this.cancelDrag(); this.asking = true; const top = Math.min(N, Math.max(this.ctx.save.data.notes[BEST] ?? 0, this.n + 1)), veil = h('div', 'sc-pick', '', this.ctx.ui.layer), c = h('div', 'card', '<h2 class="big">Which safe?</h2>', veil), r = h('div', 'row', '', c), shut = () => { veil.remove(); this.asking = false; };
    for (let i = 0; i < N; i++) { const b = this.ctx.ui.button(String(i + 1), () => { shut(); if (i === this.n) return; this.ctx.save.change((s) => { s.notes[SOLVED] = i; }); this.load(i); this.enter(false); }, `small ${i === this.n ? '' : 'plain'}`, r); b.disabled = i >= top; }
    veil.addEventListener('click', (e) => { if (e.target === veil) shut(); });
  }

  /** Aim the camera so a cell is always the same size on the glass, whatever height iOS admits to. */
  private fit(): void {
    const cam = this.ctx.camera, W = this.ctx.input.width, H = this.ctx.input.height, k = Math.min(1, W / 874), goalX = W - 377 * k, goalY = H * 0.5 - (H > 370 ? 7 : 8);
    cam.fov = (2 * Math.atan(Math.tan((FOV / 2) * Math.PI / 180) * (H / 402)) * 180) / Math.PI; cam.near = 0.2; cam.far = 90; cam.aspect = W / H;
    // look straight at the board, then slide the picture sideways like a view camera, so its edges stay upright
    cam.setViewOffset(W, H, W / 2 - goalX, H / 2 - goalY, W, H); cam.updateProjectionMatrix();
    const dir = new THREE.Vector3(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH)), at = new THREE.Vector3(0, 0, BEAM_Z), v = new THREE.Vector3(); let dist = 21;
    for (let i = 0; i < 12; i++) { cam.position.copy(at).addScaledVector(dir, dist); cam.lookAt(at); cam.updateMatrixWorld(); const a = v.set(-3.5, 0, BEAM_Z).project(cam).x, b = v.set(3.5, 0, BEAM_Z).project(cam).x; dist *= ((b - a) * W) / 2 / (7 * UNIT * k); }
    this.home.pos.copy(at).addScaledVector(dir, dist); this.home.at.copy(at); this.shoot();
  }
  /** Place the camera: home, pulled toward the point where all the safes meet, plus a little lean. */
  private shoot(): void {
    const cam = this.ctx.camera, z = this.zoom, w = this.wide.x; cam.position.copy(this.home.pos); const at = V.copy(this.home.at); cam.position.addScaledVector(D.copy(cam.position).sub(at), w); cam.position.x += this.lean.x; cam.position.y += this.lean.y; at.x += this.lean.x * 0.75; at.y += this.lean.y * 0.75;
    cam.position.z = FIXED_Z + (cam.position.z - FIXED_Z) * z; cam.position.x *= z; cam.position.y *= z; at.z = FIXED_Z + (at.z - FIXED_Z) * z; at.x *= z; at.y *= z; cam.lookAt(at); const fog = this.ctx.scene.fog as THREE.Fog; fog.near = 23 * z; fog.far = 52 * z;
  }

  // ---- safes ----
  private load(n: number): void {
    this.n = n; this.puzzle = new Puzzle(LEVELS[n], this.ctx.links.active); this.known = routes(this.puzzle.level); this.best = Infinity; this.time.clear(); this.fx.group.position.set(0, 0, 0);
    this.furniture?.group.removeFromParent(); this.furniture?.gears.dispose(); this.furniture?.bolts.dispose(); (this.furniture?.group.children[0] as THREE.Mesh | undefined)?.geometry.dispose(); this.furniture?.nozzle.geometry.dispose(); for (const p of this.pieces) p.group.removeFromParent(); for (const l of this.locks) { l.group.removeFromParent(); l.mat.dispose(); } for (const c of this.clocks) c.mesh.removeFromParent();
    const L = this.puzzle.level; this.furniture = new Furniture(L, this.shapes, this.toy, glowMaterial(P.mint, 2.2)); this.board.add(this.furniture.group); let slot = 0;
    this.pieces = this.puzzle.pieces.map((p) => { const v = new PieceView(p, this.shapes, this.toy, p.loose ? slot++ : 0); this.board.add(v.group); return v; }); this.locks = L.locks.map((c) => { const v = new LockView(c, this.shapes, this.toy); this.board.add(v.group); return v; }); this.clocks = L.sensors.map((c) => { const v = new ClockView(c, this.shapes, this.toy); this.board.add(v.mesh); return v; });
    const skin = SKINS[n], next = SKINS[Math.min(n + 1, N - 1)]; this.enamel.color.set(skin.enamel); this.velvet.color.set(skin.velvet); this.nextEnamel.color.set(next.enamel); this.plate.show(n); this.nextPlate.show(n + 1); this.decoy.visible = n < N - 1; this.prize.visible = n === N - 1;
    this.laser.clear(); this.laser.boost = 0; this.litKnown.clear(); this.trippedKnown.clear(); this.hingeAngle = 0; this.leak = this.rays = 0; this.zoom = 1; this.wide.snap(0); this.cover.visible = true; this.cover.position.set(0, 0, 0); this.cover.rotation.set(0, 0, 0); this.safe.visible = true; this.within.visible = false; this.held = null; this.touch = null; this.dragging = false; this.stuck = 0; this.patience = 38; this.alarmsHere = 0; this.offered = false; this.hurry = 1; this.jolt.snap(0); this.showProgress(); this.buttons(); this.setCasting(true);
    const loose = this.puzzle.level.pieces.some((p) => p.loose); this.trayX = loose ? 0 : 7; this.tray.position.x = TRAY_X + 7; for (const v of this.pieces) { if (v.piece.at === TRAY) v.slide(7, true); }
  }
  private setCasting(on: boolean): void { this.safe.children[0].children.forEach((m) => { if (m !== this.safe.children[0].children[1]) m.castShadow = on; }); }
  /** Cover off, tray in, laser on. */
  private enter(first: boolean): void {
    const { audio, ui } = this.ctx; this.phase = 'intro'; ui.prompt(null); this.actor.play('idle'); const t = this.time, q = first ? 0.35 : 0.12;
    if (!first) { this.duck.snap(-3.4); this.duck.target = 0; this.actor.boing(9); } else this.duck.snap(0);
    t.after(q, () => { audio.play('pieceTurn', { rate: 0.7 }); t.tween(0.34, (k) => { this.wheel.rotation.z = -k * 2.6; this.cover.position.z = -0.05 * Math.sin(k * Math.PI); }, ease.inOut); });
    t.after(q + 0.34, () => { // off it comes
      audio.play('clang', { gain: 0.6, rate: 0.8 }); this.ctx.feel.shake(0.22); this.jolt.kick(3); this.fx.burst({ kind: 'puff', at: new THREE.Vector3(0, -2.6, 1), count: 12, size: [0.5, 1.2], speed: [2, 6], spread: 1.4, colors: [P.paper, P.blush] });
      t.tween(0.62, (k) => { this.cover.position.set(0.5 * k, 1.1 * Math.sin(Math.min(1, k * 1.5) * Math.PI) - 11.5 * k * k, 2.6 * k); this.cover.rotation.set(0.9 * k, 0.12 * k, -0.35 * k); }, ease.linear, () => { this.cover.visible = false; audio.play('thud', { gain: 0.7 }); this.ctx.feel.shake(0.15); });
    });
    t.after(q + 0.62, () => { this.trayIn(); this.furniture!.speed = 3; });
    t.after(q + 0.86, () => { audio.play('beamOn', { gain: 0.6 }); this.laser.show(this.puzzle.trace); this.syncKnown(); this.phase = 'play'; this.greet(first); this.buttons(); });
  }
  private trayIn(): void { this.trayX = this.puzzle.level.pieces.some((p) => p.loose) ? 0 : 7; for (const v of this.pieces) v.slide(0); if (this.trayX === 0) this.ctx.audio.play('whoosh', { gain: 0.35 }); }
  private trayOut(): void { this.trayX = 7; for (const v of this.pieces) if (v.piece.at === TRAY) v.slide(7); }
  private greet(first: boolean): void {
    const { ui, save, links } = this.ctx, L = LEVELS[this.n], resumed = first && this.n > 0;
    if (L.hard && links.active) { const v = this.pieces.find((p) => p.piece.face)!; ui.toast('Spare mirror: one robot face'); ui.sayOne('muscle', 'active', links.link!.active); this.time.after(3.2, () => { v.pop(6); this.botSay(ui.draw('bot.hello', ROBOT.hello), v); }); return; }
    if (L.hard && !this.offered && !links.active && links.link && !LEVELS[this.n - 1].hard) { this.offer(); return; }
    if (resumed) this.shout('back'); else if (this.n === 0 && !save.data.won.safecracker) this.shout('hello'); else this.speak(LINES.open[this.n]);
    this.tip();
  }
  /** The Muscle can help here. The board stays still until the player chooses. */
  private offer(): void {
    const { ui, links } = this.ctx, l = links.link!; this.sayLeft = 0; this.offered = true; this.asking = true; void ui.sayOne(l.from, 'offer', l.offer); this.time.after(0.5, () => { if (this.phase !== 'play') { this.asking = false; return; } ui.help(l, () => { this.asking = false; void ui.sayOne('muscle', 'long', LINES.muscleLong, { urgent: true }); this.time.after(2.6, () => this.speak(LINES.open[this.n])); }); });
  }
  private tip(): void {
    const { ui, save } = this.ctx, show = (key: string, text: string) => { if (!save.hasSeen(`safecracker.${key}`)) { ui.prompt(text); this.lesson = key; } }; this.lesson = '';
    if (this.n === 0) show('turn', 'Tap the mirror to turn it'); else if (this.n === 1) show('chain', 'Light the lock. Not every mirror helps'); else if (this.n === 2) show('place', 'Drag a mirror into a brass ring'); else if (this.n === 3) show('split', 'Two locks. The pink crystal makes two beams'); else if (this.n === 4) show('clock', 'Keep the light off the sleeping clocks'); else ui.prompt(null);
  }
  private learned(key: string): void { const k = `safecracker.${key}`; if (!this.ctx.save.hasSeen(k)) this.ctx.save.markSeen(k); this.ctx.ui.prompt(null); }

  // ---- voices ----
  private shout(key: Shout, style = ''): void { this.speak(this.ctx.ui.draw(`sc.${key}`, LINES[key]), style); }
  private speak(text: string, style = ''): void {
    const { audio, ui } = this.ctx; if (ui.speaking && style !== 'alarm') return; this.hushBot(); this.say.textContent = text; this.say.className = `sc-say on ${style}`; this.sayLeft = audio.voice.speak('safecracker', text) + (style === 'hint' ? 2.4 : 1.3); this.speaker = 'safecracker'; this.db = Math.max(this.db, 104 + text.length * 0.5 + this.ctx.rng.range(0, 9)); this.actor.boing(4);
  }
  private botSay(text: string, v?: PieceView): void {
    const { audio, ui } = this.ctx; if (ui.speaking || (this.speaker === 'safecracker' && this.sayLeft > 1.2)) return; if (!v && !this.pieces.some((q) => q.piece.face)) return; this.bot.textContent = text; this.bot.classList.add('on'); this.botLeft = audio.voice.speak('robot', text) + 1.3; this.speaker = 'robot';
  }
  private hushBot(): void { this.botLeft = 0; this.bot.classList.remove('on'); }
  private toScreen(x: number, y: number, z = BEAM_Z): { x: number; y: number } { const c = this.ctx.camera; c.updateMatrixWorld(); V.set(x, y, z).project(c); return { x: ((V.x + 1) / 2) * this.ctx.input.width, y: ((1 - V.y) / 2) * this.ctx.input.height }; }
  private toBoard(x: number, y: number, z: number, out: THREE.Vector2): THREE.Vector2 { const c = this.ctx.camera; c.updateMatrixWorld(); V.set((x / this.ctx.input.width) * 2 - 1, 1 - (y / this.ctx.input.height) * 2, 0.5).unproject(c).sub(c.position); const k = (z - c.position.z) / V.z; return out.set(c.position.x + V.x * k, c.position.y + V.y * k); }

  // ---- thumbs ----
  private get ready(): boolean { return this.phase === 'play' && !this.asking && !this.paused && !this.puzzle.solved; }
  private near(x: number, y: number, reach: number): PieceView | null { let hit: PieceView | null = null, best = reach; for (const v of this.pieces) { const d = Math.hypot(v.px - x, v.py - y); if (d < best) { best = d; hit = v; } } return hit; }
  private down(t: Touch): void {
    if (this.phase === 'open' && !this.asking) this.hurry = 1.9; if (!this.ready || this.touch) return; this.toBoard(t.x, t.y, 0.5, G2); const v = this.near(G2.x, G2.y, 0.74);
    if (!v) { if (t.x < 250 && t.y > 90 && t.y < this.ctx.input.height - 76) this.prod(); return; }
    this.touch = t; this.held = v; this.dragging = false; this.warned = false; v.lift(); this.grabAt.set(v.px - G2.x, v.py - G2.y); v.goal.set(v.px, v.py); this.ctx.audio.play('pieceUp', { gain: 0.5 }); this.idle = 0; v.wiggle = 0;
  }
  private move(t: Touch): void {
    const v = this.held; if (t !== this.touch || !v) return; if (!this.dragging && t.travel > 11) { if (v.piece.loose) this.startDrag(v); else if (!this.warned) { this.warned = true; this.ctx.audio.play('clang', { gain: 0.25, rate: 1.5 }); v.pop(-4); v.wiggle = 0.35; if (this.ctx.rng.chance(0.6)) this.shout('bolted'); } }
    if (this.dragging) this.carry(t); else if (!v.piece.loose) { this.toBoard(t.x, t.y, 0.5, G2); const dx = G2.x + this.grabAt.x - cellX(v.piece.at), dy = G2.y + this.grabAt.y - cellY(v.piece.at), d = Math.hypot(dx, dy), k = d > 0 ? (0.12 * Math.tanh(d * 2)) / d : 0; v.goal.set(cellX(v.piece.at) + dx * k, cellY(v.piece.at) + dy * k); }
  }
  private startDrag(v: PieceView): void { this.dragging = true; this.over = null; this.laser.show(this.puzzle.preview(v.piece.id, null), this.puzzle.trace); if (v.piece.face && this.ctx.rng.chance(0.45)) this.botSay(this.ctx.ui.draw('bot.lift', ROBOT.lift), v); }
  /** The piece rides above the thumb so it can be seen, and the light shows where it would go. */
  private carry(t: Touch): void {
    const v = this.held!; this.toBoard(t.x, t.y, 0.9, G2); const rise = smooth(clamp((t.travel - 8) / 50)); v.goal.set(G2.x + this.grabAt.x * (1 - rise), G2.y + this.grabAt.y * (1 - rise) + 0.72 * rise); const to = this.dropTarget(v.goal.x, v.goal.y, v) ?? this.dropTarget(G2.x, G2.y, v); // the mirror rides above the thumb, but a thumb on a ring means that ring
   
    if (to !== this.over) { this.over = to; const L = this.ctx.audio; if (to !== null && to !== TRAY) { L.play('tick', { gain: 0.5, rate: 1.1 }); this.ringAt.set(cellX(to), cellY(to)); } this.laser.show(this.puzzle.preview(v.piece.id, to), this.puzzle.trace); } this.ringWant = this.over !== null && this.over !== TRAY ? 1 : 0;
  }
  private dropTarget(x: number, y: number, v: PieceView): number | null { if (x > 3.72) return TRAY; let best = 0.82, to: number | null = null; for (const s of this.puzzle.level.sockets) { const d = Math.hypot(cellX(s) - x, cellY(s) - y) - (s === this.over ? 0.16 : 0); if (d < best) { best = d; to = s; } } void v; return to; }
  private up(t: Touch): void {
    if (t.cancelled && t === this.touch) return this.cancelDrag();
    const v = this.held; if (t !== this.touch || !v) return; this.touch = null; this.held = null; v.drop(); this.ringWant = 0;
    if (!this.dragging) { if (t.travel < 26) this.turn(v); return; }
    this.dragging = false; const to = this.over; this.over = null; if (to === null || to === v.piece.at || !this.ready) { this.laser.show(this.puzzle.trace); this.ctx.audio.play('pieceDown', { gain: 0.35, rate: 1.2 }); return; }
    this.commit(this.puzzle.play({ kind: 'place', id: v.piece.id, to }), v); this.ctx.audio.play('pieceDown', { gain: 0.8 }); if (to !== TRAY) { this.jolt.kick(-1.3); this.fx.burst({ kind: 'puff', at: new THREE.Vector3(cellX(to), cellY(to), 0.15), count: 5, size: [0.16, 0.34], speed: [1, 2.6], dir: Z, spread: 2, colors: [P.paper] }); this.learned('place'); if (v.piece.face) this.time.after(0.35, () => this.botSay(this.ctx.ui.draw('bot.drop', ROBOT.drop), v)); }
  }
  private cancelDrag(): void { const v = this.held; this.touch = null; this.held = null; this.ringWant = 0; if (v) v.drop(); if (this.dragging) { this.dragging = false; this.over = null; this.laser.show(this.puzzle.trace); } }
  private turn(v: PieceView): void {
    if (!this.ready) return; const c = this.puzzle.play({ kind: 'turn', id: v.piece.id }); this.ctx.audio.play('pieceTurn', { gain: 0.7 }); if (v.piece.at !== TRAY) this.learned(this.n === 0 ? 'turn' : 'chain'); if (v.piece.face && this.ctx.rng.chance(0.3)) this.botSay(this.ctx.ui.draw('bot.turn', ROBOT.turn), v); this.commit(c, v, true);
  }
  private commit(c: Change | null, v: PieceView | null = null, turned = false): void {
    if (!c) return; this.puzzle.pieces.forEach((p, i) => this.pieces[i].sync(p, turned && this.pieces[i] === v)); const at = v && turned && v.piece.at >= 0 ? { x: v.piece.at % COLS, y: Math.floor(v.piece.at / COLS), by: 0.13 } : undefined; this.laser.show(c.trace, c.trace, at); this.buttons(); for (const d of c.wentDark) this.litKnown.delete(d); for (const k of [...this.trippedKnown]) if (!c.trace.tripped.has(k)) this.trippedKnown.delete(k);
    if (c.wentDark.length && !c.newlyLit.length && this.ctx.rng.chance(0.35)) this.shout('dark'); const a = advise(this.puzzle.level, this.puzzle.pieces, this.known); if (a && a.left < this.best) { this.best = a.left; this.stuck = Math.min(this.stuck, 8); }
    this.hintGlow = 0; this.idle = 0; for (const p of this.pieces) p.wiggle = 0;
  }
  private back(): void { if (!this.ready) return; this.cancelDrag(); this.commit(this.puzzle.undo()); }
  private fresh(): void { if (!this.ready) return; this.cancelDrag(); this.commit(this.puzzle.restart()); this.jolt.kick(-2); this.furniture!.speed = -5; this.ctx.audio.play('tumble', { gain: 0.5 }); }
  private buttons(): void { this.undoBtn.parentElement!.classList.toggle('away', this.phase === 'open' || this.phase === 'end'); const on = this.phase === 'play' && !this.puzzle.solved; this.undoBtn.disabled = !on || !this.puzzle.canUndo; this.againBtn.disabled = !on || !this.puzzle.canUndo; }
  /** Prodding the Safecracker gets a shout, and sometimes a hint. */
  private prod(): void { this.actor.boing(-6); this.ctx.audio.play('boing', { gain: 0.35, rate: 1.3 }); if (this.stuck > 12) this.hint(); else if (this.sayLeft <= 0) { this.shout('poke'); this.stuck += 5; } }
  /** A true hint, straight from the solver, at the top of their voice. */
  hint(): void {
    const a = advise(this.puzzle.level, this.puzzle.pieces, this.known); if (!a || !this.ready || this.held) return; const v = this.pieces[a.move.id]; v.wiggle = 4.5; this.stuck = 0; this.patience = 24; this.actor.play('point', { then: 'idle' });
    if (a.move.kind === 'turn') this.shout('hintTurn', 'hint'); else if (a.move.to === TRAY) this.shout('hintLift', 'hint'); else { this.shout('hintPlace', 'hint'); this.ringAt.set(cellX(a.move.to), cellY(a.move.to)); this.hintGlow = 4.5; } this.ctx.audio.play('boing', { gain: 0.3 });
  }

  // ---- what the light does ----
  private syncKnown(): void { this.litKnown.clear(); this.trippedKnown.clear(); for (const k of this.puzzle.trace.tripped.keys()) this.trippedKnown.add(k); }
  private watchLight(): void {
    const now = this.laser.time, arr = this.laser.arrivals; for (const l of this.locks) l.want = arr.has(l.cell) && arr.get(l.cell)! <= now ? (this.dragging ? 0.55 : 1) : 0; for (const c of this.clocks) c.stir = arr.has(c.cell) && arr.get(c.cell)! <= now;
    if (this.dragging || this.phase !== 'play') return;
    for (const [cell] of this.puzzle.trace.tripped) if (!this.trippedKnown.has(cell) && arr.has(cell) && arr.get(cell)! <= now) { this.trippedKnown.add(cell); this.alarm(cell); return; }
    for (const l of this.locks) if (this.puzzle.trace.lit.has(l.cell) && !this.litKnown.has(l.cell) && arr.has(l.cell) && arr.get(l.cell)! <= now) { this.litKnown.add(l.cell); if (this.litKnown.size === this.locks.length && this.puzzle.solved) { this.lastLock(l); return; } this.lockLit(l); }
  }
  /** Every lock but the last: a proper click, a spin and a spark. */
  private lockLit(l: LockView): void {
    const { audio, feel } = this.ctx, k = this.litKnown.size; l.hit(0.8); audio.play('lockLit', { gain: 0.8, rate: 0.9 + k * 0.14 }); feel.freeze(2); feel.shake(0.14); feel.kick(-0.5, 0, 0.02); this.jolt.kick(-2.2); this.furniture!.speed = 7; const at = new THREE.Vector3(l.group.position.x, l.group.position.y, 0.6);
    this.fx.burst({ kind: 'spark', at, count: 14, speed: [4, 9], size: [0.06, 0.13], dir: Z, spread: 1.6, colors: [P.mint, P.white, P.lemon], gravity: -12 }); this.fx.ring(at, 1.15, P.mint, 0.34, Z); this.gaze.copy(at); this.actor.boing(6); this.act = 1.1; this.actor.play('cheer'); if (this.ctx.rng.chance(0.7)) this.shout('lock'); if (this.pieces.some((p) => p.piece.face && p.piece.at >= 0) && this.ctx.rng.chance(0.4)) this.time.after(2.6, () => this.botSay(this.ctx.ui.draw('bot.beam', ROBOT.beam)));
  }
  /** Loud, brief, and briefer every time. Nothing is lost but dignity. */
  private alarm(cell: number | null): void {
    const { audio, feel } = this.ctx, n = this.alarmsHere++; this.notice.show(n); const long = [1.5, 1.1, 0.85, 0.7][Math.min(n, 3)]; this.ctx.save.change((s) => { s.notes[ALARMS] = (s.notes[ALARMS] ?? 0) + 1; }); this.cancelDrag(); this.phase = 'alarm'; this.alarmLeft = long; this.buttons(); this.db = Math.max(this.db, 128 + n * 4);
    for (const c of this.clocks) if (c.cell === cell || cell === null || n === 0) c.wake(long + 0.25); feel.shake(0.4); feel.kick(1.4, 0, 0.05); audio.play('alarmBell', { gain: 0.5 }); this.siren?.stop(); this.siren = audio.loop('siren'); this.siren.set({ gain: 0.16, rate: 1.1 }); this.blinds.visible = true; this.blinds.position.set(0, 6.6, 1.25);
    this.time.tween(0.16, (k) => { this.blinds.position.y = lerp(6.6, 0, k); }, ease.in, () => { audio.play('clang', { gain: 0.55, rate: 0.7 }); feel.shake(0.3); this.jolt.kick(-4); }); this.time.after(long - 0.3, () => { audio.play('servo', { gain: 0.5 }); this.time.tween(0.28, (k) => { this.blinds.position.y = 6.6 * k; }, ease.in, () => { this.blinds.visible = false; }); });
    this.actor.mood = 'shock'; this.duck.target = -1.5; this.duck.kick(-9); this.actor.play('hit', { then: 'sulk' }); this.time.after(0.1, () => this.shout('alarm', 'alarm')); this.time.after(long + 0.1, () => { this.duck.target = 0; this.actor.mood = 'happy'; this.actor.play('idle'); if (this.pieces.some((p) => p.piece.face) && this.ctx.rng.chance(0.3)) this.time.after(2, () => this.botSay(this.ctx.ui.draw('bot.alarm', ROBOT.alarm))); });
  }

  // ---- the one big moment ----
  private lastLock(l: LockView): void {
    const { audio, feel, save, ui } = this.ctx, last = this.n === N - 1, t = this.time, size = last ? 1 : 0.8; this.phase = 'open'; this.hurry = 1; this.buttons(); if (this.lesson) this.learned(this.lesson); ui.prompt(null); ui.closeHelp(); audio.music.intensity = 0.25;
    save.change((s) => { s.notes[SOLVED] = this.n + 1; s.notes[BEST] = Math.max(s.notes[BEST] ?? 0, this.n + 1); s.notes[MOVES] = (s.notes[MOVES] ?? 0) + this.puzzle.moves; }); const at = new THREE.Vector3(l.group.position.x, l.group.position.y, 0.6); this.gaze.copy(at); l.hit(0.5); this.sayLeft = Math.min(this.sayLeft, 0.2);
    // charge: the light swells, the camera leans in, everything starts to rattle
    audio.play('charge', { gain: 0.75 }); this.actor.play('listen'); this.leanTo.set(at.x * 0.16, at.y * 0.16); const CH = last ? 0.62 : 0.46; t.tween(CH, (k) => { this.laser.boost = k; l.over = k * 2.4; this.wide.snap(-0.13 * k); this.furniture!.speed = 2 + k * 9; this.board.position.set((this.ctx.rng.next() - 0.5) * 0.05 * k, (this.ctx.rng.next() - 0.5) * 0.05 * k, 0); this.leak = k * 0.3; }, ease.in);
    t.after(CH, () => { // clunk
      this.board.position.set(0, 0, 0); feel.impact(size); feel.freeze(last ? 6 : 5); feel.flash(0.34, '#d9fff0', 13); audio.play('clunk', { gain: 1 }); this.laser.boost = 1.5; l.hit(2); l.over = 3.4; this.jolt.kick(-9); this.wide.target = 0.2; this.wide.kick(3.4); this.leanTo.set(0, 0); this.furniture!.speed = 26; this.trayOut();
      this.fx.burst({ kind: 'spark', at, count: 46, speed: [6, 17], size: [0.07, 0.17], life: [0.25, 0.75], dir: Z, spread: 1.7, colors: [P.mint, P.white, P.lemon], gravity: -14 }); this.fx.burst({ kind: 'star', at, count: 9, speed: [3, 8], size: [0.25, 0.5], dir: Z, spread: 1.8 }); this.fx.ring(at, 3.4, P.mint, 0.45, Z); this.fx.ring(at, 1.7, P.white, 0.28, Z); this.actor.boing(11); this.actor.play('hit', { then: 'rant' });
      for (const o of this.locks) { o.whirl(22); t.after(0.12 + this.ctx.rng.range(0, 0.2), () => o.hit(0.7)); } t.tween(0.5, (k) => { this.laser.boost = 1.5 * (1 - k); l.over = 3.4 * (1 - k) + 0.5; }, ease.out); audio.play('tumble', { gain: 0.8, delay: 0.06 });
    });
    const B = CH + 0.34, n = this.furniture!.boltCount, gap = last ? 0.07 : 0.05; // bolts go round one after another, each with its own bang
    for (let i = 0; i < n; i++) t.after(B + i * gap, () => { this.furniture!.retract(i); audio.play('boltBack', { gain: 0.5 + i * 0.03, rate: 0.84 + i * 0.045 }); feel.shake(0.07); this.jolt.kick(-1.6 - i * 0.15); this.leak = 0.3 + (0.7 * (i + 1)) / n; });
    const O = B + n * gap + 0.06; t.after(O, () => { this.jolt.kick(7); feel.shake(0.18); this.laser.clear(); this.within.visible = true; this.setCasting(false); audio.play('creak', { gain: 0.8 }); audio.play('whoosh', { gain: 0.5, rate: 0.7 }); this.duck.target = 0; });
    const SW = 0.78; t.after(O, () => t.tween(SW, (k) => { this.hingeAngle = -2.55 * k; this.rays = Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5) * (1 - smooth((k - 0.75) * 4) * 0.35); this.leak = Math.max(0, 1 - k * 6); this.wide.target = lerp(0.2, 0, k); }, (x) => (x < 0.16 ? 0.035 * Math.sin((x / 0.16) * Math.PI) : ((x - 0.16) / 0.84) ** 1.8)));
    t.after(O + SW, () => { // into the wall, by way of the Safecracker
      audio.play('squash', { gain: 0.75 }); feel.shake(0.5); feel.kick(0, -1.6, 0.08, -1); t.tween(0.5, (k) => { this.hingeAngle = -2.55 + Math.sin(k * 15) * 0.1 * (1 - k); }, ease.linear); this.fx.burst({ kind: 'puff', at: new THREE.Vector3(-7.2, 0, 1.8), count: 16, size: [0.6, 1.5], speed: [3, 8], spread: 1.2 }); this.fx.burst({ kind: 'star', at: new THREE.Vector3(-6.4, 1.6, 2.6), count: 7, size: [0.3, 0.55], speed: [3, 7], spread: 1.4 }); audio.music.intensity = 1; if (!last) this.shout(this.n % 2 ? 'another' : 'solved');
    });
    const G0 = O + SW + (last ? 0.8 : 0.46), FALL = last ? 1.5 : 1.05; if (last) t.after(O + SW, () => audio.play('ding', { rate: 0.7 }));
    t.after(G0, () => { audio.play('whoosh', { gain: 0.6, rate: 0.6 }); t.tween(FALL, (k) => { this.zoom = K ** k; this.rays = 0.65 * (1 - k); this.wide.snap(this.wide.x * 0.9); }, ease.inOut, () => this.arrive(last)); });
  }
  private arrive(last: boolean): void {
    if (last) { this.finale(); return; } const says = this.say.className, text = this.say.textContent; this.load(this.n + 1); this.say.className = says; this.say.textContent = text; this.enter(false);
  }
  /** No safe in the last safe. Something much better, and much smaller. */
  private finale(): void {
    const { audio, feel, rng, save } = this.ctx, t = this.time; this.phase = 'end'; this.buttons(); for (const e of this.row.children) e.className = 'done'; this.safe.visible = false; this.zoom = 1; this.within.visible = false; this.ctx.scene.add(this.prize); this.rays = 0; this.leak = 0; this.duck.snap(-4); this.duck.target = 0; this.actor.boing(10); this.actor.play('cheer'); this.actor.mood = 'happy'; this.spot.set(-4.3, -4.5, 0.2); const r = this.prize.getObjectByName('remote')!; this.hum?.set({ gain: 0 });
    audio.play('fanfare', { gain: 0.7 }); audio.play('cheer', { gain: 0.5 }); this.speak(LINES.finale[rng.int(0, LINES.finale.length - 1)]); t.tween(0.9, (k) => { r.position.y = 1.45 + 0.55 * k; r.scale.setScalar(1 + k * 0.75); }, ease.back); t.tween(7, (k) => { r.rotation.y = Math.sin(k * 16) * 0.55; r.rotation.x = -0.35; r.rotation.z = Math.sin(k * 23) * 0.08; }, ease.linear); this.wide.target = -0.1; this.wide.stiffness = 14; this.wide.damping = 7; this.leanTo.set(-0.6, 0.55);
    for (let i = 0; i < 9; i++) t.after(0.1 + i * 0.36, () => { this.fx.burst({ kind: 'confetti', at: new THREE.Vector3(rng.range(-5, 5), 3.4, rng.range(-1, 3)), count: 40, size: [0.14, 0.3], speed: [3, 9], spread: 1.3, dir: new THREE.Vector3(0, 0.4, 0.3) }); if (i % 3 === 0) { audio.play('pop', { gain: 0.5 }); feel.shake(0.1); } if (i === 4) this.actor.play('bellow', { then: 'cheer' }); });
    t.after(4.6, () => { const moves = save.data.notes[MOVES] ?? 0, alarms = save.data.notes[ALARMS] ?? 0, par = PAR.reduce((a, b) => a + b, 0), stars = alarms <= 2 && moves <= par * 2 ? 3 : alarms <= 6 && moves <= par * 4 ? 2 : 1, db = Math.round(Math.min(194, this.db + alarms * 2 + 20)); save.change((s) => { s.notes[SOLVED] = 0; });
      this.ctx.finish({ won: true, cash: clamp(Math.round((300 - alarms * 8 - Math.max(0, moves - par) * 0.8) / 5) * 5, 170, 300), headline: rng.pick(RESULT.headline), quip: rng.pick(alarms ? RESULT.quip : RESULT.clean), stats: [{ label: 'Safes', value: `${N}` }, { label: 'Moves', value: `${moves}` }, { label: 'Alarms', value: `${alarms}` }, { label: 'Decibels', value: `${db}` }], stars }); });
  }

  // ---- every step ----
  update(dt: number): void {
    this.clock += dt; const fast = this.phase === 'open' ? this.hurry : 1; this.time.update(dt * fast); if (this.phase === 'alarm' && (this.alarmLeft -= dt) <= 0) { this.phase = 'play'; this.siren?.stop(); this.siren = null; this.buttons(); }
    if (this.bot2.on) this.botStep(dt); this.sweepLight(); this.laser.update(dt * fast); this.watchLight();
    if (this.phase === 'play' && !this.asking) { this.stuck += dt; this.idle += dt; if (this.stuck > this.patience && !this.held && !this.bot2.on) this.hint(); }
    for (const p of this.pieces) { p.touchable = this.phase === 'play' || this.phase === 'alarm'; p.update(dt); } for (const l of this.locks) l.update(dt * fast, this.clock); for (const c of this.clocks) c.update(dt); this.furniture?.update(dt * fast); if (this.furniture) this.furniture.speed = damp(this.furniture.speed, this.litKnown.size * 0.45, this.phase === 'open' ? 1.2 : 2.6, dt);
    this.tray.position.x = damp(this.tray.position.x, TRAY_X + this.trayX, 7, dt); this.hintGlow = Math.max(0, this.hintGlow - dt); const g = this.goalRing.material as THREE.MeshBasicMaterial, want = this.ringWant || (this.hintGlow > 0 ? 0.55 + 0.45 * Math.sin(this.clock * 9) : 0); g.opacity = damp(g.opacity, want, 20, dt); this.goalRing.visible = g.opacity > 0.01; this.goalRing.position.x = this.ringAt.x; this.goalRing.position.y = this.ringAt.y; this.goalRing.scale.setScalar(1 + 0.07 * Math.sin(this.clock * 9));
    this.fx.update(dt); const red = this.phase === 'alarm' ? 0.5 + 0.5 * Math.sin(this.clock * 19) : 0; this.rig.key.color.set('#ffdca6').lerp(C.set(P.tomato), red); this.rig.key.intensity = this.keyPower * (1 + red * 0.5 + this.rays * 0.3); this.rig.fill.intensity = 0.85 + red * 0.9;
    if (this.hum && this.phase !== 'end') { const lit = this.litKnown.size; this.hum.set({ gain: this.laser.on && !this.paused ? 0.075 + this.laser.boost * 0.1 : 0, rate: 1 + lit * 0.19 + this.laser.boost * 0.5, cutoff: 700 + lit * 320 + this.laser.boost * 1800 }); }
    this.people(dt);
  }
  /** Runs through freezes, so the camera and the glow never stop dead. */
  always(dt: number): void {
    this.jolt.step(dt); this.wide.step(dt); this.lean.x = damp(this.lean.x, this.leanTo.x, 6, dt); this.lean.y = damp(this.lean.y, this.leanTo.y, 6, dt); this.door.rotation.y = this.hingeAngle; this.door.position.z = this.jolt.x * 0.035; this.safe.rotation.x = -this.jolt.x * 0.0035; this.laser.follow(this.board); this.spill.set(this.leak, this.rays, this.clock); this.shoot();
    this.rig.follow(0, 0, lerp(0, INNER.z, clamp((1 - this.zoom) / (1 - K))));
  }
  /** While a mirror turns, the light it throws swings round with it. */
  private sweepLight(): void {
    if (this.phase !== 'play' && this.phase !== 'open') return; for (const v of this.pieces) { if (!v.turning || v.piece.at < 0 || v.held) continue; for (const s of this.puzzle.trace.segs) if (s.end === 'piece' && Math.round(s.y1) * COLS + Math.round(s.x1) === v.piece.at) { const into = (s.dir as Dir) * (Math.PI / 2), out = 2 * v.angleNow - into, x = cellX(v.piece.at), y = cellY(v.piece.at), aim = bend(s.dir, v.piece.turn) * (Math.PI / 2), off = Math.abs(Math.atan2(Math.sin(out - aim), Math.cos(out - aim))); if (off < 0.16) continue; this.laser.sweep(x, y, out, this.cast(x, y, out, v.piece.at), s.power * 0.75); } }
  }
  private cast(x: number, y: number, a: number, from: number): number {
    const dx = Math.cos(a), dy = Math.sin(a), L = this.puzzle.level, tx = dx > 0 ? (3.55 - x) / dx : dx < 0 ? (-3.55 - x) / dx : 99, ty = dy > 0 ? (2.55 - y) / dy : dy < 0 ? (-2.55 - y) / dy : 99; let best = Math.max(0.1, Math.min(tx, ty)); const hit = (i: number) => { if (i === from) return; const ex = cellX(i) - x, ey = cellY(i) - y, along = ex * dx + ey * dy, side = Math.abs(ex * dy - ey * dx); if (along > 0 && side < 0.36) best = Math.min(best, along - Math.sqrt(0.13 - side * side)); };
    L.cells.forEach((c, i) => { if (c === 'wall' || c === 'lock' || c === 'sensor' || c === 'emitter') hit(i); }); for (const p of this.puzzle.pieces) if (p.at >= 0) hit(p.at); return best;
  }
  private people(dt: number): void {
    const a = this.actor, { audio } = this.ctx, lv = audio.voice.level('safecracker'); this.sayLeft -= dt; this.botLeft -= dt; if (this.sayLeft <= 0 && this.say.classList.contains('on')) { this.say.classList.remove('on'); if (this.speaker === 'safecracker') this.speaker = null; } if (this.botLeft <= 0 && this.bot.classList.contains('on')) this.hushBot();
    a.talk = Math.max(a.talk, lv); if (this.sayLeft > 0) this.say.style.rotate = `${(Math.sin(this.clock * 50) * lv * 1.6).toFixed(2)}deg`; for (const p of this.pieces) p.talk = p.piece.face ? audio.voice.level('robot') : 0;
    this.duck.step(dt); this.act = Math.max(0, this.act - dt); if (this.act === 0 && (a.clip === CLIPS.cheer || a.clip === CLIPS.listen) && this.phase === 'play') a.play('idle');
    if (this.phase === 'play' && this.idle > 9 && !this.held && this.sayLeft <= 0 && this.act === 0) { this.idle = 2; this.act = 4; a.play('listen'); } this.peer = damp(this.peer, this.held && this.dragging ? 1 : 0, 6, dt); a.root.rotation.z = -this.peer * 0.07; a.root.position.set(this.spot.x, this.spot.y + this.duck.x - this.peer * 0.25, this.spot.z + this.peer * 0.7); if (this.phase === 'alarm') a.root.position.x += Math.sin(this.clock * 50) * 0.05;
    if (this.held) this.gaze.lerp(V.set(this.held.px, this.held.py, 0.5), 0.2); else if (this.phase === 'end') this.gaze.set(3, 3, 9); else if (this.idle > 7 && Math.sin(this.clock * 0.7) > 0.55) this.gaze.lerp(V.set(-2, 3, 12), 0.06); a.lookAt(W.set(this.gaze.x * 0.8, this.gaze.y * 0.8 + 1.5, this.gaze.z < 2 ? 4.5 : this.gaze.z)); a.update(dt);
  }

  // ---- a robot thumb, for tests ----
  private botStep(dt: number): void {
    const b = this.bot2; if (this.ctx.ui.helpOpen) { this.ctx.ui.closeHelp(); this.asking = false; } if (b.script.length) { b.script.shift()!(); return; } if ((b.wait -= dt) > 0 || !this.ready || this.touch) return; const a = advise(this.puzzle.level, this.puzzle.pieces, this.known); if (!a) return; b.wait = 0.55; this.press(a.move);
  }
  private press(m: Move): void {
    const v = this.pieces[m.id], i = this.ctx.input, p = this.toScreen(v.px, v.py, 0.5), s = this.bot2.script; if (m.kind === 'turn') { s.push(() => i.down(-7, p.x, p.y), () => {}, () => {}, () => i.up(-7)); return; }
    const to = m.to === TRAY ? { x: TRAY_X, y: 0 } : { x: cellX(m.to), y: cellY(m.to) }, q = this.toScreen(to.x, to.y - 0.72, 0.9); s.push(() => i.down(-7, p.x, p.y)); for (let k = 1; k <= 14; k++) { const e = smooth(k / 14); s.push(() => i.move(-7, lerp(p.x, q.x, e), lerp(p.y, q.y, e))); } for (let k = 0; k < 5; k++) s.push(() => {}); s.push(() => i.up(-7));
  }
  private skipTo(n: number): void { this.ctx.ui.closeHelp(); this.asking = false; this.ctx.save.change((s) => { s.notes[SOLVED] = n; }); this.load(n); this.enter(false); }
  /** Play the solver's moves until `left` remain. */
  private solve(left = 0): void { for (let i = 0; i < 30; i++) { const a = advise(this.puzzle.level, this.puzzle.pieces, this.known); if (!a || a.left <= left) return; const v = this.pieces[a.move.id]; this.commit(this.puzzle.play(a.move), v, a.move.kind === 'turn'); } }
  debug = {
    state: () => { const a = advise(this.puzzle.level, this.puzzle.pieces, this.known); return { phase: this.phase, level: this.n, solved: this.puzzle.solved, left: a?.left ?? 0, moves: this.puzzle.moves, alarms: this.ctx.save.data.notes[ALARMS] ?? 0, help: this.ctx.links.active, face: this.pieces.some((p) => p.piece.face), asking: this.asking, lit: this.litKnown.size, pieces: this.pieces.map((p) => { const s = this.toScreen(p.px, p.py, 0.5); return { ...p.piece, sx: Math.round(s.x), sy: Math.round(s.y) }; }), saying: this.say.textContent }; },
    win: () => { this.ctx.ui.closeHelp(); this.asking = false; this.load(N - 1); this.cover.visible = false; this.phase = 'play'; this.laser.show(this.puzzle.trace); this.solve(); },
    lose: () => this.alarm(this.clocks[0]?.cell ?? null), auto: (on: boolean) => { this.bot2.on = on; if (on && this.ctx.ui.helpOpen) { this.ctx.ui.closeHelp(); this.asking = false; } }, level: (n: number) => this.skipTo(n), solve: (left = 0) => this.solve(left), hint: () => this.hint(), help: () => this.skipTo(LEVELS.findIndex((l) => l.hard)),
    screen: (cell: number) => this.toScreen(cellX(cell), cellY(cell)), edges: () => { const f = [this.toScreen(-3.5, 2.5), this.toScreen(3.5, -2.5), this.toScreen(TRAY_X + 0.66, TRAY_Y + 2.05, 0.2), this.toScreen(TRAY_X + 0.66, TRAY_Y - 2.05, 0.2)]; return f; },
  } as unknown as Record<string, (...args: never[]) => unknown>;

  pause(): void { this.paused = true; this.cancelDrag(); this.hum?.set({ gain: 0 }); this.siren?.set({ gain: 0 }); }
  resume(): void { this.paused = false; this.siren?.set({ gain: 0.16 }); }
  unmount(): void {
    this.offs.forEach((f) => f()); this.hum?.stop(); this.siren?.stop(); this.actor?.dispose(); this.laser.dispose(); this.shapes?.dispose(); this.plate?.dispose(); this.nextPlate?.dispose(); this.notice?.dispose(); for (const m of [this.enamel, this.nextEnamel, this.velvet, this.brass, this.toy]) m.dispose(); this.time.clear();
  }
}
const V = new THREE.Vector3(), W = new THREE.Vector3(), D = new THREE.Vector3(), G2 = new THREE.Vector2(), Z = new THREE.Vector3(0, 0, 1), C = new THREE.Color();
export default (): GameModule => new Safecracker();
