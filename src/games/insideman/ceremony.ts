import * as THREE from 'three';
import type { GameContext } from '../../core/types';
import { Spring, clamp, ease, lerp, smooth } from '../../core/math';
import { Timeline } from '../../core/timeline';
import { FIN, drum, join, part, rbox, ring, slab } from '../../kit/geo';
import { lightShaft } from '../../kit/props';
import { toyMaterial } from '../../kit/materials';
import { drawn } from '../../kit/textures';
import { P } from '../../kit/palette';
import type { Fx } from '../../kit/fx';
import type { Chef } from './chef';
import type { Inspector } from './figure';
import type { Diners } from './diners';
import type { Machines } from './machines';
import { label } from './set';

/** A badge the size of his ambition. */
function badge(): THREE.Group {
  const g = new THREE.Group(), pleats: THREE.BufferGeometry[] = []; for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; pleats.push(part(rbox(0.24, 0.24, 0.05, 0.03, 1), i % 2 ? P.glaze : P.rose, FIN.cloth, { at: [Math.cos(a) * 0.5, Math.sin(a) * 0.5, -0.03], rot: [0, 0, a + 0.78] })); }
  for (const k of [-1, 1]) pleats.push(part(slab([[-0.14, 0], [0.14, 0], [0.16, -0.75], [0, -0.62], [-0.16, -0.75]], 0.04, 0.01), k > 0 ? P.glaze : P.rose, FIN.cloth, { at: [k * 0.17, -0.4, -0.06], rot: [0, 0, k * 0.2] })); pleats.push(part(drum(0.5, 0.1, 0.03, 40), P.mustard, FIN.brass, { rot: [Math.PI / 2, 0, 0] }), part(ring(0.44, 0.025, 40, 6), P.lemon, FIN.brass, { at: [0, 0, 0.055] }));
  const m = new THREE.Mesh(join(pleats), toyMaterial()); m.castShadow = true; const face = new THREE.Mesh(new THREE.CircleGeometry(0.415, 40), new THREE.MeshBasicMaterial({ map: drawn(384, 384, (c, w) => { c.fillStyle = P.lemon; c.fillRect(0, 0, w, w); c.fillStyle = P.ink; c.textAlign = 'center'; c.textBaseline = 'middle'; const t = (s: string, y: number, z: number, col: string = P.ink) => { c.fillStyle = col; c.font = `800 ${w * z}px Futura, "Avenir Next Condensed", sans-serif`; c.fillText(s, w / 2, w * y, w * 0.86); }; t('ASSISTANT', 0.3, 0.16); t('TO THE', 0.43, 0.08, P.rose); t('MANAGER', 0.57, 0.18); t('(LASAGNA)', 0.73, 0.1, P.rose); t('★ ★ ★', 0.14, 0.09, P.rose); }) })); face.position.z = 0.062; g.add(m, face); return g;
}
/** Promotion: the lights go down, the badge comes down harder, and an enormous lasagna is wheeled into the plot. */
const HERE = -1.58;
export class Ceremony {
  private readonly time = new Timeline(); private readonly badge = badge(); private readonly drop = new Spring(3, 3, 120, 13); private readonly tip = new Spring(0, 0, 46, 4.5); private readonly beam: THREE.Mesh[] = []; private t = 0; private roll = 0; private readonly sign: THREE.Mesh; done = false; private readonly from = new THREE.Vector3(); private readonly look = new THREE.Vector3(); private landed = false;
  constructor(private readonly ctx: GameContext, private readonly chef: Chef, private readonly boss: Inspector, private readonly diners: Diners, private readonly kit: Machines, private readonly fx: Fx, private readonly home: { pos: THREE.Vector3; at: THREE.Vector3 }, say: (what: 'win' | 'turret') => void) {
    const { scene, audio, feel } = ctx; this.from.copy(home.pos); this.look.copy(home.at); chef.free = true; const a = chef.actor; a.play('idle'); a.mood = 'happy'; a.root.position.set(HERE, 0, 0.1); a.root.rotation.y = 0; scene.add(this.badge); this.badge.visible = false;
    for (const k of [-1, 1]) { const b = lightShaft(1.5, 5.2, '#ffe9bd', 0.34); b.position.set(HERE + k * 0.85, 2.9, 0.35); b.rotation.z = k * -0.33; scene.add(b); this.beam.push(b); }
    this.sign = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.33), new THREE.MeshBasicMaterial({ map: drawn(392, 120, label('FOR: TURRET ROOM', P.ink, P.lemon)) })); this.sign.position.set(0, 1.5, 0.475); this.sign.rotation.z = -0.04; kit.lasagna.group.add(this.sign); audio.music.intensity = 0.25; audio.play('outage', { gain: 0.3, rate: 1.4 });
    const T = this.time; T.after(0.5, () => { audio.play('clunk'); feel.shake(0.1); }); T.after(0.85, () => { this.badge.visible = true; this.drop.target = 0; audio.play('whoosh', { rate: 0.8 }); });
    T.after(2.3, () => say('win')); T.after(4.5, () => { this.rolling = true; audio.play('fanfare', { gain: 0.5 }); kit.lasagna.set(10); kit.lasagna.group.scale.setScalar(1.08); kit.lasagna.group.position.set(-6.2, 0, 0.0); }); T.after(6.3, () => { audio.play('thud'); feel.shake(0.28); kit.lasagna.wobble.kick(2.4); chef.actor.play('flourish', { then: 'idle', restart: true }); this.confetti(60); }); T.after(6.6, () => say('turret')); T.after(9.4, () => { this.done = true; });
  }
  private rolling = false;
  private confetti(n: number): void { for (const k of [-1, 1]) this.fx.burst({ kind: 'confetti', at: new THREE.Vector3(HERE + k * 1.7, 1.1, 0.7), count: n, dir: new THREE.Vector3(-k * 0.35, 1, 0), spread: 0.4, speed: [3, 6.5], floor: 0.95, linger: 2, size: [0.045, 0.085] }); }
  private land(): void { const { audio, feel } = this.ctx; this.landed = true; feel.impact(0.8); feel.flash(0.35); audio.play('slam'); audio.play('star', { delay: 0.05 }); this.tip.kick(1.9); this.chef.actor.play('hit', { then: 'flourish', restart: true }); this.chef.actor.boing(-7); this.kit.quake(0.9, 0); this.diners.cheer(); this.diners.gasp(1, true); this.confetti(110); audio.play('cheer', { gain: 0.5, delay: 0.1 }); if (!this.boss.sitting) { this.boss.act('clap', 0.8); this.boss.face = { lid: 0.5, smile: 0.3, worry: 0.6 }; } this.fx.ring(new THREE.Vector3(HERE, 1.2, 0.5), 0.95, P.lemon, 0.26, new THREE.Vector3(0, 0.3, 1).normalize()); }
  /** How dark the room should be. */
  get dim(): number { return smooth(clamp(this.t / 0.6)) * (1 - 0.5 * smooth(clamp((this.t - 4.4) / 0.8))); }
  update(dt: number, cam: THREE.PerspectiveCamera): void {
    this.t += dt; this.time.update(dt); const near = smooth(clamp(this.t / 1.1)), wide = smooth(clamp((this.t - 4.3) / 1.1)), a = this.chef.actor; cam.position.set(lerp(lerp(0, HERE, near), -2.1, wide), lerp(lerp(this.home.pos.y, 2.5, near), 3.1, wide), lerp(lerp(this.home.pos.z, 6.2, near), 8.2, wide)); this.look.set(lerp(lerp(0, HERE, near), -2.1, wide), lerp(lerp(this.home.at.y, 1.5, near), 1.6, wide), lerp(this.home.at.z, 0, near)); cam.lookAt(this.look);
    if (this.badge.visible) { const was = this.drop.x; this.drop.step(dt); if (!this.landed && was > 0.05 && this.drop.x <= 0.05) this.land(); this.tip.target = this.landed ? 0.2 : 0; this.tip.step(dt); const sway = this.landed ? Math.sin(this.t * 2.2) * 0.03 : 0; a.root.rotation.z = -this.tip.x * 0.55 + sway; a.root.position.x = HERE + this.tip.x * 0.12; this.badge.position.set(HERE - 0.36 + this.tip.x * 0.4 + this.drop.x * 0.1, 1.08 + Math.max(-0.1, this.drop.x) + (a.rig.bones.hips.position.y - a.rig.rest.hips[1]) * 0.5, 0.46); this.badge.rotation.set(-0.06, 0.1, this.tip.x * -0.9 - 0.06 + this.drop.x * 0.5); const s = 0.76; this.badge.scale.setScalar(s); }
    if (this.rolling) { this.roll += dt; const k = ease.out(clamp(this.roll / 1.7)); this.kit.lasagna.group.position.set(lerp(-6.2, -3.15, k), 0, 0.02); this.kit.lasagna.group.rotation.y = lerp(0.3, 0.1, k); if (this.roll < 1.6 && Math.floor(this.roll * 9) !== Math.floor((this.roll - dt) * 9)) this.ctx.audio.play('tick', { gain: 0.35, rate: 0.6 }); }
    const on = smooth(clamp((this.t - 0.45) / 0.25)); for (const b of this.beam) (b.material as THREE.ShaderMaterial).uniforms.k.value = 0.62 * on; this.beam.forEach((b, i) => { b.rotation.z = (i ? -0.33 : 0.33) + Math.sin(this.t * 1.3 + i) * 0.03; });
  }
}
