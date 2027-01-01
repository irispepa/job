import type { GameContext, GameModule } from '../core/types';
import { LightRig } from '../kit/lighting';
import { Actor } from '../characters/actor';
import { CREW } from '../characters/crew';

/** Placeholder with a win and a lose button, so the whole path works before the games do. */
export const stub = (id: keyof typeof CREW) => (): GameModule => {
  let a: Actor;
  return {
    mount(ctx: GameContext) {
      new LightRig(ctx.scene, ctx.stage, { key: '#fff0d0', keyPower: 3, keyFrom: [3, 5, 4], sky: '#cfe0ff', ground: '#b06a80', fill: 1.2, haze: '#4b4f9e', hazeNear: 8, hazeFar: 30, shadowSize: 3 });
      a = new Actor(id, ctx.save.data.worn[id]); ctx.scene.add(a.root); ctx.camera.position.set(0, 1.4, 5); ctx.camera.lookAt(0, 0.9, 0);
      const end = (won: boolean) => ctx.finish({ won, cash: won ? 200 : 40, headline: won ? 'Done it' : 'Not done it', quip: 'This is a placeholder.', stats: [], stars: won ? 2 : 0 });
      const w = ctx.ui.button('Win', () => end(true), 'pink'), l = ctx.ui.button('Lose', () => end(false), 'plain'); for (const [b, x] of [[w, 200], [l, 320]] as const) Object.assign(b.style, { position: 'absolute', left: `${x}px`, bottom: '40px' });
      if (ctx.links.link && !ctx.links.active) ctx.ui.help(ctx.links.link);
    },
    update(dt) { a.update(dt); }, unmount() { a.dispose(); },
  };
};
