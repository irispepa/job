import * as THREE from 'three';
import type { GameContext, GameModule } from '../../core/types';
import { LightRig } from '../../kit/lighting';
import { Scenery } from '../../kit/scenery';
import { Actor } from '../../characters/actor';
import { dressLobby } from './rooms/lobby';
import { stub } from '../stub';

/** Proof room: the lobby, lit. The raid is built on top of this. */
export default (): GameModule => {
  const fallback = stub('muscle')(); let spin: THREE.Object3D[] = [], rig: LightRig, a: Actor, scenery: Scenery;
  return {
    async mount(ctx: GameContext) {
      await fallback.mount(ctx); ctx.scene.clear(); ctx.ui.closeHelp();
      rig = new LightRig(ctx.scene, ctx.stage, { key: '#ffb071', keyPower: 11, keyFrom: [-10, 7.4, 3.4], sky: '#ffdcc0', ground: '#b0566a', fill: 1.15, haze: '#e59a8c', hazeNear: 8, hazeFar: 70, shadowSize: 11, environment: 0.5 });
      scenery = new Scenery({ sky: '#ffe3cc', ground: '#c9705f', power: 0.5, bounce: 0.6, bounceColor: '#d9776a', reach: 2.4 }); spin = dressLobby(scenery, [0, 0, 0]).spin;
      ctx.scene.add(await scenery.build(ctx.progress)); rig.follow(0, 0, 0);
      a = new Actor('insideman'); a.root.position.set(1.9, 0, 3.4); a.root.rotation.y = 0.4; ctx.scene.add(a.root);
      ctx.camera.fov = 62; ctx.camera.position.set(1.1, 1.6, 9.6); ctx.camera.lookAt(-0.3, 1.9, -4); ctx.camera.updateProjectionMatrix();
    },
    update(dt) { for (const s of spin) s.rotation.y += dt * 0.35; a.update(dt); }, unmount() { a.dispose(); },
    debug: { solids: () => scenery.solids.length },
  };
};
