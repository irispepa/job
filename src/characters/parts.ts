import type { BufferGeometry } from 'three';
import { FIN, ball, cyl, drum, join, lathe, part, pill, rbox, ring, slab, tube, type Finish, type Place } from '../kit/geo';
import { P } from '../kit/palette';
import type { BoneName, Build, Piece } from './rig';

/** Collects pieces with very little ceremony. */
export class Kit {
  readonly pieces: Piece[] = [];
  put(bone: BoneName, geo: BufferGeometry, color: string, finish: Finish = FIN.vinyl, place: Place = {}): this { this.pieces.push({ bone, geo: part(geo, color, finish, place) }); return this; }
  /** Same piece on both sides. Written for the left; x, yaw and roll are mirrored. */
  both(bone: 'arm' | 'fore' | 'hand' | 'leg' | 'shin' | 'foot', geo: () => BufferGeometry, color: string, finish: Finish = FIN.vinyl, place: Place = {}): this {
    for (const s of [1, -1] as const) {
      const [x, y, z] = place.at ?? [0, 0, 0], [a, b, c] = place.rot ?? [0, 0, 0];
      this.put(`${bone}${s > 0 ? 'L' : 'R'}` as BoneName, geo(), color, finish, { at: [x * s, y, z], rot: [a, b * s, c * s], scale: place.scale });
    }
    return this;
  }
  raw(bone: BoneName, geo: BufferGeometry): this { this.pieces.push({ bone, geo }); return this; }
}

export interface LimbStyle {
  skin: string; sleeve: string; sleeveFin?: Finish;
  /** How far the sleeve runs: 0 bare, 1 to the elbow, 2 to the wrist. */
  sleeveLen: 0 | 1 | 2; cuff?: string; glove?: string; gloveFin?: Finish;
  armR: number; foreR: number; handR: number;
  trouser: string; trouserFin?: Finish; /** 0 bare, 1 to the knee, 2 to the ankle. */ legLen: 0 | 1 | 2; sock?: string;
  thighR: number; shinR: number; shoe: string; sole?: string; shoeFin?: Finish; shoeL: number; shoeW: number; shoeH: number; joint?: string;
}
/** Arms, mitts, legs and shoes. Ball joints show on purpose: these are toys. */
export function limbs(k: Kit, b: Build, s: LimbStyle): Kit {
  const joint = s.joint ?? P.ink, arm = s.sleeveLen > 0 ? s.sleeve : s.skin, fore = s.sleeveLen > 1 ? s.sleeve : s.skin, sf = s.sleeveFin ?? FIN.cloth, glove = s.glove ?? s.skin, gf = s.glove ? s.gloveFin ?? FIN.vinyl : FIN.skin;
  k.both('arm', () => lathe([[0, -b.upper * 0.96], [s.armR * 0.95, -b.upper * 0.95], [s.armR * 0.95, -b.upper * 0.5], [s.armR * 1.35, -s.armR * 0.2], [s.armR * 1.25, s.armR * 0.9], [s.armR * 0.5, s.armR * 1.3], [0, s.armR * 1.3]], 14, 1), arm, s.sleeveLen > 0 ? sf : FIN.skin);
  k.both('fore', () => ball(s.foreR * 0.84, 12), joint, FIN.rubber);
  k.both('fore', () => lathe([[0, -b.fore], [s.foreR * 0.95, -b.fore * 1.01], [s.foreR * 1.2, -b.fore * 0.45], [s.foreR * 0.95, -b.fore * 0.06], [0, -b.fore * 0.03]], 14, 1), fore, s.sleeveLen > 1 ? sf : FIN.skin);
  if (s.cuff) { const at = s.sleeveLen > 1 ? -b.fore * 0.93 : 0; if (s.sleeveLen > 1) k.both('fore', () => drum(s.foreR * 1.1, s.foreR * 0.5, 0.012, 14), s.cuff!, sf, { at: [0, at, 0] }); else k.both('arm', () => drum(s.armR * 1.14, s.armR * 0.45, 0.012, 14), s.cuff!, sf, { at: [0, -b.upper * 0.88, 0] }); }
  mitt(k, s.handR, glove, gf);
  const tf = s.trouserFin ?? FIN.cloth, thigh = s.legLen > 0 ? s.trouser : s.skin, shin = s.legLen > 1 ? s.trouser : s.sock ?? s.skin;
  k.both('leg', () => lathe([[0, -b.thigh * 0.96], [s.thighR * 0.86, -b.thigh * 0.95], [s.thighR * 0.95, -b.thigh * 0.4], [s.thighR * 1.15, 0], [0, s.thighR * 0.5]], 14, 1), thigh, s.legLen > 0 ? tf : FIN.skin);
  k.both('shin', () => ball(s.shinR * 0.94, 12), s.legLen > 0 ? thigh : joint, tf);
  k.both('shin', () => lathe([[0, -b.shin], [s.shinR * 0.8, -b.shin], [s.shinR * (s.legLen > 1 ? 1.06 : 1.0), -b.shin * 0.45], [s.shinR * 0.92, -b.shin * 0.02], [0, 0]], 14, 1), shin, tf);
  const sf2 = s.shoeFin ?? FIN.vinyl;
  k.both('foot', () => rbox(s.shoeW, s.shoeH, s.shoeL, s.shoeH * 0.48, 3), s.shoe, sf2, { at: [0, -b.ankle + s.shoeH * 0.5 + 0.012, s.shoeL * 0.24] });
  k.both('foot', () => ball(s.shoeW * 0.56, 12), s.shoe, sf2, { at: [0, -b.ankle + s.shoeH * 0.55, s.shoeL * 0.5], scale: [1, (s.shoeH / s.shoeW) * 1.15, 1.05] });
  k.both('foot', () => rbox(s.shoeW * 1.06, 0.03, s.shoeL * 1.1, 0.014, 1), s.sole ?? P.ink, FIN.rubber, { at: [0, -b.ankle + 0.015, s.shoeL * 0.3] });
  return k;
}
/** A chunky mitt: palm, one block of fingers, a thumb. Never five fingers. */
export function mitt(k: Kit, r: number, color: string, fin: Finish): Kit {
  k.both('hand', () => ball(r, 14), color, fin, { at: [0, -r * 0.75, 0], scale: [0.72, 1, 1] });
  k.both('hand', () => rbox(r * 1.05, r * 1.15, r * 1.55, r * 0.45, 3), color, fin, { at: [-r * 0.1, -r * 1.55, r * 0.1], rot: [0.28, 0, 0] });
  k.both('hand', () => pill(r * 0.33, r * 0.55, 8), color, fin, { at: [-r * 0.15, -r * 0.95, r * 1.02], rot: [0.75, 0, 0] });
  return k;
}

export interface FaceStyle {
  skin: string; lid?: string; brow: string; browSize: [number, number, number]; pupil?: string; eyeScale?: [number, number, number]; pupilR?: number;
  mouthW: number; mouthH: number; teeth?: 'top' | 'gap' | 'both' | 'none'; lip?: string;
}
/** Eyes with lids, brows and a mouth that opens by scaling its bone. */
export function face(k: Kit, b: Build, s: FaceStyle): Kit {
  const r = b.face.eyeR, es = s.eyeScale ?? [1, 1.12, 0.8];
  for (const [e, l, w] of [['eyeL', 'lidL', 'browL'], ['eyeR', 'lidR', 'browR']] as const) {
    k.put(e, ball(r, 18), P.white, FIN.gloss, { scale: es });
    k.put(e, ball(r * (s.pupilR ?? 0.46), 12), s.pupil ?? P.ink, FIN.gloss, { at: [0, 0, r * es[2] * 0.72], scale: [1, 1.1, 0.72] });
    k.put(e, ball(r * 0.14, 8), P.white, FIN.softGlow, { at: [r * 0.17, r * 0.22, r * es[2] * 1.02] });
    k.put(l, lidShell(r * 1.07), s.lid ?? s.skin, FIN.skin, { scale: es });
    k.put(w, rbox(...s.browSize, Math.min(...s.browSize) * 0.45, 2), s.brow, FIN.matte);
  }
  const W = s.mouthW, H = s.mouthH, D = 0.05, shape = (w: number, h: number): Array<[number, number]> => Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [(-Math.cos(a) * w) / 2, -Math.sin(a) * h] as [number, number]; });
  if (s.lip) k.put('mouth', slab(shape(W * 1.22, H * 1.16), D * 0.8, 0.012), s.lip, FIN.vinyl, { at: [0, H * 0.08, -0.012] });
  k.put('mouth', slab(shape(W, H), D, 0.008), '#3a0d22', FIN.matte);
  k.put('mouth', slab(shape(W * 0.56, H * 0.42), D, 0.008), P.glaze, FIN.gloss, { at: [0, -H * 0.5, 0.008] });
  if (s.teeth !== 'none') {
    if (s.teeth === 'gap') for (const x of [-1, 1]) k.put('mouth', rbox(W * 0.24, H * 0.3, 0.03, 0.01, 2), P.white, FIN.gloss, { at: [x * W * 0.2, -H * 0.13, D * 0.42] });
    else k.put('mouth', rbox(W * 0.74, H * 0.22, 0.03, 0.01, 2), P.white, FIN.gloss, { at: [0, -H * 0.11, D * 0.42] });
    if (s.teeth === 'both') k.put('mouth', rbox(W * 0.5, H * 0.16, 0.03, 0.01, 2), P.white, FIN.gloss, { at: [0, -H * 0.78, D * 0.4] });
  }
  return k;
}
/** Upper half-shell. At rest it sits tucked up and back; rotating the lid bone pulls it down. */
const lidShell = (r: number): BufferGeometry => { const g = lathe(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * (Math.PI / 2); return [Math.cos(a) * r, Math.sin(a) * r] as [number, number]; }), 18); return g; };

/** Rounded trunk in two halves that overlap at the waist, so bending shows a toy seam rather than a hole. */
export function trunk(k: Kit, b: Build, o: { chest: string; hips: string; fin?: Finish; chestW: number; chestD: number; waistW: number; hipW: number; hipD: number; belly?: number; hipsH?: number }): Kit {
  const f = o.fin ?? FIN.cloth, H = b.chest, low = -b.spine * 0.9;
  k.put('chest', lathe([[0, low], [o.waistW * 0.92, low], [o.waistW * (1 + (o.belly ?? 0)), low * 0.35], [o.chestW * 1.0, H * 0.45], [o.chestW * 0.9, H * 0.82], [o.chestW * 0.5, H * 1.02], [0, H * 1.05]], 24), o.chest, f, { scale: [1, 1, o.chestD / o.chestW] });
  k.put('spine', ball(o.waistW * 0.98, 20), o.chest, f, { at: [0, 0.01, 0], scale: [1, 0.72, o.hipD / o.hipW] });
  const h = o.hipsH ?? 0.16;
  k.put('hips', lathe([[0, -h], [o.hipW * 0.7, -h * 0.9], [o.hipW, -h * 0.25], [o.hipW * 0.95, h * 0.4], [o.waistW * 0.95, h * 0.75], [0, h * 0.8]], 24), o.hips, f, { scale: [1, 1, o.hipD / o.hipW] });
  return k;
}
/** Row of round buttons down the front. */
export const buttons = (k: Kit, color: string, n: number, y0: number, y1: number, z: (y: number) => number, r = 0.02, x = 0): Kit => { for (let i = 0; i < n; i++) { const y = y0 + ((y1 - y0) * i) / Math.max(1, n - 1); k.put('chest', drum(r, 0.014, 0.004, 10), color, FIN.brass, { at: [x, y, z(y)], rot: [Math.PI / 2, 0, 0] }); } return k; };
export { FIN, ball, cyl, drum, join, lathe, pill, rbox, ring, slab, tube, P };
