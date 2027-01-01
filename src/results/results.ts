import * as THREE from 'three';
import type { GameContext, GameId, GameModule, GameResult, PlaceId } from '../core/types';
import type { Link } from '../links/links';
import { ACCENT, P } from '../kit/palette';
import { Actor } from '../characters/actor';
import { MANNERS } from '../characters/clips';
import { CREW } from '../characters/crew';
import { Fx } from '../kit/fx';
import { LightRig } from '../kit/lighting';
import { Timeline } from '../core/timeline';
import { ease } from '../core/math';
import { h } from '../ui/ui';
import { part, drum, FIN } from '../kit/geo';
import { toyMaterial } from '../kit/materials';
import { DIGITS } from '../core/combination';
import './results.css';

export interface ResultInfo { game: GameId; result: GameResult; first: boolean; favor: Link | null; back: PlaceId | null; retry: () => void; go: (p: PlaceId) => void }

/** One result screen for the whole game: the crew member reacts, the numbers land, and one tap moves on. */
export class Results implements GameModule {
  private ctx!: GameContext; private actor!: Actor; private fx = new Fx(['confetti', 'puff']); private time = new Timeline();
  constructor(private readonly info: ResultInfo) {}
  mount(ctx: GameContext): void {
    this.ctx = ctx; const { game, result: r } = this.info, a = ACCENT[game], { scene, camera } = ctx;
    new LightRig(scene, ctx.stage, { key: '#fff0d0', keyPower: 3.2, keyFrom: [3, 5, 4], sky: '#dfe9ff', ground: a.main, fill: 1.3, haze: r.won ? a.main : P.plum, hazeNear: 9, hazeFar: 26, shadowSize: 3 });
    // sunburst wall, turning slowly behind them
    const wall = new THREE.Mesh(new THREE.CircleGeometry(16, 48), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { t: { value: 0 }, a: { value: new THREE.Color(r.won ? a.main : P.plum) }, b: { value: new THREE.Color(r.won ? a.light : P.dusk) } }, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec2 p; uniform float t; uniform vec3 a, b; void main(){ float s = sin(atan(p.y, p.x) * 12.0 + t); gl_FragColor = vec4(mix(a, b, smoothstep(-0.06, 0.06, s) * 0.55) * (1.05 - length(p) * 0.035), 1.0); }' }));
    wall.position.set(-1.1, 1.3, -6); wall.name = 'burst'; scene.add(wall);
    const plinth = new THREE.Mesh(part(drum(0.95, 0.3, 0.06, 40), r.won ? P.cream : P.steel, FIN.gloss, { at: [0, -0.15, 0] }), toyMaterial()); plinth.receiveShadow = true; plinth.position.x = -1.35; scene.add(plinth);
    this.actor = new Actor(game, ctx.save.data.worn[game]); this.actor.root.position.x = -1.35; this.actor.root.rotation.y = 0.22; scene.add(this.actor.root, this.fx.group);
    this.actor.mood = r.won ? 'happy' : 'sad'; this.actor.play(r.won ? MANNERS[game].win : 'sulk');
    const tall = this.actor.def.build.face.hatY + this.actor.rig.world.head.y; camera.fov = 30; camera.position.set(0.12, tall * 0.55 + 0.22, tall * 2.15 + 1.75); camera.lookAt(0.12, tall * 0.5, 0); camera.updateProjectionMatrix();
    ctx.audio.play(r.won ? 'fanfare' : 'womp', { gain: 0.7, delay: 0.2 }); this.card(); if (r.won) for (let i = 0; i < 4; i++) this.time.after(0.15 + i * 0.4, () => this.fx.burst({ kind: 'confetti', at: new THREE.Vector3(-1.35 + (i % 2 ? 1.4 : -1.4), 0.1, 0.4), count: 70, dir: new THREE.Vector3(i % 2 ? -0.35 : 0.35, 1, 0), spread: 0.35, floor: 0.02, linger: 2 }));
  }
  private card(): void {
    const { info, ctx } = this, { result: r, game } = info, ui = ctx.ui, box = h('div', `result ${r.won ? 'won' : 'lost'}`, '', ui.layer); box.style.setProperty('--accent', ACCENT[game].main);
    const head = h('div', 'head', '', box); h('div', 'tag', r.won ? `${CREW[game].role}: done` : `${CREW[game].role}: not quite`, head); h('h1', 'big', r.headline, box); h('p', 'quip', r.quip, box);
    if (r.stars !== undefined && r.won) { const s = h('div', 'stars', '', head); for (let i = 0; i < 3; i++) { const e = h('span', i < r.stars ? 'on' : '', '★', s); if (i < r.stars) this.time.after(0.5 + i * 0.22, () => { e.classList.add('hit'); ctx.audio.play('star', { rate: 1 + i * 0.12 }); ctx.feel.shake(0.12); }); } }
    const st = h('div', 'stats', '', box); for (const x of r.stats.slice(0, 4)) h('div', '', `<b>${x.value}</b>${x.label}`, st); if (r.cash) { const c = h('div', 'pay', '<b>$0</b>earned', st).querySelector('b')!; this.time.after(0.7, () => { ctx.audio.play('cash'); this.time.tween(0.6, (k) => { c.textContent = `$${Math.round(r.cash * k).toLocaleString('en-US')}`; }, ease.out); }); }
    const prize = h('div', 'prize', '', box);
    if (info.first) { const d = h('div', 'digit', `Safe digit <b>${DIGITS[game]}</b>`, prize); this.time.after(1.1, () => { d.classList.add('hit'); ctx.audio.play('stamp'); ctx.feel.shake(0.25); }); }
    if (info.favor) { const f = h('div', 'favor', `<b>Favor earned:</b> ${info.favor.favor}. Helps ${CREW[info.favor.to].role}.`, prize); this.time.after(1.5, () => f.classList.add('hit')); }
    const row = h('div', 'go', '', box);
    if (!r.won) { ui.button('Again!', info.retry, 'pink', row).dataset.act = 'retry'; ui.button('Hideout', () => info.go('hideout'), 'plain', row).dataset.act = 'hideout'; }
    else if (info.back) { ui.button(`Back to ${CREW[info.back as GameId].role}`, () => info.go(info.back!), 'pink', row).dataset.act = 'back'; ui.button('Hideout', () => info.go('hideout'), 'plain', row).dataset.act = 'hideout'; }
    else { ui.button('Hideout', () => info.go('hideout'), 'pink', row).dataset.act = 'hideout'; ui.button('Play again', info.retry, 'plain', row).dataset.act = 'retry'; }
    if (!prize.childElementCount) prize.remove();
    const room = ctx.stage.height - 20, tall = box.scrollHeight; if (tall > room) box.style.zoom = String(Math.max(0.8, room / tall));
  }
  update(dt: number): void {
    this.time.update(dt); this.actor.update(dt); this.fx.update(dt); const w = this.ctx.scene.getObjectByName('burst') as THREE.Mesh; (w.material as THREE.ShaderMaterial).uniforms.t.value += dt * 0.6;
  }
  unmount(): void { this.actor.dispose(); this.time.clear(); }
}
