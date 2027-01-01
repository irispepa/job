import * as THREE from 'three';
import type { GameContext, GameModule } from '../../core/types';
import { Rng } from '../../core/rng';
import { Sim, type Cmd } from './sim';
import { Bot, TIDY } from './bot';
import { World } from './world';
import { EYE, type RoomId } from './layout';

export default (): GameModule => {
  let ctx: GameContext, sim: Sim, world: World, bot: Bot | null = null, free = false;
  const begin = (room: RoomId) => { sim = new Sim(new Rng(3), false, room); };
  return {
    async mount(c) {
      ctx = c; world = new World(c); await world.build((k) => c.progress(k)); begin(0); c.camera.fov = 60; c.camera.updateProjectionMatrix();
    },
    update(dt) {
      const cmd: Cmd = bot?.step(sim) ?? { mx: 0, my: 0, lx: 0, ly: 0, swap: false, busy: false }; if (!free) sim.step(cmd, ctx.tuning);
      for (const e of sim.events) if (e.t === 'door') world.openDoor(e.door, e.open); else if (e.t === 'break') world.props[sim.room].smash(e.prop); else if (e.t === 'spawn' && e.hatch >= 0) world.openHatch(sim.room, e.hatch);
      world.update(dt, sim.room, sim.hall, sim.ride > 0, sim.p.z); if (!free) { ctx.camera.position.set(sim.p.x, EYE, sim.p.z); ctx.camera.rotation.set(sim.p.pitch, sim.p.yaw, 0, 'YXZ'); }
    },
    unmount() { /* scene is freed by the shell */ },
    debug: {
      view(room: RoomId, x: number, y: number, z: number, tx: number, ty: number, tz: number) { free = true; begin(room); sim.ride = 0; sim.hall = false; sim.p.z = room === 2 ? -50 : 0; world.update(1, room, false, false, ({ 0: 0, 1: -20, 2: -55, 3: -80 })[room]); ctx.camera.position.set(x, y, z); ctx.camera.lookAt(tx, ty, tz); },
      place(n: 'step' | 'hall' | 'lift1', x: number, y: number, z: number, tx: number, ty: number, tz: number) { free = true; world.force(n); ctx.camera.position.set(x, y, z); ctx.camera.lookAt(tx, ty, tz); },
      auto(on: boolean) { bot = on ? new Bot(new Rng(4), TIDY) : null; free = false; },
      tris() { const o: string[] = []; ctx.scene.traverseVisible((m) => { const k = m as THREE.Mesh; if (k.isMesh) o.push(`${k.name || k.type} ${((k.geometry.index?.count ?? k.geometry.attributes.position.count) / 3) * ((k as THREE.InstancedMesh).count ?? 1)} ${k.castShadow ? 'S' : ''}`); }); return o; },
      extraSolids() { const out: string[] = []; (['lobby', 'offices', 'security', 'penthouse', 'hall', 'lift1'] as const).forEach((n) => { for (const b of world.set(n).solids) { const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2; if (!sim.solids.length) return; if (!ALL.some((q) => cx > q.x0 - 0.05 && cx < q.x1 + 0.05 && cz > q.z0 - 0.05 && cz < q.z1 + 0.05)) out.push(`${n} ${cx.toFixed(2)},${cz.toFixed(2)}`); } }); return out; },
    },
  };
};
import { SOLIDS as ALL } from './layout';
