import * as THREE from 'three';
import type { Stage } from '../core/stage';
import type { Save, Worn } from '../core/save';
import type { CrewId } from '../core/types';
import { Actor } from './actor';
import { MANNERS } from './clips';

/** Head shots and wardrobe pictures, rendered from the real models and cached per outfit. */
export class Portraits {
  private cache = new Map<string, string>();
  constructor(private readonly stage: Stage, private readonly save: Save) {}
  get(who: CrewId): string { return this.shot(who, this.save.data.worn[who], 'face'); }
  shot(who: CrewId, worn: Worn, frame: 'face' | 'body'): string {
    const key = `${who}|${worn.outfit}|${worn.hat}|${frame}`; let url = this.cache.get(key); if (url) return url;
    const scene = new THREE.Scene(), a = new Actor(who, worn); scene.environment = this.stage.environment; scene.environmentIntensity = 0.7;
    const key1 = new THREE.DirectionalLight('#fff0d8', 2.6); key1.position.set(2, 3, 3); scene.add(key1, new THREE.HemisphereLight('#cfe0ff', '#b06a80', 1.1), a.root);
    if (frame === 'body') { a.play(MANNERS[who].idle); for (let i = 0; i < 40; i++) a.update(1 / 60); } else { a.play('idle'); for (let i = 0; i < 30; i++) a.update(1 / 60); }
    a.root.updateMatrixWorld(true); const head = a.rig.bones.head.getWorldPosition(new THREE.Vector3()), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 20), tall = worn.hat ? 0.12 : 0;
    const hy = this.stage && head.y + a.def.build.face.hatY * 0.5 + tall * 0.5, r = a.def.build.face.hatY + 0.16 + tall * 1.4;
    if (frame === 'face') { cam.position.set(0.55, hy + 0.08, 3.1 * (r / 0.56)); cam.lookAt(0, hy, 0); } else { const top = head.y + a.def.build.face.hatY + tall * 2; cam.fov = 24; cam.position.set(1.0, top * 0.6, top * 2.32 + 0.25); cam.lookAt(0, top * 0.5, 0); }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    url = this.stage.snapshot(scene, cam, frame === 'face' ? 192 : 256, frame === 'face' ? 192 : 256); a.dispose(); key1.dispose(); this.cache.set(key, url); return url;
  }
}
