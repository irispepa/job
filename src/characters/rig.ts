import * as THREE from 'three';

/** One skeleton for everyone. Same names, different proportions. L is the character's own left. */
export const BONES = [
  'root', 'hips', 'spine', 'chest', 'neck', 'head', 'hat', 'mouth', 'browL', 'browR', 'eyeL', 'eyeR', 'lidL', 'lidR',
  'armL', 'foreL', 'handL', 'propL', 'armR', 'foreR', 'handR', 'propR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR',
] as const;
export type BoneName = (typeof BONES)[number];
export const BONE_INDEX = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<BoneName, number>;
const PARENT: Record<BoneName, BoneName | null> = {
  root: null, hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', hat: 'head', mouth: 'head', browL: 'head', browR: 'head', eyeL: 'head', eyeR: 'head', lidL: 'head', lidR: 'head',
  armL: 'chest', foreL: 'armL', handL: 'foreL', propL: 'handL', armR: 'chest', foreR: 'armR', handR: 'foreR', propR: 'handR',
  legL: 'hips', shinL: 'legL', footL: 'shinL', legR: 'hips', shinR: 'legR', footR: 'shinR',
};

/** Proportions in metres. Everything else is derived. */
export interface Build {
  thigh: number; shin: number; ankle: number; hipW: number;
  spine: number; chest: number; neck: number; shoulderW: number; shoulderDrop: number;
  upper: number; fore: number; hand: number;
  /** Face layout in head space; head bone sits at the base of the skull. */
  face: { eyeY: number; eyeX: number; eyeZ: number; eyeR: number; browY: number; mouthY: number; mouthZ: number; hatY: number; hatZ?: number; hatScale: number; hatTilt?: number };
}
export function restOffsets(b: Build): Record<BoneName, [number, number, number]> {
  const f = b.face, side = (s: 1 | -1) => ({
    arm: [s * b.shoulderW, b.chest - b.shoulderDrop, 0] as [number, number, number], leg: [s * b.hipW, 0, 0] as [number, number, number],
    eye: [s * f.eyeX, f.eyeY, f.eyeZ] as [number, number, number], brow: [s * f.eyeX, f.browY, f.eyeZ + f.eyeR * 0.75] as [number, number, number],
  }), L = side(1), R = side(-1);
  return {
    root: [0, 0, 0], hips: [0, b.thigh + b.shin + b.ankle, 0], spine: [0, 0.04, 0], chest: [0, b.spine, 0], neck: [0, b.chest, 0], head: [0, b.neck, 0],
    hat: [0, f.hatY, f.hatZ ?? 0], mouth: [0, f.mouthY, f.mouthZ], browL: L.brow, browR: R.brow, eyeL: L.eye, eyeR: R.eye, lidL: L.eye, lidR: R.eye,
    armL: L.arm, foreL: [0, -b.upper, 0], handL: [0, -b.fore, 0], propL: [0, -b.hand * 0.55, b.hand * 0.2], armR: R.arm, foreR: [0, -b.upper, 0], handR: [0, -b.fore, 0], propR: [0, -b.hand * 0.55, b.hand * 0.2],
    legL: L.leg, shinL: [0, -b.thigh, 0], footL: [0, -b.shin, 0], legR: R.leg, shinR: [0, -b.thigh, 0], footR: [0, -b.shin, 0],
  };
}

export interface Rig { bones: Record<BoneName, THREE.Bone>; list: THREE.Bone[]; skeleton: THREE.Skeleton; rest: Record<BoneName, [number, number, number]>; build: Build; world: Record<BoneName, THREE.Vector3> }
export function createRig(build: Build): Rig {
  const rest = restOffsets(build), bones = {} as Record<BoneName, THREE.Bone>, world = {} as Record<BoneName, THREE.Vector3>;
  for (const n of BONES) {
    const b = new THREE.Bone(); b.name = n; b.position.set(...rest[n]); b.rotation.order = 'YXZ'; bones[n] = b;
    const p = PARENT[n]; world[n] = new THREE.Vector3(...rest[n]); if (p) { bones[p].add(b); world[n].add(world[p]); }
  }
  const list = BONES.map((n) => bones[n]); bones.root.updateMatrixWorld(true);
  return { bones, list, skeleton: new THREE.Skeleton(list), rest, build, world };
}

/** A rigid piece of toy attached to one bone, authored in that bone's own space. */
export interface Piece { bone: BoneName; geo: THREE.BufferGeometry }

/** Pieces become one skinned mesh with every vertex owned by a single bone: one draw call, no rubbery joints. */
export function assemble(rig: Rig, pieces: Piece[]): THREE.BufferGeometry {
  let verts = 0, idx = 0; for (const p of pieces) { verts += p.geo.attributes.position.count; idx += p.geo.index!.count; }
  const out = new THREE.BufferGeometry(), pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), clr = new Float32Array(verts * 3), srf = new Float32Array(verts * 3), si = new Uint16Array(verts * 4), sw = new Float32Array(verts * 4), ix = new Uint32Array(idx);
  let v = 0, k = 0;
  for (const { bone, geo } of pieces) {
    const o = rig.world[bone], p = geo.attributes.position, n = p.count, b = BONE_INDEX[bone];
    for (let i = 0; i < n; i++) { const j = (v + i) * 3; pos[j] = p.getX(i) + o.x; pos[j + 1] = p.getY(i) + o.y; pos[j + 2] = p.getZ(i) + o.z; si[(v + i) * 4] = b; sw[(v + i) * 4] = 1; }
    nor.set(geo.attributes.normal.array as Float32Array, v * 3); clr.set(geo.attributes.color.array as Float32Array, v * 3); srf.set(geo.attributes.surf.array as Float32Array, v * 3);
    const a = geo.index!.array; for (let i = 0; i < a.length; i++) ix[k + i] = a[i] + v; k += a.length; v += n; geo.dispose();
  }
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(clr, 3)); out.setAttribute('surf', new THREE.BufferAttribute(srf, 3));
  out.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); out.setIndex(new THREE.BufferAttribute(ix, 1));
  return out;
}
