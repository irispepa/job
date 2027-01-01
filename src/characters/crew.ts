import type { CrewId } from '../core/types';
import type { Build } from './rig';
import { FIN, Kit, P, ball, buttons, drum, face, lathe, limbs, pill, rbox, ring, slab, trunk, tube } from './parts';

export interface Outfit { id: string; name: string; price: number; quip: string; build: (k: Kit, b: Build) => void; /** Visible sleeve and glove in first person. */ sleeve: string; cuff: string; glove: string }
export interface CrewDef { id: CrewId; role: string; blurb: string; thinks: string; build: Build; head: (k: Kit, b: Build) => void; outfits: Outfit[]; girth: number }

const TAU = Math.PI * 2;

const muscle: CrewDef = {
  id: 'muscle', role: 'The Muscle', blurb: 'Retired dinner lady. Extremely polite. Extremely strong.', thinks: 'the good soup ladle', girth: 0.5,
  build: { thigh: 0.3, shin: 0.3, ankle: 0.09, hipW: 0.15, spine: 0.2, chest: 0.42, neck: 0.05, shoulderW: 0.43, shoulderDrop: 0.1, upper: 0.3, fore: 0.33, hand: 0.24, face: { eyeY: 0.2, eyeX: 0.088, eyeZ: 0.185, eyeR: 0.062, browY: 0.3, mouthY: 0.095, mouthZ: 0.232, hatY: 0.6, hatZ: -0.04, hatScale: 0.92 } },
  head(k, b) {
    const skin = P.skinA;
    k.put('head', ball(0.235, 24), skin, FIN.skin, { at: [0, 0.18, 0], scale: [1, 1.02, 0.95] });
    k.put('head', ball(0.2, 20), skin, FIN.skin, { at: [0, 0.06, 0.02], scale: [1.12, 0.72, 1] }); // jaw like a shovel
    k.put('head', ball(0.05, 14), '#ef9a78', FIN.skin, { at: [0, 0.155, 0.245], scale: [1, 0.9, 0.9] });
    for (const s of [1, -1]) { k.put('head', ball(0.055, 12), '#f58e86', FIN.skin, { at: [s * 0.155, 0.105, 0.172], scale: [1, 0.8, 0.5] }); k.put('head', ball(0.045, 12), skin, FIN.skin, { at: [s * 0.235, 0.16, 0], scale: [0.5, 1, 0.8] }); k.put('head', ball(0.022, 10), P.teal, FIN.gloss, { at: [s * 0.25, 0.105, 0.01] }); }
    // beehive, in a hairnet
    const hair = '#b9a8d6';
    k.put('head', lathe([[0, 0.18], [0.24, 0.2], [0.262, 0.28], [0.235, 0.36], [0.245, 0.42], [0.2, 0.5], [0.18, 0.56], [0.1, 0.63], [0, 0.645]], 24), hair, FIN.matte, { at: [0, 0, -0.035] });
    k.put('head', ball(0.24, 20), hair, FIN.matte, { at: [0, 0.18, -0.06], scale: [1.04, 1, 0.95] });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; k.put('head', tube([[Math.cos(a) * 0.262, 0.26, Math.sin(a) * 0.262], [Math.cos(a + 0.35) * 0.252, 0.4, Math.sin(a + 0.35) * 0.252], [Math.cos(a + 0.7) * 0.15, 0.6, Math.sin(a + 0.7) * 0.15]], 0.005, 8, 4), P.plum, FIN.matte, { at: [0, 0, -0.035] }); k.put('head', tube([[Math.cos(a) * 0.262, 0.26, Math.sin(a) * 0.262], [Math.cos(a - 0.35) * 0.252, 0.4, Math.sin(a - 0.35) * 0.252], [Math.cos(a - 0.7) * 0.15, 0.6, Math.sin(a - 0.7) * 0.15]], 0.005, 8, 4), P.plum, FIN.matte, { at: [0, 0, -0.035] }); }
    k.put('head', ring(0.245, 0.016, 28, 8), P.glaze, FIN.cloth, { at: [0, 0.272, -0.02], rot: [Math.PI / 2 - 0.1, 0, 0] });
    face(k, b, { skin, lid: '#7cc2b8', brow: P.plum, browSize: [0.1, 0.022, 0.026], mouthW: 0.15, mouthH: 0.085, teeth: 'top', lip: P.rose });
  },
  outfits: [
    { id: 'default', name: 'Dinner Lady', price: 0, quip: 'Seconds are not optional.', sleeve: '#7fb7e6', cuff: P.white, glove: P.lemon,
      build(k, b) {
        trunk(k, b, { chest: '#7fb7e6', hips: '#7fb7e6', chestW: 0.4, chestD: 0.3, waistW: 0.35, hipW: 0.37, hipD: 0.31, belly: 0.1, hipsH: 0.2 });
        k.put('hips', lathe([[0.3, -0.34], [0.42, -0.34], [0.4, -0.12], [0.34, 0.06]], 28), '#7fb7e6', FIN.cloth, { scale: [1, 1, 0.86] });
        for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; k.put('hips', rbox(0.035, 0.2, 0.012, 0.005, 1), P.white, FIN.cloth, { at: [Math.cos(a) * 0.408, -0.235, Math.sin(a) * 0.355], rot: [0, -a + Math.PI / 2, 0] }); }
        k.put('hips', ring(0.418, 0.022, 32, 8), P.white, FIN.cloth, { at: [0, -0.335, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 0.86, 1] });
        // apron
        k.put('chest', slab([[-0.17, -0.2], [0.17, -0.2], [0.15, 0.27], [-0.15, 0.27]], 0.04, 0.015), P.white, FIN.cloth, { at: [0, 0, 0.302], rot: [-0.06, 0, 0] });
        k.put('hips', slab([[-0.24, 0.1], [0.24, 0.1], [0.27, -0.28], [0.18, -0.31], [0.09, -0.285], [0, -0.315], [-0.09, -0.285], [-0.18, -0.31], [-0.27, -0.28]], 0.045, 0.015), P.white, FIN.cloth, { at: [0, 0, 0.325], rot: [-0.13, 0, 0] });
        k.put('hips', rbox(0.17, 0.11, 0.03, 0.02, 2), '#e9f2ff', FIN.cloth, { at: [0.09, -0.09, 0.368], rot: [-0.13, 0, 0] });
        k.put('chest', ring(0.085, 0.05, 20, 8), P.white, FIN.cloth, { at: [0, 0.43, 0.02], rot: [Math.PI / 2 - 0.25, 0, 0], scale: [1.35, 1.2, 0.5] });
        k.put('chest', drum(0.042, 0.02, 0.006), P.mustard, FIN.brass, { at: [0.12, 0.2, 0.335], rot: [Math.PI / 2, 0, 0] });
        limbs(k, b, { skin: P.skinA, sleeve: '#7fb7e6', sleeveLen: 1, cuff: P.white, glove: P.lemon, gloveFin: FIN.gloss, armR: 0.12, foreR: 0.135, handR: 0.118, trouser: '#c98f72', legLen: 0, sock: '#c98f72', thighR: 0.125, shinR: 0.095, shoe: P.white, sole: P.sky, shoeL: 0.25, shoeW: 0.145, shoeH: 0.1 });
      } },
    { id: 'opera', name: 'Opera Night', price: 400, quip: 'Sequins stop most things.', sleeve: P.skinA, cuff: P.mustard, glove: P.plum,
      build(k, b) {
        const gown = P.rose;
        trunk(k, b, { chest: gown, hips: gown, fin: [0.3, 0.25, 0], chestW: 0.385, chestD: 0.3, waistW: 0.33, hipW: 0.37, hipD: 0.32, hipsH: 0.2 });
        k.put('hips', lathe([[0.3, -0.58], [0.47, -0.58], [0.36, -0.36], [0.4, -0.1], [0.34, 0.06]], 28), gown, [0.3, 0.25, 0], { scale: [1, 1, 0.88] });
        for (let i = 0; i < 60; i++) { const a = i * 2.4, y = -0.52 + (i / 60) * 0.55, r = 0.43 - Math.abs(y + 0.15) * 0.12; k.put('hips', drum(0.014, 0.008, 0.002, 6), i % 3 ? P.blush : P.lemon, FIN.brass, { at: [Math.cos(a) * r, y, Math.sin(a) * r * 0.88], rot: [Math.PI / 2, 0, -a + Math.PI / 2] }); }
        // enormous fluffy stole
        for (let i = 0; i < 18; i++) { const a = (i / 17) * Math.PI * 1.7 - Math.PI * 0.35 - Math.PI / 2 + Math.PI * 0.0; k.put('chest', ball(0.1, 10), i % 2 ? P.cream : P.white, FIN.cloth, { at: [Math.sin(a + Math.PI / 2) * 0.4, 0.33 - Math.max(0, Math.cos(a + Math.PI / 2)) * 0.1, Math.cos(a + Math.PI / 2) * 0.24] }); }
        for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2; k.put('chest', ball(0.026, 10), P.white, FIN.gloss, { at: [a * 0.15, 0.36 - (1 - a * a) * 0.1, 0.27 + (1 - a * a) * 0.05] }); }
        limbs(k, b, { skin: P.skinA, sleeve: P.skinA, sleeveLen: 0, glove: P.plum, gloveFin: FIN.vinyl, armR: 0.12, foreR: 0.13, handR: 0.116, trouser: P.skinA, legLen: 0, thighR: 0.12, shinR: 0.095, shoe: P.mustard, shoeFin: FIN.brass, shoeL: 0.25, shoeW: 0.135, shoeH: 0.1 });
        k.both('fore', () => lathe([[0.115, -0.33], [0.142, -0.15], [0.15, -0.02], [0.128, -0.02]], 14), P.plum, FIN.vinyl);
      } },
  ],
};

const safecracker: CrewDef = {
  id: 'safecracker', role: 'The Safecracker', blurb: 'The loudest person alive. Believes this is whispering.', thinks: 'A BIGGER SAFE', girth: 0.42,
  build: { thigh: 0.15, shin: 0.16, ankle: 0.08, hipW: 0.12, spine: 0.13, chest: 0.3, neck: 0.03, shoulderW: 0.3, shoulderDrop: 0.06, upper: 0.2, fore: 0.21, hand: 0.19, face: { eyeY: 0.34, eyeX: 0.088, eyeZ: 0.205, eyeR: 0.07, browY: 0.455, mouthY: 0.215, mouthZ: 0.262, hatY: 0.52, hatZ: -0.02, hatScale: 1.02 } },
  head(k, b) {
    const skin = P.skinC, hair = P.tomato;
    k.put('head', lathe([[0, -0.01], [0.17, 0.0], [0.262, 0.08], [0.275, 0.18], [0.25, 0.32], [0.215, 0.44], [0.13, 0.52], [0, 0.54]], 26), skin, FIN.skin, { scale: [1, 1, 0.95] });
    k.put('head', ball(0.062, 14), '#c9704a', FIN.skin, { at: [0, 0.27, 0.275], scale: [1.1, 0.95, 1] });
    for (const s of [1, -1]) {
      k.put('head', ball(0.085, 14), skin, FIN.skin, { at: [s * 0.275, 0.26, -0.01], scale: [0.42, 1.1, 0.9] });
      // hair like two startled hedges
      for (let i = 0; i < 7; i++) { const a = -0.5 + i * 0.36; k.put('head', lathe([[0, 0], [0.06, 0.01], [0.045, 0.1], [0, 0.2]], 8), hair, FIN.matte, { at: [s * 0.215, 0.33 + Math.sin(a) * 0.07, -0.06 - Math.cos(a) * 0.05], rot: [-0.9 + a * 0.8, 0, s * (-1.25 + Math.sin(a) * 0.5)], scale: 1 + (i % 3) * 0.16 }); }
      // moustache blown outwards by the noise
      for (let i = 0; i < 3; i++) k.put('head', lathe([[0, 0], [0.034, 0.015], [0.03, 0.08], [0, 0.16]], 8), hair, FIN.matte, { at: [s * (0.03 + i * 0.03), 0.232 - i * 0.004, 0.272 - i * 0.018], rot: [0.2, 0, s * (-1.35 + i * 0.22)], scale: [1, 1 - i * 0.1, 0.8] });
    }
    face(k, b, { skin, brow: hair, browSize: [0.12, 0.045, 0.045], mouthW: 0.26, mouthH: 0.165, teeth: 'both', pupilR: 0.36 });
  },
  outfits: [
    { id: 'default', name: 'Vault Dressy', price: 0, quip: 'SMART CASUAL!', sleeve: P.cream, cuff: P.tomato, glove: P.skinC,
      build(k, b) {
        trunk(k, b, { chest: P.cream, hips: P.plum, chestW: 0.3, chestD: 0.28, waistW: 0.29, hipW: 0.29, hipD: 0.27, belly: 0.16, hipsH: 0.13 });
        k.put('chest', lathe([[0.3, -0.125], [0.346, -0.06], [0.326, 0.1], [0.29, 0.2], [0.24, 0.27]], 26), P.mustard, FIN.cloth, { scale: [1, 1, 0.95] });
        k.put('chest', slab([[-0.05, 0.27], [0.05, 0.27], [0, -0.03]], 0.05, 0.008), P.cream, FIN.cloth, { at: [0, 0, 0.292], rot: [-0.18, 0, 0] });
        buttons(k, P.plum, 3, -0.1, 0.02, (y) => 0.335 - Math.abs(y + 0.04) * 0.08, 0.02);
        for (const s of [1, -1]) k.put('chest', lathe([[0.012, 0], [0.055, 0.05], [0.05, 0.1], [0, 0.11]], 10), P.tomato, FIN.cloth, { at: [0, 0.255, 0.27], rot: [0, 0, s * 1.57], scale: [1, 1, 0.5] });
        k.put('chest', ball(0.026, 10), P.tomato, FIN.cloth, { at: [0, 0.255, 0.285] });
        // stethoscope
        k.put('chest', tube([[-0.17, 0.27, 0.13], [-0.16, 0.12, 0.3], [0, 0.0, 0.365], [0.15, 0.1, 0.305], [0.17, 0.27, 0.13], [0.09, 0.31, -0.08], [-0.09, 0.31, -0.08]], 0.014, 40, 8, true), P.ink, FIN.rubber);
        k.put('chest', drum(0.05, 0.03, 0.01), P.steel, FIN.steel, { at: [0, -0.03, 0.375], rot: [Math.PI / 2, 0, 0] });
        limbs(k, b, { skin: P.skinC, sleeve: P.cream, sleeveLen: 2, cuff: P.tomato, armR: 0.085, foreR: 0.088, handR: 0.1, trouser: P.plum, legLen: 2, thighR: 0.115, shinR: 0.092, shoe: P.crust, shoeFin: FIN.gloss, shoeL: 0.24, shoeW: 0.14, shoeH: 0.1 });
      } },
    { id: 'hivis', name: 'Stealth Mode', price: 350, quip: 'CAN YOU SEE ME? NO!', sleeve: '#ff8a1f', cuff: P.white, glove: P.ink,
      build(k, b) {
        const hi = '#ff8a1f', strip = '#e8f4ff';
        trunk(k, b, { chest: hi, hips: P.night, chestW: 0.325, chestD: 0.3, waistW: 0.315, hipW: 0.29, hipD: 0.27, belly: 0.14, hipsH: 0.13 });
        for (const y of [-0.06, 0.08]) k.put('chest', lathe([[0.333, y - 0.026], [0.354, y - 0.022], [0.354, y + 0.022], [0.333, y + 0.026]], 28), strip, [0.25, 0.3, 0.35], { scale: [1, 1, 0.93] });
        for (const s of [1, -1]) k.put('chest', rbox(0.045, 0.32, 0.02, 0.008, 1), strip, [0.25, 0.3, 0.35], { at: [s * 0.15, 0.12, 0.286], rot: [-0.24, 0, 0] });
        k.put('chest', rbox(0.016, 0.38, 0.02, 0.006, 1), P.ink, FIN.steel, { at: [0, 0.06, 0.322], rot: [-0.16, 0, 0] });
        k.put('chest', ring(0.11, 0.055, 20, 8), hi, FIN.cloth, { at: [0, 0.3, 0], rot: [Math.PI / 2, 0, 0], scale: [1.1, 1, 0.8] });
        // a megaphone, for emergencies
        k.put('hips', lathe([[0.02, 0], [0.025, 0.05], [0.085, 0.15], [0.092, 0.15], [0.04, 0.04]], 16), P.white, FIN.vinyl, { at: [-0.3, -0.02, 0.04], rot: [Math.PI, 0, 0.3] });
        limbs(k, b, { skin: P.skinC, sleeve: hi, sleeveLen: 2, cuff: strip, glove: P.ink, gloveFin: FIN.matte, armR: 0.092, foreR: 0.094, handR: 0.1, trouser: P.night, legLen: 2, thighR: 0.115, shinR: 0.095, shoe: P.mustard, sole: P.ink, shoeL: 0.25, shoeW: 0.15, shoeH: 0.115 });
        k.both('shin', () => drum(0.103, 0.035, 0.008), strip, [0.25, 0.3, 0.35], { at: [0, -0.08, 0] });
      } },
  ],
};

const lookout: CrewDef = {
  id: 'lookout', role: 'The Lookout', blurb: 'Has never once looked out.', thinks: 'better Wi-Fi', girth: 0.34,
  build: { thigh: 0.45, shin: 0.45, ankle: 0.1, hipW: 0.095, spine: 0.24, chest: 0.36, neck: 0.13, shoulderW: 0.23, shoulderDrop: 0.08, upper: 0.36, fore: 0.36, hand: 0.18, face: { eyeY: 0.17, eyeX: 0.078, eyeZ: 0.142, eyeR: 0.06, browY: 0.255, mouthY: 0.05, mouthZ: 0.178, hatY: 0.355, hatZ: -0.02, hatScale: 0.92 } },
  head(k, b) {
    const skin = P.skinE, hair = '#2f6f73';
    k.put('head', lathe([[0, -0.07], [0.07, -0.065], [0.125, -0.01], [0.168, 0.1], [0.182, 0.2], [0.16, 0.3], [0.09, 0.355], [0, 0.365]], 24), skin, FIN.skin, { scale: [1, 1, 0.98] });
    k.put('head', pill(0.026, 0.075, 10), '#4c2a1a', FIN.skin, { at: [0, 0.105, 0.172], rot: [-0.2, 0, 0] });
    // flop of hair, mostly over one eye
    k.put('head', ball(0.19, 20), hair, FIN.matte, { at: [0, 0.23, -0.03], scale: [1.04, 0.9, 1] });
    k.put('head', ball(0.187, 18), hair, FIN.matte, { at: [0, 0.16, -0.068], scale: [0.985, 1.06, 0.82] }); // the back, which the Lookout has never checked
    for (let i = 0; i < 7; i++) { const a = -1.0 + i * 0.3; k.put('head', lathe([[0, 0], [0.036, 0.03], [0.046, 0.1], [0.022, 0.2], [0, 0.235]], 10), hair, FIN.matte, { at: [Math.sin(a) * 0.13, 0.37, Math.cos(a) * 0.1], rot: [Math.PI - 0.62 * Math.cos(a), 0, Math.sin(a) * 0.85 + 0.16], scale: [1.1, 0.66 + (i > 3 ? 0.3 : 0), 0.7] }); }
    // headphones bigger than the plan
    k.put('head', ring(0.212, 0.022, 24, 8, Math.PI), P.cream, FIN.vinyl, { at: [0, 0.19, -0.02] });
    for (const s of [1, -1]) { k.put('head', drum(0.092, 0.075, 0.02), P.glaze, FIN.vinyl, { at: [s * 0.2, 0.15, -0.02], rot: [0, 0, Math.PI / 2] }); k.put('head', drum(0.06, 0.09, 0.015), P.cream, FIN.vinyl, { at: [s * 0.208, 0.15, -0.02], rot: [0, 0, Math.PI / 2] }); }
    face(k, b, { skin, brow: hair, browSize: [0.085, 0.02, 0.024], mouthW: 0.1, mouthH: 0.05, teeth: 'top', eyeScale: [1, 1, 0.8], pupilR: 0.5 });
  },
  outfits: [
    { id: 'default', name: 'Big Hoodie', price: 0, quip: 'It has a hood for hiding in.', sleeve: P.teal, cuff: P.pine, glove: P.skinE,
      build(k, b) {
        trunk(k, b, { chest: P.teal, hips: '#35406e', chestW: 0.245, chestD: 0.2, waistW: 0.23, hipW: 0.2, hipD: 0.17, belly: 0.14, hipsH: 0.13 });
        k.put('chest', lathe([[0.2, -0.27], [0.25, -0.26], [0.255, -0.2], [0.215, -0.19]], 24), P.pine, FIN.cloth, { scale: [1, 1, 0.84] });
        k.put('chest', ring(0.13, 0.075, 22, 10), P.teal, FIN.cloth, { at: [0, 0.345, -0.045], rot: [Math.PI / 2 - 0.35, 0, 0], scale: [1.12, 1.05, 0.9] });
        k.put('chest', slab([[-0.14, -0.15], [0.14, -0.15], [0.09, 0.0], [-0.09, 0.0]], 0.06, 0.02), P.pine, FIN.cloth, { at: [0, 0, 0.208] });
        for (const s of [1, -1]) k.put('chest', pill(0.008, 0.13, 6), P.cream, FIN.cloth, { at: [s * 0.055, 0.2, 0.208], rot: [-0.16, 0, 0] });
        // a doodle of a wretch
        k.put('chest', ball(0.05, 12), P.lemon, FIN.vinyl, { at: [0, 0.1, 0.2], scale: [1.1, 0.9, 0.35] }); for (const s of [1, -1]) k.put('chest', ball(0.01, 8), P.ink, FIN.vinyl, { at: [s * 0.018, 0.108, 0.219] });
        limbs(k, b, { skin: P.skinE, sleeve: P.teal, sleeveLen: 2, cuff: P.pine, armR: 0.078, foreR: 0.086, handR: 0.078, trouser: '#35406e', legLen: 2, thighR: 0.088, shinR: 0.078, shoe: P.cream, sole: P.glaze, shoeL: 0.31, shoeW: 0.14, shoeH: 0.11 });
      } },
    { id: 'lifeguard', name: 'Lifeguard', price: 350, quip: 'Nobody has drowned. Nobody checked.', sleeve: P.skinE, cuff: P.skinE, glove: P.skinE,
      build(k, b) {
        trunk(k, b, { chest: P.tomato, hips: P.tomato, chestW: 0.215, chestD: 0.17, waistW: 0.185, hipW: 0.195, hipD: 0.165, hipsH: 0.14 });
        k.put('chest', rbox(0.1, 0.035, 0.02, 0.005, 1), P.white, FIN.cloth, { at: [0, 0.14, 0.178] }); k.put('chest', rbox(0.035, 0.1, 0.02, 0.005, 1), P.white, FIN.cloth, { at: [0, 0.14, 0.179] });
        // rubber ring, worn at all times
        k.put('spine', ring(0.3, 0.095, 32, 14), P.white, FIN.gloss, { rot: [Math.PI / 2 + 0.12, 0, 0.1] });
        for (let i = 0; i < 4; i++) k.put('spine', ring(0.3, 0.099, 8, 14, 0.5), P.tomato, FIN.gloss, { rot: [Math.PI / 2 + 0.12, 0, 0.1 + i * (Math.PI / 2)] });
        k.put('chest', tube([[-0.09, 0.33, 0.06], [-0.06, 0.16, 0.18], [0, 0.07, 0.195], [0.06, 0.16, 0.18], [0.09, 0.33, 0.06]], 0.007, 20, 5), P.mustard, FIN.cloth); k.put('chest', rbox(0.045, 0.035, 0.03, 0.01), P.mustard, FIN.brass, { at: [0, 0.05, 0.2] });
        limbs(k, b, { skin: P.skinE, sleeve: P.skinE, sleeveLen: 0, armR: 0.062, foreR: 0.066, handR: 0.078, trouser: P.tomato, legLen: 1, sock: P.skinE, thighR: 0.1, shinR: 0.062, shoe: P.lemon, sole: P.teal, shoeL: 0.3, shoeW: 0.135, shoeH: 0.07 });
      } },
  ],
};

const insideman: CrewDef = {
  id: 'insideman', role: 'The Inside Man', blurb: 'So undercover that nobody has told the Inside Man.', thinks: 'a promotion', girth: 0.44,
  build: { thigh: 0.34, shin: 0.34, ankle: 0.08, hipW: 0.13, spine: 0.25, chest: 0.4, neck: 0.07, shoulderW: 0.245, shoulderDrop: 0.1, upper: 0.29, fore: 0.29, hand: 0.17, face: { eyeY: 0.235, eyeX: 0.064, eyeZ: 0.135, eyeR: 0.05, browY: 0.32, mouthY: 0.07, mouthZ: 0.158, hatY: 0.42, hatZ: -0.01, hatScale: 0.84 } },
  head(k, b) {
    const skin = P.skinD, hair = P.ink;
    k.put('head', lathe([[0, -0.08], [0.06, -0.075], [0.1, -0.02], [0.145, 0.08], [0.158, 0.2], [0.15, 0.33], [0.1, 0.415], [0, 0.435]], 24), skin, FIN.skin);
    k.put('head', ball(0.05, 12), skin, FIN.skin, { at: [0, -0.05, 0.075], scale: [1, 0.8, 1] }); // a chin with ambitions
    k.put('head', lathe([[0, 0], [0.03, 0.008], [0.034, 0.06], [0.014, 0.14], [0, 0.15]], 12), '#f5a98c', FIN.skin, { at: [0, 0.13, 0.14], rot: [0.32, 0, 0], scale: [1, 1, 1.2] });
    k.put('head', ball(0.178, 24), hair, FIN.gloss, { at: [0, 0.285, -0.042], scale: [0.98, 1, 1] });
    k.put('head', lathe([[0, 0], [0.028, 0.02], [0.02, 0.12], [0, 0.17]], 10), hair, FIN.gloss, { at: [0.015, 0.395, 0.13], rot: [1.9, 0.4, 0.5] });
    for (const s of [1, -1]) {
      k.put('head', ball(0.038, 10), skin, FIN.skin, { at: [s * 0.158, 0.19, -0.01], scale: [0.5, 1, 0.8] });
      k.put('head', tube([[s * 0.008, 0.112, 0.178], [s * 0.05, 0.1, 0.176], [s * 0.1, 0.118, 0.155], [s * 0.13, 0.165, 0.145], [s * 0.112, 0.188, 0.15]], 0.011, 18, 7), hair, FIN.gloss); // moustache: real. Name: uncertain.
    }
    face(k, b, { skin, brow: hair, browSize: [0.082, 0.014, 0.018], mouthW: 0.095, mouthH: 0.055, teeth: 'top', pupilR: 0.42 });
  },
  outfits: [
    { id: 'default', name: 'Chef Whites', price: 0, quip: 'The disguise is the job now.', sleeve: P.white, cuff: P.glaze, glove: P.skinD,
      build(k, b) {
        trunk(k, b, { chest: P.white, hips: '#4b4f6b', chestW: 0.235, chestD: 0.22, waistW: 0.31, hipW: 0.345, hipD: 0.3, belly: 0.08, hipsH: 0.19 });
        k.put('hips', lathe([[0.3, -0.33], [0.37, -0.33], [0.365, -0.08], [0.325, 0.1]], 26), P.cream, FIN.cloth, { scale: [1, 1, 0.88] });
        k.put('hips', ring(0.335, 0.02, 30, 8), P.glaze, FIN.cloth, { at: [0, 0.07, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 0.89, 1] });
        k.put('chest', ring(0.1, 0.045, 20, 8), P.glaze, FIN.cloth, { at: [0, 0.385, 0.01], rot: [Math.PI / 2 - 0.1, 0, 0] });
        k.put('chest', lathe([[0, 0], [0.04, 0.02], [0.05, 0.1], [0, 0.13]], 10), P.glaze, FIN.cloth, { at: [0.02, 0.37, 0.13], rot: [2.7, 0, 0.25], scale: [1, 1, 0.5] });
        for (const s of [1, -1]) buttons(k, P.plum, 4, -0.16, 0.24, (y) => 0.284 - Math.max(0, y) * 0.2 - Math.max(0, -y - 0.1) * 0.1, 0.018, s * 0.065);
        k.put('hips', rbox(0.09, 0.2, 0.02, 0.01), P.sky, FIN.cloth, { at: [0.23, -0.1, 0.24], rot: [-0.1, 0.7, 0] });
        limbs(k, b, { skin: P.skinD, sleeve: P.white, sleeveLen: 2, cuff: P.glaze, armR: 0.084, foreR: 0.086, handR: 0.078, trouser: '#4b4f6b', legLen: 2, thighR: 0.125, shinR: 0.088, shoe: P.ink, shoeFin: FIN.gloss, sole: P.rust, shoeL: 0.24, shoeW: 0.125, shoeH: 0.09 });
      } },
    { id: 'manager', name: 'Middle Manager', price: 400, quip: 'Circling back. Touching base.', sleeve: P.glaze, cuff: P.white, glove: P.skinD,
      build(k, b) {
        const suit = P.glaze;
        trunk(k, b, { chest: suit, hips: P.rose, chestW: 0.25, chestD: 0.22, waistW: 0.31, hipW: 0.335, hipD: 0.29, belly: 0.06, hipsH: 0.18 });
        k.put('chest', slab([[-0.085, 0.37], [0.085, 0.37], [0, -0.03]], 0.05, 0.008), P.white, FIN.cloth, { at: [0, 0, 0.232], rot: [-0.24, 0, 0] });
        k.put('chest', slab([[-0.022, 0.33], [0.022, 0.33], [0.045, 0.02], [0, -0.05], [-0.045, 0.02]], 0.03, 0.008), P.mustard, FIN.gloss, { at: [0, 0, 0.265], rot: [-0.24, 0, 0] });
        for (const s of [1, -1]) { k.put('chest', slab([[0, 0], [0.1, 0.22], [0.14, 0.4], [0.075, 0.42]], 0.03, 0.01), P.rose, FIN.cloth, { at: [s > 0 ? 0 : 0, -0.03, 0.255], rot: [-0.24, 0, 0], scale: [s, 1, 1] }); k.put('chest', ball(0.095, 12), suit, FIN.cloth, { at: [s * 0.25, 0.32, 0], scale: [1.15, 0.6, 1.1] }); }
        k.put('hips', lathe([[0.32, -0.16], [0.36, -0.155], [0.345, 0.08], [0.315, 0.1]], 26), suit, FIN.cloth, { scale: [1, 1, 0.88] });
        k.put('chest', rbox(0.11, 0.06, 0.016, 0.008), P.white, FIN.vinyl, { at: [0.14, 0.15, 0.235], rot: [-0.1, 0.45, 0] }); k.put('chest', rbox(0.085, 0.014, 0.018, 0.004), P.ink, FIN.vinyl, { at: [0.142, 0.155, 0.238], rot: [-0.1, 0.45, 0] });
        buttons(k, P.mustard, 2, -0.16, -0.08, () => 0.292, 0.022);
        limbs(k, b, { skin: P.skinD, sleeve: suit, sleeveLen: 2, cuff: P.white, armR: 0.088, foreR: 0.086, handR: 0.078, trouser: P.rose, legLen: 2, thighR: 0.125, shinR: 0.09, shoe: P.cocoa, shoeFin: FIN.gloss, shoeL: 0.28, shoeW: 0.12, shoeH: 0.085 });
      } },
  ],
};

const driver: CrewDef = {
  id: 'driver', role: 'The Driver', blurb: 'Failed the driving test eleven times. Disputes nine.', thinks: 'a driving licence', girth: 0.38,
  build: { thigh: 0.25, shin: 0.25, ankle: 0.1, hipW: 0.1, spine: 0.17, chest: 0.36, neck: 0.06, shoulderW: 0.35, shoulderDrop: 0.06, upper: 0.27, fore: 0.27, hand: 0.24, face: { eyeY: 0.175, eyeX: 0.082, eyeZ: 0.168, eyeR: 0.064, browY: 0.268, mouthY: 0.06, mouthZ: 0.205, hatY: 0.385, hatZ: -0.03, hatScale: 0.98, hatTilt: -0.08 } },
  head(k, b) {
    const skin = P.skinB, cap = P.crust;
    k.put('head', ball(0.2, 24), skin, FIN.skin, { at: [0, 0.16, 0], scale: [1, 1.05, 0.98] });
    k.put('head', ball(0.15, 20), skin, FIN.skin, { at: [0, 0.035, 0.045], scale: [1.05, 0.65, 1.05] });
    k.put('head', ball(0.042, 12), '#a86a48', FIN.skin, { at: [0, 0.13, 0.212], scale: [1.25, 0.9, 0.95] });
    for (const s of [1, -1]) k.put('head', ball(0.085, 14), skin, FIN.skin, { at: [s * 0.222, 0.15, -0.02], rot: [0, s * 0.5, 0], scale: [0.42, 1.15, 0.9] });
    // leather cap with flaps and goggles
    k.put('head', lathe([[0.212, 0.0], [0.222, 0.05], [0.2, 0.14], [0.13, 0.205], [0, 0.222]], 24), cap, FIN.vinyl, { at: [0, 0.19, -0.022], rot: [-0.22, 0, 0] });
    k.put('head', ball(0.205, 20), cap, FIN.vinyl, { at: [0, 0.15, -0.04], scale: [1, 1.02, 0.92] });
    k.put('head', ring(0.215, 0.018, 28, 8), P.cocoa, FIN.vinyl, { at: [0, 0.245, -0.012], rot: [Math.PI / 2 - 0.25, 0, 0] });
    for (const s of [1, -1]) { k.put('head', ring(0.062, 0.02, 20, 8), P.mustard, FIN.brass, { at: [s * 0.075, 0.335, 0.168], rot: [-0.5, s * 0.25, 0] }); k.put('head', ball(0.058, 14), P.sky, [0.05, 0.1, 0.12], { at: [s * 0.075, 0.335, 0.165], rot: [-0.5, s * 0.25, 0], scale: [1, 1, 0.45] }); k.put('head', lathe([[0, 0], [0.05, 0.02], [0.055, 0.1], [0, 0.15]], 10), cap, FIN.vinyl, { at: [s * 0.2, 0.13, -0.07], rot: [Math.PI, 0, s * 0.22], scale: [0.5, 1.1, 1] }); }
    face(k, b, { skin, brow: P.ink, browSize: [0.1, 0.03, 0.03], mouthW: 0.19, mouthH: 0.1, teeth: 'gap', pupilR: 0.38 });
  },
  outfits: [
    { id: 'default', name: 'Racing Leathers', price: 0, quip: 'Raced nobody. Won.', sleeve: '#2f59c4', cuff: P.cream, glove: P.crust,
      build(k, b) {
        const jacket = '#2f59c4';
        trunk(k, b, { chest: jacket, hips: '#3b3350', fin: FIN.vinyl, chestW: 0.325, chestD: 0.235, waistW: 0.215, hipW: 0.215, hipD: 0.19, hipsH: 0.13 });
        for (const s of [1, -1]) k.put('chest', rbox(0.055, 0.42, 0.02, 0.008), P.cream, FIN.vinyl, { at: [s * 0.1, 0.1, 0.222], rot: [0.05, s * 0.2, 0] });
        k.put('chest', rbox(0.018, 0.44, 0.02, 0.006), P.mustard, FIN.brass, { at: [0, 0.08, 0.236] });
        k.put('chest', ring(0.13, 0.062, 22, 10), P.tomato, FIN.cloth, { at: [0, 0.37, 0.015], rot: [Math.PI / 2 - 0.12, 0, 0], scale: [1.15, 1.05, 0.95] });
        k.put('chest', lathe([[0, 0], [0.05, 0.03], [0.062, 0.3], [0.075, 0.42], [0, 0.43]], 10), P.tomato, FIN.cloth, { at: [-0.1, 0.36, -0.12], rot: [-2.35, 0.3, 0.2], scale: [1.1, 1, 0.4] });
        k.put('chest', rbox(0.19, 0.19, 0.015, 0.006), P.white, FIN.vinyl, { at: [0, 0.14, -0.243] }); k.put('chest', slab([[-0.05, 0.065], [-0.015, 0.065], [-0.015, -0.03], [0.055, -0.03], [0.055, -0.065], [-0.05, -0.065]], 0.012, 0.002), P.tomato, FIN.vinyl, { at: [0, 0.14, -0.252], rot: [0, Math.PI, 0] });
        limbs(k, b, { skin: P.skinB, sleeve: jacket, sleeveFin: FIN.vinyl, sleeveLen: 2, cuff: P.cream, glove: P.crust, gloveFin: FIN.vinyl, armR: 0.096, foreR: 0.094, handR: 0.122, trouser: '#3b3350', legLen: 2, thighR: 0.1, shinR: 0.082, shoe: P.cocoa, sole: P.tomato, shoeL: 0.27, shoeW: 0.14, shoeH: 0.12 });
        k.both('fore', () => lathe([[0.1, -0.27], [0.135, -0.2], [0.14, -0.15], [0.1, -0.16]], 14), P.crust, FIN.vinyl);
      } },
    { id: 'examiner', name: 'Driving Examiner', price: 400, quip: 'Passed. By me. Just now.', sleeve: '#b58a4a', cuff: P.cream, glove: P.skinB,
      build(k, b) {
        const tweed = '#b58a4a';
        trunk(k, b, { chest: tweed, hips: P.cocoa, chestW: 0.325, chestD: 0.235, waistW: 0.235, hipW: 0.22, hipD: 0.195, hipsH: 0.13 });
        k.put('chest', slab([[-0.09, 0.34], [0.09, 0.34], [0, -0.02]], 0.05, 0.008), P.cream, FIN.cloth, { at: [0, 0, 0.214], rot: [-0.05, 0, 0] });
        k.put('chest', slab([[-0.02, 0.3], [0.02, 0.3], [0.038, 0.02], [0, -0.04], [-0.038, 0.02]], 0.03, 0.006), P.pine, FIN.cloth, { at: [0, 0, 0.245], rot: [-0.05, 0, 0] });
        for (const s of [1, -1]) { k.put('chest', slab([[0, 0], [0.1, 0.2], [0.14, 0.36], [0.08, 0.37]], 0.03, 0.01), '#8f6a33', FIN.cloth, { at: [0, -0.02, 0.236], rot: [-0.05, 0, 0], scale: [s, 1, 1] }); k.put('hips', rbox(0.13, 0.09, 0.03, 0.02), '#8f6a33', FIN.cloth, { at: [s * 0.15, -0.02, 0.172], rot: [0, s * 0.5, 0] }); }
        k.put('hips', lathe([[0.2, -0.19], [0.255, -0.18], [0.235, 0.08], [0.21, 0.1]], 24), tweed, FIN.cloth, { scale: [1, 1, 0.88] });
        for (let i = 0; i < 3; i++) k.put('chest', pill(0.009, 0.08, 6), [P.tomato, P.sky, P.mustard][i], FIN.vinyl, { at: [0.17 + i * 0.026, 0.16, 0.205] });
        k.put('chest', ball(0.035, 10), P.tomato, FIN.cloth, { at: [-0.18, 0.22, 0.2] });
        limbs(k, b, { skin: P.skinB, sleeve: tweed, sleeveLen: 2, cuff: P.cream, armR: 0.096, foreR: 0.09, handR: 0.118, trouser: P.cocoa, legLen: 2, thighR: 0.1, shinR: 0.085, shoe: P.rust, shoeFin: FIN.gloss, shoeL: 0.27, shoeW: 0.135, shoeH: 0.1 });
        k.both('fore', () => ball(0.052, 10), '#6e4a22', FIN.vinyl, { at: [0, -0.02, -0.055], scale: [1, 1.2, 0.5] });
      } },
  ],
};

export const CREW: Record<CrewId, CrewDef> = { muscle, safecracker, lookout, insideman, driver };
export const outfitKey = (crew: CrewId, outfit: string): string => `${crew}.${outfit}`;
