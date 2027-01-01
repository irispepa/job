import * as THREE from 'three';
import { P, shade } from '../../kit/palette';
import { drawn } from '../../kit/textures';
import { glazePortrait } from '../../kit/props';
import { BLADES, POSTERS, ROADSIGNS, SHOPS } from './lines';

/** One big sheet holds every sign in a chase, so a street full of jokes is one draw call. */
export type UV = [number, number, number, number];
const S = 2048, FONTS = ['800 {}px Futura, sans-serif', '700 {}px Georgia, serif', '800 {}px "Avenir Next Condensed", sans-serif', '700 {}px "American Typewriter", Georgia, serif', '700 {}px Copperplate, Georgia, serif', '700 {}px "Marker Felt", Futura, sans-serif'];
const PAIRS: Array<[string, string]> = [[P.glaze, P.cream], [P.teal, P.lemon], [P.ink, P.mustard], [P.cream, P.rose], [P.mustard, P.ink], [P.night, P.blush], [P.tomato, P.cream], [P.pine, P.mint], [P.plum, P.lemon], [P.paper, P.pine]];
const fit = (g: CanvasRenderingContext2D, text: string, font: string, size: number, w: number): void => { let s = size; do { g.font = font.replace('{}', String(s)); s -= 2; } while (g.measureText(text).width > w && s > 10); };

export class SignSheet {
  readonly material: THREE.MeshBasicMaterial; private readonly tex: THREE.Texture;
  constructor(readonly chase: 0 | 1) {
    const neon = chase === 1; this.tex = drawn(S, S, (g) => {
      g.fillStyle = P.ink; g.fillRect(0, 0, S, S); g.textAlign = 'center'; g.textBaseline = 'middle';
      SHOPS[chase].forEach(([name, strap], i) => { const x = (i % 4) * 512, y = Math.floor(i / 4) * 128, [bg, fg] = neon ? [[P.ink, P.plum, P.night][i % 3], [P.glaze, P.lemon, P.mint, P.sky, P.mustard][i % 5]] : PAIRS[i % PAIRS.length], f = FONTS[i % FONTS.length]; g.fillStyle = bg; g.fillRect(x, y, 512, 128); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(x + 9, y + 9, 494, 110); g.fillStyle = fg; if (neon) { g.shadowColor = fg; g.shadowBlur = 16; } const t = i % 3 ? name : name.toUpperCase(); fit(g, t, f, 66, 460); g.fillText(t, x + 256, y + 54); g.shadowBlur = 0; fit(g, strap, '600 {}px "Avenir Next", sans-serif', 28, 440); g.globalAlpha = 0.85; g.fillText(strap, x + 256, y + 100); g.globalAlpha = 1; });
      BLADES[chase].forEach((t, i) => this.block(g, t, (i % 8) * 256, 512 + Math.floor(i / 8) * 256, 256, 256, neon ? [[P.ink, P.night, P.plum][i % 3], [P.lemon, P.glaze, P.mint, P.sky][i % 4]] : PAIRS[(i * 3 + 1) % PAIRS.length], FONTS[(i * 5) % FONTS.length], neon));
      ROADSIGNS.forEach((t, i) => { const x = (i % 4) * 512, y = 1024 + Math.floor(i / 4) * 170; this.block(g, t, x, y, 512, 170, i === 3 ? [P.mustard, P.ink] : i === 6 ? [P.glaze, P.cream] : i === 9 || i === 4 ? [P.tomato, P.cream] : i === 7 || i === 10 ? [P.cream, P.rose] : ['#1f6b4f', P.cream], FONTS[0], false); });
      POSTERS.forEach((t, i) => { const d = document.createElement('canvas'); d.width = 512; d.height = 512; glazePortrait(t, [P.teal, P.sky, P.mustard, P.dusk][i])(d.getContext('2d')!, 512, 512); g.drawImage(d, i * 512, 1536); });
      // the arrow that points at the garage, drawn over a spare corner
      g.fillStyle = shade(P.mustard, 0.02); g.fillRect(512 * 3, 1024 + 340, 512, 0);
    });
    this.material = new THREE.MeshBasicMaterial({ map: this.tex, vertexColors: true }); this.material.name = 'signs';
  }
  private block(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number, [bg, fg]: [string, string], font: string, glow: boolean): void {
    g.fillStyle = bg; g.fillRect(x, y, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(x + 10, y + 10, w - 20, h - 20); g.fillStyle = fg; if (glow) { g.shadowColor = fg; g.shadowBlur = 14; } const lines = text.split('\n'); let size = (h * 0.74) / lines.length; for (const l of lines) { g.font = font.replace('{}', '100'); size = Math.min(size, ((w * 0.82) / g.measureText(l).width) * 100); } g.font = font.replace('{}', String(Math.floor(size))); lines.forEach((l, i) => g.fillText(l, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * size * 1.06 + size * 0.05)); g.shadowBlur = 0;
  }
  private uv(x: number, y: number, w: number, h: number): UV { const e = 2; return [(x + e) / S, 1 - (y + h - e) / S, (x + w - e) / S, 1 - (y + e) / S]; }
  shop(i: number): UV { i %= 16; return this.uv((i % 4) * 512, Math.floor(i / 4) * 128, 512, 128); }
  blade(i: number): UV { i %= 16; return this.uv((i % 8) * 256, 512 + Math.floor(i / 8) * 256, 256, 256); }
  road(i: number): UV { return this.uv((i % 4) * 512, 1024 + Math.floor(i / 4) * 170, 512, 170); }
  poster(i: number): UV { return this.uv((i % 4) * 512, 1536, 512, 512); }
  dispose(): void { this.tex.dispose(); this.material.dispose(); }
}
