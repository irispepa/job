import type { GameModule } from '../../core/types';
import * as THREE from 'three';
import { LightRig } from '../../kit/lighting';
import { cityMap } from './maps';
import { City } from './city';
import { MOODS, buildSky } from './sky';
let city: City;
export default (): GameModule => { let time = 0; const m: GameModule = { async mount(ctx) { const id = (ctx.save.data.notes['driver.chase'] ?? 0) as 0 | 1, map = cityMap(id); const rig = new LightRig(ctx.scene, ctx.stage, MOODS[map.mood], 1536); const t = performance.now(); city = new City(map, ctx.links.active); await city.build(ctx.progress, async () => {}); time = performance.now() - t; const sky = buildSky(map.mood, new THREE.Vector3(-34, 12, 20)); ctx.scene.add(city.group, sky); ctx.camera.near = 0.3; ctx.camera.far = 420; ctx.camera.fov = 60; ctx.camera.updateProjectionMatrix(); const look = (road: number, s: number, d = 0, y = 3.4, yaw = 0, pitch = -0.08) => { const p = [map.main, ...map.cuts.map((c) => c.path)][road], q = p.spot(s, d); ctx.camera.position.set(q.x, q.y + y, q.z); ctx.camera.rotation.set(pitch, q.h - Math.PI / 2 + yaw, 0, 'YXZ'); sky.position.copy(ctx.camera.position); city.show(road, s, road ? map.cuts[road - 1].a : s); rig.follow(q.x + Math.cos(q.h) * 22, q.y, q.z - Math.sin(q.h) * 22); }; look(0, 5); m.debug = { look, time: () => time } as never; }, update() {}, unmount() { city.dispose(); } }; return m; };
