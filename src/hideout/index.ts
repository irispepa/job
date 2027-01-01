import * as THREE from 'three';
import type { CrewId, GameContext, GameId, GameModule } from '../core/types';
import type { Worn } from '../core/save';
import { Actor } from '../characters/actor';
import { MANNERS, type ClipName } from '../characters/clips';
import { CREW } from '../characters/crew';
import { Portraits } from '../characters/portraits';
import { ACCENT, P } from '../kit/palette';
import { LightRig } from '../kit/lighting';
import { Scenery } from '../kit/scenery';
import { Fx } from '../kit/fx';
import { toyMaterial } from '../kit/materials';
import { drawn } from '../kit/textures';
import { part, rbox, FIN, ring, pill, join } from '../kit/geo';
import { Timeline } from '../core/timeline';
import { damp, lerp } from '../core/math';
import { Bag } from '../core/rng';
import { DIGITS, ORDER } from '../core/combination';
import { linkFrom, linkInto } from '../links/links';
import { h, ICON } from '../ui/ui';
import { settingsSheet } from '../ui/settings';
import { bigSafe, dressHideout, vanGeometry, vanSign } from './room';
import { AFTER, ALL_DONE, BICKER, ON_TAP, SAFE_LINES, SETTLED } from './lines';
import { nextJob, suggestion } from '../core/route';
import { planBoard, tuningMenu, wardrobe } from './overlays';
import './hideout.css';

interface Spot { at: [number, number, number]; yaw: number; clip: ClipName; over?: ClipName }
const SPOTS: Record<CrewId, Spot> = {
  muscle: { at: [-3.25, 0, 0.95], yaw: 0.42, clip: 'idle' }, safecracker: { at: [0.72, 0, 0.35], yaw: -0.25, clip: 'rant' }, lookout: { at: [-1.35, -0.33, -1.02], yaw: 0.1, clip: 'sit', over: 'phone' },
  insideman: { at: [-3.35, 0, -1.95], yaw: 0.3, clip: 'lean' }, driver: { at: [2.25, 0, 0.55], yaw: -0.3, clip: 'lean' },
};
const MIRROR = new THREE.Vector3(-3.3, 0, 1.9), HOME = { p: new THREE.Vector3(0.1, 1.95, 7.5), t: new THREE.Vector3(-0.15, 1.28, -0.8), fov: 35 };

/** The place between the games. */
class Hideout implements GameModule {
  private ctx!: GameContext; private crew = new Map<CrewId, Actor>(); private tags = new Map<CrewId, HTMLElement>(); private fx = new Fx(['confetti', 'puff', 'star']); private time = new Timeline(); private portraits!: Portraits;
  private cam = { p: HOME.p.clone(), t: HOME.t.clone(), fov: HOME.fov }; private goal = HOME; private card: HTMLElement | null = null; private overlay: HTMLElement | null = null; private trying: CrewId | null = null; private bubble: { el: HTMLElement; who: CrewId } | null = null; private talkId = 0; private clock = 0; private taps = 0; private tapAt = 0;
  private safe!: ReturnType<typeof bigSafe>; private bicker!: Bag<(typeof BICKER)[number]>; private safeTalk!: Bag<(typeof SAFE_LINES)[number]>; private nextBtn!: HTMLElement; private board!: THREE.Mesh; private ray = new THREE.Raycaster(); private chat = 0;

  async mount(ctx: GameContext): Promise<void> {
    this.ctx = ctx; const { scene, save } = ctx; this.portraits = new Portraits(ctx.stage, save); this.bicker = new Bag(save.data.finaleDone ? SETTLED : BICKER, ctx.rng); this.safeTalk = new Bag(SAFE_LINES, ctx.rng);
    const rig = new LightRig(scene, ctx.stage, { key: '#ffdcae', keyPower: 2.3, keyFrom: [2.5, 7, 5], sky: '#ffdcc8', ground: '#8a4a78', fill: 1.05, haze: '#5a3352', hazeNear: 9, hazeFar: 30, shadowSize: 6.5, environment: 0.5 }); rig.follow(0, 0, 0);
    const s = new Scenery({ sky: '#e8c6d8', ground: '#8e5570', power: 0.42, bounce: 0.6, bounceColor: '#b06a72', reach: 2.2 }), { board } = dressHideout(s, save.data.finaleDone); this.board = board; s.contact(3.75, 0, -1.3, 4.3, 1.9, 1.15); s.contact(1.35, 0, -2.75, 2.2, 1.3, 1.1);
    s.occluders.add(new THREE.Box3(new THREE.Vector3(1.8, 0.3, -2.3), new THREE.Vector3(5.6, 2.1, -0.4))); s.occluders.add(new THREE.Box3(new THREE.Vector3(0.25, 0, -3.4), new THREE.Vector3(2.45, 2.4, -2.1))); scene.add(await s.build(ctx.progress));
    const van = new THREE.Mesh(vanGeometry(), toyMaterial()); van.castShadow = van.receiveShadow = true; van.position.set(3.85, 0, -1.35); van.rotation.y = Math.PI + 0.3; van.scale.setScalar(0.92); scene.add(van); const plate = vanSign(); plate.position.set(-0.95, 1.5, -0.872); plate.rotation.y = Math.PI; van.add(plate);
    this.safe = bigSafe(); this.safe.root.position.set(1.15, 0, -2.2); this.safe.root.rotation.y = -0.06; this.safe.root.name = 'safe'; scene.add(this.safe.root, this.fx.group);
    for (const id of ORDER) { const a = new Actor(id, save.data.worn[id]); this.crew.set(id, a); scene.add(a.root); this.settle(id); }
    this.prop(); this.drawBoard(); this.hud(); ctx.input.on('tap', (t) => this.tap(t.x, t.y));
    this.chat = 2.4; const last = save.data.last; if (last) { this.say(last.game, ctx.ui.draw(`after.${last.game}.${last.won}`, AFTER[last.game][last.won ? 'won' : 'lost'])); this.chat = 7; save.data.last = null; save.write(); }
    if (save.allWon && !save.data.finaleDone) { this.chat = 11; this.time.after(4.5, () => void this.exchange(ALL_DONE)); } this.place(1);
  }
  private settle(id: CrewId): void { const a = this.crew.get(id)!, s = SPOTS[id]; a.root.position.set(...s.at); a.root.rotation.y = s.yaw; a.play(s.clip); a.overlay(s.over ?? null); a.lookAt(null); }
  private prop(): void { // ladle for the Muscle, phone for the Lookout
    const m = toyMaterial(), ladle = new THREE.Mesh(join([part(pill(0.018, 0.5, 8), P.steel, FIN.steel, { at: [0, 0.14, 0] }), part(ring(0.07, 0.035, 16, 8), P.steel, FIN.steel, { at: [0, -0.16, 0.05], rot: [Math.PI / 2, 0, 0] })]), m), phone = new THREE.Mesh(join([part(rbox(0.1, 0.18, 0.02, 0.015), P.glaze, FIN.gloss), part(rbox(0.085, 0.15, 0.022, 0.008), P.mint, FIN.glow, { at: [0, 0, 0.002] })]), m);
    ladle.rotation.x = 1.4; this.crew.get('muscle')!.hold('R').add(ladle); phone.rotation.set(-0.6, Math.PI, 0); phone.position.set(-0.08, 0, 0.08); this.crew.get('lookout')!.hold('L').add(phone);
  }
  private drawBoard(): void {
    const d = this.ctx.save.data, pos: Record<GameId, [number, number]> = { muscle: [90, 80], safecracker: [256, 60], driver: [420, 80], lookout: [365, 230], insideman: [145, 230] }, m = this.board.material as THREE.MeshStandardMaterial; m.map?.dispose();
    m.map = drawn(512, 308, (g) => { g.fillStyle = '#c9925c'; g.fillRect(0, 0, 512, 308); g.fillStyle = '#b27b47'; for (let i = 0; i < 700; i++) g.fillRect((i * 73) % 512, (i * 131) % 308, 3, 2); g.strokeStyle = '#d9261c'; g.lineWidth = 4; g.beginPath(); for (const id of ORDER) { const [a, b] = pos[id], [x, y] = pos[linkFrom(id).to]; g.moveTo(a, b - 32); g.lineTo(x, y - 32); } g.stroke(); for (const id of ORDER) { const [x, y] = pos[id]; g.save(); g.translate(x, y); g.rotate((x % 7 - 3) * 0.03); g.fillStyle = P.white; g.fillRect(-36, -38, 72, 84); g.fillStyle = ACCENT[id].main; g.fillRect(-30, -32, 60, 54); g.fillStyle = ACCENT[id].light; g.beginPath(); g.arc(0, -6, 15, 0, 7); g.fill(); g.fillRect(-20, 8, 40, 14); if (d.won[id]) { g.fillStyle = P.tomato; g.font = '800 40px Futura, sans-serif'; g.textAlign = 'center'; g.fillText(DIGITS[id], 0, 20); } g.restore(); } }); m.needsUpdate = true;
  }

  // ---- interface ----
  private hud(): void {
    const { ui, save } = this.ctx; ui.clear(); this.tags.clear(); this.card = this.overlay = null; this.bubble = null;
    const t = h('div', 'hide-title big', 'The Job', ui.layer); t.addEventListener('click', () => { const now = performance.now(); this.taps = now - this.tapAt < 700 ? this.taps + 1 : 1; this.tapAt = now; if (this.taps >= 5) { this.taps = 0; tuningMenu(this.ctx, () => { this.drawBoard(); this.hud(); }); } });
    const top = h('div', 'hide-top', '', ui.layer); h('div', 'cash', `$${save.data.cash.toLocaleString('en-US')}`, top); ui.round(ICON.board, 'The Plan', () => this.openPlan(), top); ui.round(ICON.hanger, 'Outfits', () => this.openWardrobe(), top); ui.round(ICON.gear, 'Settings', () => settingsSheet(ui, save, this.ctx.audio, true, () => this.ctx.goTo('hideout')), top);
    const next = suggestion(save.data), errand = save.data.tripTo === next ? save.data.returnTo : null; for (const id of ORDER) this.tags.set(id, h('div', `nametag${save.data.won[id] ? ' done' : ''}${next === id ? ' next' : ''}`, CREW[id].role.replace('The ', ''), ui.layer));
    this.nextBtn = h('div', 'hide-next', '', ui.layer); const b = next ? ui.button(`${errand ? `Get help for ${CREW[errand].role}` : `${save.wins ? 'Next job' : 'Start here'}: ${CREW[next].role}`}`, () => this.pick(next), 'pink', this.nextBtn) : ui.button(save.data.finaleDone ? 'Open the safe again' : 'The Final Job', () => this.ctx.goTo('finale'), 'pink', this.nextBtn); b.dataset.act = 'next';
  }
  private chrome(on: boolean): void { for (const e of [this.nextBtn, ...this.tags.values(), ...this.ctx.ui.layer.querySelectorAll<HTMLElement>('.hide-top, .hide-title')]) e.style.visibility = on ? '' : 'hidden'; }
  private tap(x: number, y: number): void {
    if (this.overlay?.isConnected) return; this.ray.setFromCamera(this.ctx.input.ndc({ x, y }), this.ctx.camera);
    let best: CrewId | null = null, near = 0.62; const v = new THREE.Vector3(); for (const [id, a] of this.crew) { const n = a.rig.bones.chest.getWorldPosition(v), d = this.ray.ray.distanceToPoint(n), head = this.ray.ray.distanceToPoint(a.rig.bones.head.getWorldPosition(v)), k = Math.min(d, head); if (k < near) { near = k; best = id; } }
    if (best) return this.pick(best); if (this.card) return this.closeCard();
    if (this.ray.intersectObject(this.board).length) return this.openPlan(); if (this.ray.intersectObject(this.safe.root, true).length) { this.ctx.audio.play('clang', { gain: 0.5 }); if (this.ctx.save.allWon) this.ctx.goTo('finale'); else void this.exchange(this.safeTalk.draw()); return; }
    const p = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(1, 0, 0), 5.1), v); if (p && p.z > -1.3 && p.z < 1.9 && p.y < 2.1 && p.y > 0) this.openWardrobe();
  }
  private pick(id: CrewId): void {
    const { ui, save, audio } = this.ctx; this.closeCard(false); this.hush(); this.chrome(false); const a = this.crew.get(id)!, hd = a.rig.bones.head.getWorldPosition(new THREE.Vector3()), into = linkInto(id), from = linkFrom(id), ready = save.data.favors.includes(into.id); audio.play('whoosh', { gain: 0.4 });
    this.goal = { p: new THREE.Vector3(hd.x + 0.78, hd.y + 0.12, hd.z + 3.7), t: new THREE.Vector3(hd.x + 0.75, hd.y - 0.2, hd.z), fov: 34 }; this.clearView(id, hd.x, hd.z); a.play(MANNERS[id].moves[0], { then: SPOTS[id].clip, restart: true }); a.boing(-4); if (id === 'lookout') a.play('sit');
    const c = (this.card = h('div', 'card crewcard', `<h2 class="big">${CREW[id].role}</h2><p>${CREW[id].blurb}</p><div class="facts"><div>Certain the safe holds <b>${CREW[id].thinks}</b>.</div><div class="${ready ? 'ready' : ''}">${ready ? `<b>Help ready:</b> ${into.effect}.` : `Easier with <b>${CREW[into.from].role}</b>: ${into.effect.charAt(0).toLowerCase()}${into.effect.slice(1)}.`}</div><div>Winning helps <b>${CREW[from.to].role}</b>.</div></div>`, ui.layer)); c.style.setProperty('--accent-dark', ACCENT[id].dark); c.dataset.crew = id;
    const row = h('div', 'row', '', c); ui.button(save.data.won[id] ? 'Play again' : 'Play', () => { if (save.data.tripTo !== id) save.change((d) => { d.returnTo = null; d.tripTo = null; d.trail = []; }); this.ctx.goTo(id); }, 'pink play', row).dataset.act = 'play'; ui.round(ICON.hanger, 'Outfits', () => { this.closeCard(); this.openWardrobe(id); }, row); ui.round('<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19" stroke="#24142f" stroke-width="5" stroke-linecap="round"/></svg>', 'Close', () => this.closeCard(), c).classList.add('x');
    this.time.after(0.25, () => this.say(id, ui.draw(`tap.${id}`, ON_TAP[id])), 'pick'); this.chat = 9;
  }
  /** Anyone who would block the shot steps out of it. */
  private clearView(star: CrewId | null, x = 0, z = 0): void { for (const [id, a] of this.crew) a.root.visible = star === null || id === star || a.root.position.z < z + 0.5 || Math.abs(a.root.position.x - x) > 2.1; }
  private closeCard(back = true): void { this.card?.remove(); this.card = null; this.time.cancel('pick'); if (back) { this.clearView(null); this.goal = HOME; this.chrome(true); this.hush(); } }
  private openPlan(): void { this.closeCard(); this.hush(); this.ctx.audio.play('whoosh', { gain: 0.4 }); this.overlay = planBoard(this.ctx, (id) => this.pick(id), () => this.ctx.goTo('finale')); }
  private openWardrobe(who: CrewId = nextJob(this.ctx.save.data.won) ?? 'muscle'): void {
    this.closeCard(); this.hush(); this.chrome(false);
    this.overlay = wardrobe(this.ctx, who, (id, w) => this.tryOn(id, w), (id, w) => this.portraits.shot(id, w, 'body'), () => { if (this.trying) this.settle(this.trying); this.trying = null; this.clearView(null); this.goal = HOME; this.hud(); });
  }
  private tryOn(id: CrewId, w: Worn): void {
    const a = this.crew.get(id)!; if (this.trying !== id) { if (this.trying) this.settle(this.trying); this.trying = id; a.root.position.copy(MIRROR); a.root.rotation.y = 0.32; a.overlay(null); a.lookAt(null); this.clearView(null); for (const [o, b] of this.crew) if (o !== id && b.root.position.distanceTo(MIRROR) < 2.2) b.root.visible = false; a.play('idle', { restart: true }); } const changed = a.worn.outfit !== w.outfit || a.worn.hat !== w.hat; a.wear(w);
    if (changed) { a.boing(-7); this.fx.burst({ kind: 'puff', at: new THREE.Vector3(MIRROR.x, 0.9, MIRROR.z), count: 16, speed: [1.5, 3.5], jitter: 0.4 }); this.fx.burst({ kind: 'star', at: new THREE.Vector3(MIRROR.x, 1.2, MIRROR.z + 0.3), count: 8 }); a.play(MANNERS[id].moves[1] === 'phone' ? 'shrug' : MANNERS[id].win, { then: 'idle', restart: true }); this.time.after(1.9, () => { if (this.trying === id) a.play('idle'); }); }
    const top = a.def.build.face.hatY + a.rig.world.head.y + 0.25; this.goal = { p: new THREE.Vector3(MIRROR.x + 1.15, top * 0.55, MIRROR.z + top * 1.5 + 1.5), t: new THREE.Vector3(MIRROR.x + 1.1, top * 0.5, MIRROR.z), fov: 34 };
  }

  // ---- talk ----
  private say(who: CrewId, text: string): number { this.hush(); const el = h('div', 'bubble', `<i></i><span>${text}</span>`, this.ctx.ui.layer); this.bubble = { el, who }; const t = this.ctx.audio.voice.speak(who, text) + 1.1, id = this.talkId; this.time.after(t, () => { if (id === this.talkId) this.hush(); }, 'talk'); return t; }
  private hush(): void { this.talkId++; this.time.cancel('talk'); this.bubble?.el.remove(); this.bubble = null; this.ctx.audio.voice.stop(); }
  private async exchange(lines: Array<[CrewId, string]>): Promise<void> { for (const [who, text] of lines) { const wait = this.say(who, text), id = this.talkId; for (const [o, a] of this.crew) a.lookAt(o === who || o === 'lookout' ? null : this.crew.get(who)!.rig.bones.head.getWorldPosition(new THREE.Vector3())); await this.time.wait(wait + 0.12, 'talk'); if (this.talkId !== id && this.talkId !== id + 1) return; } for (const a of this.crew.values()) a.lookAt(null); }

  // ---- frame ----
  private place(k: number): void {
    const c = this.cam, g = this.goal, cam = this.ctx.camera; c.p.lerp(g.p, k); c.t.lerp(g.t, k); c.fov = lerp(c.fov, g.fov, k); cam.position.copy(c.p); if (g === HOME) { cam.position.x += Math.sin(this.clock * 0.23) * 0.12; cam.position.y += Math.sin(this.clock * 0.31) * 0.05; }
    cam.lookAt(c.t); const wide = g === HOME ? Math.min(1, 2.05 / this.ctx.stage.aspect) : 1; cam.fov = c.fov * (g === HOME ? Math.max(wide, 0.86) : 1); cam.updateProjectionMatrix();
  }
  update(dt: number): void {
    this.clock += dt; this.time.update(dt); this.fx.update(dt); this.place(1 - Math.exp(-7 * dt));
    for (const [id, a] of this.crew) { const lv = this.ctx.audio.voice.level(id); if (lv > a.talk) a.talk = damp(a.talk, lv, 30, dt); a.update(dt); }
    if ((this.chat -= dt) < 0) { this.chat = 11 + this.ctx.rng.range(0, 5); if (!this.card && !this.overlay?.isConnected && !this.bubble) void this.exchange(this.bicker.draw()); }
    const v = new THREE.Vector3(), W = this.ctx.stage.width, H = this.ctx.stage.height; this.ctx.camera.updateMatrixWorld();
    for (const [id, a] of this.crew) { const t = this.tags.get(id); a.rig.bones.head.getWorldPosition(v); v.y += a.def.build.face.hatY + (a.worn.hat ? 0.42 : 0.12); v.project(this.ctx.camera); const x = (v.x * 0.5 + 0.5) * W, y = (0.5 - v.y * 0.5) * H; if (t) t.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; if (this.bubble?.who === id) { const el = this.bubble.el, w = el.offsetWidth / 2, bx = Math.min(W - w - 70, Math.max(w + 66, x)), by = Math.max(el.offsetHeight + 8, y - (t && t.style.visibility !== 'hidden' ? 27 : 6)); el.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px) translate(-50%, -100%)`; (el.firstElementChild as HTMLElement).style.left = `${Math.min(w * 2 - 22, Math.max(22, w + x - bx))}px`; } }
  }
  unmount(): void { for (const a of this.crew.values()) a.dispose(); this.crew.clear(); this.time.clear(); }
  debug = { pick: (id: CrewId) => this.pick(id), plan: () => this.openPlan(), wardrobe: (id: CrewId) => this.openWardrobe(id), tuning: () => tuningMenu(this.ctx, () => this.hud()), hush: () => { this.hush(); this.chat = 99; }, exchange: (i: number) => void this.exchange(BICKER[i]) };
}
export default (): GameModule => new Hideout();
