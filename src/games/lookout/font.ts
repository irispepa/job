import { C, type Ink, type Pix } from './pix';

/** Our own letters. One digit per row, top to bottom, its bits are the pixels. Rows 8 and 9 hang below the line. */
const WIDE: Record<string, string> = {
  A: 'EHHVHHH', B: 'UHHUHHU', C: 'EHGGGHE', D: 'UHHHHHU', E: 'VGGUGGV', F: 'VGGUGGG', G: 'EHGNHHF', H: 'HHHVHHH', J: '1111HHE', K: 'HIKOKIH', L: 'GGGGGGV', M: 'HRLLHHH', N: 'HPPLJJH', O: 'EHHHHHE', P: 'UHHUGGG', Q: 'EHHHLID', R: 'UHHUKIH', S: 'FGGE11U', T: 'V444444', U: 'HHHHHHE', V: 'HHHHHA4', W: 'HHHLLRH', X: 'HHA4AHH', Y: 'HHA4444', Z: 'V1248GV',
  0: 'EHJLPHE', 2: 'EH168GV', 3: 'V1261HE', 4: '26AIV22', 5: 'VGU11HE', 6: '68GUHHE', 7: 'V124888', 8: 'EHHEHHE', 9: 'EHHF12C',
  a: '00E1FHF', b: 'GGUHHHU', c: '00FGGGF', d: '11FHHHF', e: '00EHVGE', g: '00FHHHF1E', h: 'GGUHHHH', m: '00QLLLL', n: '00UHHHH', o: '00EHHHE', p: '00UHHHUGG', q: '00FHHHF11', s: '00FGE1U', u: '00HHHHF', v: '00HHHA4', w: '00HHLLA', x: '00HA4AH', y: '00HHHHF1E', z: '00V248V', '?': 'EH12404', '+': '0044V44', '%': 'OP248J3', $: '4FKE5U4', '&': 'CIKCLID', '*': '04LEL4',
};
const THIN: Record<string, [number, string]> = { I: [3, '7222227'], 1: [3, '2622227'], f: [4, '68E8888'], i: [1, '1011111'], j: [2, '101111112'], k: [4, '889ACA9'], l: [2, '2222221'], r: [4, '00BC888'], t: [4, '44E4443'], '.': [1, '0000001'], ',': [2, '00000112'], '!': [1, '1111101'], "'": [1, '11'], '"': [3, '55'], '-': [3, '0007'], ':': [1, '001001'], '/': [4, '1122448'], '(': [2, '1222221'], ')': [2, '2111112'], ' ': [3, ''], '>': [3, '042124'], '#': [5, 'AAVAVAA'] };
const glyph = (c: string): [number, string] => THIN[c] ?? (WIDE[c] ? [5, WIDE[c]] : THIN[' ']);
export const LINE = 11;
export const width = (s: string): number => { let w = 0; for (const c of s) w += glyph(c)[0] + 1; return Math.max(0, w - 1); };
/** Break into lines that fit. */
export function wrap(s: string, max: number): string[] { const out: string[] = []; for (const para of s.split('\n')) { let line = ''; for (const word of para.split(' ')) { const t = line ? `${line} ${word}` : word; if (width(t) > max && line) { out.push(line); line = word; } else line = t; } out.push(line); } return out; }

const cache = new Map<string, HTMLCanvasElement>();
/** Each string is drawn once and kept. `edge` puts a line round it; `big` doubles it. */
function picture(s: string, color: Ink, edge: Ink | null, big: number): HTMLCanvasElement {
  const key = `${s}|${color}|${edge}|${big}`; let c = cache.get(key); if (c) return c; if (cache.size > 400) cache.clear();
  c = document.createElement('canvas'); c.width = (width(s) + 2) * big; c.height = 11 * big; const g = c.getContext('2d')!, run = (ox: number, oy: number, k: string) => { g.fillStyle = k; let x = 1 + ox; for (const ch of s) { const [w, rows] = glyph(ch); for (let y = 0; y < rows.length; y++) { const v = parseInt(rows[y], 32); for (let i = 0; i < w; i++) if (v & (1 << (w - 1 - i))) g.fillRect((x + i) * big, (y + 1 + oy) * big, big, big); } x += w + 1; } };
  if (edge) for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) run(x, y, C[edge]); run(0, 0, C[color]); cache.set(key, c); return c;
}
export interface TextOpts { edge?: Ink | null; big?: number; align?: 'l' | 'c' | 'r' }
export function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, color: Ink = 'ink', o: TextOpts = {}): void {
  const big = o.big ?? 1, p = picture(s, color, o.edge ?? null, big), w = p.width - 2 * big; g.drawImage(p, Math.round(x - (o.align === 'c' ? w / 2 : o.align === 'r' ? w : 0)) - big, Math.round(y) - big);
}
export const dropLetters = (): void => cache.clear();
/** Lettering painted into a picture, for shop fronts. */
export function letter(p: Pix, s: string, x: number, y: number, color: Ink): void { for (const ch of s) { const [w, rows] = glyph(ch); for (let j = 0; j < rows.length; j++) { const v = parseInt(rows[j], 32); for (let i = 0; i < w; i++) if (v & (1 << (w - 1 - i))) p.px(x + i, y + j, color); } x += w + 1; } }
