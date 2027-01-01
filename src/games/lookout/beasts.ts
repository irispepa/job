import type { Species } from './cast';
import { Pix, R, grain, type Ink } from './pix';

/** Eight wretches, drawn from shapes so they can be squashed, leaned on and upset. */
export const BW = 76, BH = 68, GROUND = 62, MID = 38;
export type Mood = 'plain' | 'shut' | 'hurt' | 'mad' | 'wide' | 'dead' | 'keen';
export interface Pose { sx?: number; sy?: number; lean?: number; dx?: number; dy?: number; mood?: Mood; /** -1 to 1, swings arms and loose bits. */ sway?: number; /** 0 to 1. */ mouth?: number; flip?: boolean }
type Draw = (p: Pix, s: number, mood: Mood, mouth: number) => void;

/** A big damp eye. Everything charming about a wretch is in here. */
function eye(p: Pix, x: number, y: number, r: number, mood: Mood, o: { look?: number; lid?: Ink; brow?: Ink; side?: -1 | 1; line?: Ink } = {}): void {
  const [X, Y] = p.spot(x, y), f = p.bend.flip ? -1 : 1, s = (o.side ?? 1) * f, pen: Ink = o.line ?? 'ink', k = 'ink' as Ink;
  if (mood === 'dead') { for (let i = -2; i <= 2; i++) { p.px(X + i, Y + i, pen); p.px(X + i, Y - i, pen); } return; }
  if (mood === 'shut') { for (let i = -r; i <= r; i++) p.px(X + i, Y + 1 + (Math.abs(i) > r - 2 ? -1 : 0), pen); return; }
  if (mood === 'hurt') { for (let i = -2; i <= 2; i++) { p.px(X + (2 - Math.abs(i)) * s - s, Y + i, pen); p.px(X + (2 - Math.abs(i)) * s, Y + i, pen); } return; }
  const big = mood === 'wide' || mood === 'keen' ? 1 : 0, R1 = r + big;
  for (let j = -R1 - 1; j <= R1 + 1; j++) for (let i = -R1 - 1; i <= R1 + 1; i++) { const d = Math.hypot(i, j * 0.92); if (d <= R1 + 0.9) p.px(X + i, Y + j, d > R1 - 0.1 ? k : 'white'); }
  const look = (o.look ?? 1) * f, pr = mood === 'wide' ? 1 : mood === 'keen' ? r - 1 : Math.max(1, r - 2), cx = X + look, cy = Y + (mood === 'wide' ? 0 : 1);
  for (let j = -pr; j <= pr; j++) for (let i = -pr; i <= pr; i++) if (Math.hypot(i, j) <= pr + 0.35) p.px(cx + i, cy + j, k); p.px(cx - 1, cy - 1, 'white'); if (pr > 1) p.px(cx, cy - 1, 'white');
  const lid = o.lid; if (lid && (mood === 'plain' || mood === 'mad')) for (let i = -R1; i <= R1; i++) { const drop = mood === 'mad' ? (i * -s + R1) * 0.45 : (i * s + R1) * 0.28; for (let j = -R1 - 1; j < -R1 + 1 + drop; j++) if (Math.hypot(i, j * 0.92) <= R1 + 0.9) p.px(X + i, Y + j, lid); const e = Math.ceil(-R1 + 1 + drop); if (Math.hypot(i, e) <= R1 + 0.5) p.px(X + i, e + Y - 0, k); }
  if (o.brow) for (let i = -R1; i <= R1; i++) { const t = mood === 'mad' ? -i * s : mood === 'plain' ? i * s : 0, y0 = Y - R1 - 3 + Math.round(t * 0.35) - big; p.px(X + i, y0, o.brow); p.px(X + i, y0 - 1, o.brow); }
}
/** Small wobbly mouth, or a large unhappy one. */
function mouthAt(p: Pix, x: number, y: number, w: number, open: number, glad = false): void { const [X, Y] = p.spot(x, y); if (open > 0.2) { const h = Math.max(2, Math.round(open * 7)); for (let j = 0; j < h; j++) for (let i = -w; i <= w; i++) if ((i / (w + 0.4)) ** 2 + ((j - h / 2) / (h / 2 + 0.4)) ** 2 <= 1) p.px(X + i, Y + j, j > h * 0.55 && h > 3 ? 'rose' : 'ink'); return; } for (let i = -w; i <= w; i++) p.px(X + i, Y + (glad ? (Math.abs(i) >= w - 1 ? -1 : 0) : Math.abs(i) >= w - 1 ? 1 : i % 3 === 0 ? 0 : 0), 'ink'); }

const DRAW: Record<Species, Draw> = {
  // a wad of gum with the shoe still attached
  trodd(p, s, mood, mouth) {
    p.part(R.gum, (q) => { q.poly([[15, 62], [19, 54], [25, 44], [51, 44], [57, 54], [62, 62]]); q.oval(38, 46, 17, 15); q.oval(21, 59, 9, 3); q.oval(56, 59, 8, 3); }, { deep: 4 });
    p.part(R.gum, (q) => q.line([[22, 48], [14 - s * 2, 46 + s * 3], [10 - s * 3, 52 + s * 2]], 2.6), { deep: 2 }); p.part(R.gum, (q) => q.line([[54, 48], [61 + s * 2, 46 - s * 3], [65 + s * 2, 51 - s * 4]], 2.6), { deep: 2 });
    for (const [x, y] of [[27, 33], [33, 31], [45, 32]]) p.part(R.gum, (q) => q.line([[x, y + 5], [x + 1 + s, y - 7]], 1.5), { deep: 1 });
    // the shoe, worn at an angle
    p.part(R.toast, (q) => { q.poly([[21, 23], [21, 9], [35, 8], [37, 14], [49, 16], [56, 20], [56, 26], [21, 27]]); q.oval(51, 22, 6, 5); }, { deep: 3 }); p.part(R.dark, (q) => q.poly([[19, 25], [57, 25], [57, 29], [32, 29], [31, 31], [19, 31]]), { deep: 1 });
    p.part(R.milk, (q) => { q.line([[35, 12], [40, 15]], 0.9); q.line([[38, 11], [43, 17]], 0.9); q.line([[35, 13], [31 - s, 18], [29 - s, 16]], 0.9); }, { deep: 1, edge: null }); p.part(R.toast, (q) => q.oval(28, 9, 7, 2.2), { deep: 1 });
    eye(p, 33, 43, 5, mood, { lid: 'glaze', side: -1 }); eye(p, 46, 43, 5, mood, { lid: 'glaze' }); mouthAt(p, 40, 52, 3, mouth);
  },
  // strings all the way down
  mope(p, s, mood, mouth) {
    p.part(R.toast, (q) => q.poly([[35, 4], [41, 4], [42, 20], [34, 20]]), { deep: 2 }); p.part(R.bread, (q) => q.poly([[35, 3], [38, 1], [41, 4], [40, 6], [36, 6]]), { deep: 1 });
    for (const x of [30, 46]) p.part(R.gum, (q) => q.oval(x, 60, 5, 2.6), { deep: 2 });
    const strand = (i: number, l: number) => p.part(R.damp, (q) => q.line([[38 + i * 1.6, 20], [38 + i * 3.1, 31], [38 + i * 3.9 + s * 1.6, l - 9], [38 + i * 4.0 + s * 3, l]], 2.7), { deep: 2 });
    for (const [i, l] of [[-6, 51], [6, 52], [-5, 56], [5, 57], [-4, 54], [4, 53], [-3, 58], [3, 58], [-2, 56], [2, 56], [-1, 59], [1, 59], [0, 57]]) strand(i, l);
    p.part(R.hair, (q) => q.oval(41, 39, 11.5, 9.5), { deep: 2 }); eye(p, 36, 38, 4, mood, { side: -1, lid: 'plum', line: 'cream' }); eye(p, 46, 38, 4, mood, { lid: 'plum', line: 'cream' }); mouthAt(p, 42, 45, 2, mouth);
    for (const [i, l] of [[-3.4, 41], [3.6, 36], [-1.6, 33], [1.2, 31]]) p.part(R.damp, (q) => q.line([[38 + i * 1.2, 19], [38 + i * 2.7, 26], [38 + i * 3.4 + s * 0.8, l]], 2.5), { deep: 2 });
    p.part(R.steel, (q) => q.poly([[28, 17], [48, 17], [50, 22], [26, 22]]), { deep: 2 }); for (const [x, y] of [[17, 58], [57, 60]]) p.dot(x + s * 2, y, 'sky').dot(x + s * 2, y - 1, 'ice');
  },
  // four toasters said no
  crustin(p, s, mood, mouth) {
    for (const x of [30, 46]) { p.part(R.toast, (q) => q.line([[x, 50], [x - 1, 60]], 1.6), { deep: 1 }); p.part(R.dark, (q) => q.oval(x + 1, 61, 4.2, 1.8), { deep: 1 }); }
    p.part(R.toast, (q) => q.line([[18, 36], [11 - s * 2, 41 + s * 4], [9 - s, 47 + s * 5]], 1.8), { deep: 1 }); p.part(R.toast, (q) => q.line([[58, 36], [65 + s * 2, 40 - s * 4], [67 + s, 46 - s * 6]], 1.8), { deep: 1 });
    const loaf = (q: Pix, k: number) => { const bite = () => { cut(q, 61, 15, 6.4 + k); cut(q, 54, 8, 4.8 + k); }; q.oval(28, 20, 12 - k, 9 - k); q.oval(48, 20, 12 - k, 9 - k); q.poly([[18 + k, 19], [58 - k, 19], [57 - k, 53 - k], [19 + k, 53 - k]]); q.poly([[28, 11 + k], [48, 11 + k], [48, 24], [28, 24]]); bite(); };
    p.part(R.toast, (q) => loaf(q, 0), { deep: 3 }); p.part(R.bread, (q) => loaf(q, 4), { deep: 2, edge: 'crust' });
    // burnt corner, bitten corner
    for (let y = 36; y < 51; y++) for (let x = 20; x < 42; x++) if (x - 20 + (50 - y) < 9 + grain(x, y) * 5 && p.get(...p.spot(x, y))) p.dot(x, y, grain(x, y, 2) > 0.3 ? 'cocoa' : 'ink');
    p.part(R.butter, (q) => q.poly([[22, 12], [36, 9], [38, 16], [33, 17], [32, 21 + s], [29, 21 + s], [28, 17], [23, 18]]), { deep: 2 });
    eye(p, 33, 30, 5, mood, { lid: 'dough', side: -1 }); eye(p, 47, 30, 5, mood, { lid: 'dough' }); mouthAt(p, 41, 40, 3, mouth);
  },
  // a crisp packet with low expectations
  rustle(p, s, mood, mouth) {
    for (const x of [30, 46]) p.part(R.dark, (q) => q.line([[x, 54], [x + 1, 60], [x + 4, 61]], 1.3), { deep: 1 });
    p.part(R.jam, (q) => q.poly([[17, 34], [5 - s * 2, 26 - s * 6], [6 - s, 32 - s * 4], [2 - s * 2, 36 - s * 4], [8 - s, 38], [7, 43], [19, 44]]), { deep: 2 }); p.part(R.jam, (q) => q.poly([[57, 34], [71 + s * 2, 26 + s * 6], [70 + s, 32 + s * 4], [74 + s, 36 + s * 4], [68 + s, 38], [69, 43], [56, 44]]), { deep: 2 });
    const zig = (y: number, up: number): Array<[number, number]> => Array.from({ length: 13 }, (_, i) => [17 + i * 3.5, y + (i % 2 ? up : 0)]);
    p.part(R.jam, (q) => { q.poly([...zig(11, -3), [57, 20], [60, 34], [58, 48], ...zig(57, 3).reverse(), [18, 48], [15, 34], [19, 20]]); }, { deep: 4 }); p.part(R.steel, (q) => q.poly([...zig(11, -3), [58, 15], [18, 15]]), { deep: 1 }); p.part(R.steel, (q) => q.poly([...zig(54, 0), ...zig(57, 3).reverse()]), { deep: 1 });
    p.part(R.butter, (q) => q.oval(39, 44, 11, 6.5), { deep: 2 }); for (const [x, y] of [[24, 21], [25, 22], [25, 23], [24, 24], [23, 42], [24, 43], [54, 45], [53, 46]]) p.dot(x, y, 'rust'); p.part(R.milk, (q) => q.line([[22, 20], [20, 32]], 0.9), { edge: null });
    eye(p, 32, 29, 5, mood, { lid: 'tomato', side: -1, brow: 'rust' }); eye(p, 46, 29, 5, mood, { lid: 'tomato', brow: 'rust' }); mouthAt(p, 39, 42, 3, mouth);
  },
  // best before some time ago
  james(p, s, mood, mouth) {
    p.part(R.jam, (q) => { q.line([[19, 42], [11 - s * 2, 43 + s * 3], [8 - s * 2, 50 + s * 3]], 2.6); q.oval(8 - s * 2, 51 + s * 3, 3, 3.4); }, { deep: 2 }); p.part(R.jam, (q) => { q.line([[57, 42], [65 + s * 2, 42 - s * 4], [68 + s, 48 - s * 5]], 2.6); q.oval(68 + s, 49 - s * 5, 3, 3.4); }, { deep: 2 });
    p.part(R.stone, (q) => { q.poly([[20, 24], [56, 24], [59, 30], [59, 57], [55, 61], [21, 61], [17, 57], [17, 30]]); }, { deep: 2, edge: 'slate' }); p.part(R.jam, (q) => { q.poly([[20, 33 + s], [30, 31 - s], [44, 34 + s], [56, 32 - s], [56, 56], [53, 59], [23, 59], [20, 56]]); }, { deep: 3, edge: 'rust' });
    p.part(R.milk, (q) => q.line([[22, 30], [22, 52]], 1), { edge: null, deep: 0 }); p.dot(53, 50, 'coral').dot(52, 52, 'coral').dot(27, 55, 'coral');
    // gingham lid, no longer straight
    p.part(R.jam, (q) => q.poly([[15, 19 + s], [57, 13 - s], [60, 22 - s], [56, 24], [17, 27]]), { deep: 2 }); for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) { const x = 18 + i * 4, y = 20 + j * 3 - i * 0.55 + s * 0.4; p.dot(x, y, 'cream').dot(x + 1, y, 'cream').dot(x, y + 1, 'cream').dot(x + 1, y + 1, 'cream'); }
    eye(p, 32, 40, 5, mood, { lid: 'rust', side: -1 }); eye(p, 46, 40, 5, mood, { lid: 'rust' }); mouthAt(p, 40, 50, 4, mouth, true);
  },
  // left in far too long
  brewd(p, s, mood, mouth) {
    p.part(R.water, (q) => q.oval(38, 61, 22, 2.6), { deep: 1, edge: 'dusk' });
    p.part(R.milk, (q) => q.line([[38, 18], [41 + s, 9], [50 + s * 2, 5], [60 + s * 3, 9], [63 + s * 3, 17]], 0.8), { deep: 0, edge: null }); p.part(R.leaf, (q) => q.poly([[56 + s * 4, 17], [68 + s * 4, 15], [70 + s * 4, 29], [58 + s * 4, 31]]), { deep: 2 }); for (const [x, y] of [[61, 21], [62, 21], [63, 21], [64, 20], [62, 25], [63, 25], [64, 24], [65, 24]]) p.dot(x + s * 4, y, 'pine');
    p.part(R.tea, (q) => q.line([[18, 40], [10 - s, 44 + s * 3], [12 - s * 2, 51 + s * 2]], 1.8), { deep: 1 }); p.part(R.tea, (q) => q.line([[58, 42], [65 + s, 44 - s * 3], [62 + s * 2, 51 - s * 2]], 1.8), { deep: 1 });
    p.part(R.paper, (q) => q.poly([[22, 20], [38, 16], [54, 20], [58, 38], [60, 56], [55, 61], [21, 61], [16, 56], [18, 38]]), { deep: 3, edge: 'crust' }); p.part(R.tea, (q) => q.poly([[18, 41], [26, 39], [34, 42], [43, 39], [51, 42], [58, 40], [59, 55], [54, 60], [22, 60], [17, 55]]), { deep: 3, edge: null });
    for (let i = 0; i < 9; i++) p.dot(21 + i * 4.2, 21 - (i < 5 ? i : 8 - i) * 0.8, 'dough'); for (let y = 44; y < 59; y++) for (let x = 20; x < 57; x++) if (grain(x, y, 5) > 0.91) p.dot(x, y, 'cocoa');
    eye(p, 32, 32, 5, mood === 'plain' ? 'mad' : mood, { lid: 'sand', side: -1, brow: 'cocoa' }); eye(p, 46, 32, 5, mood === 'plain' ? 'mad' : mood, { lid: 'sand', brow: 'cocoa' }); mouthAt(p, 40, 45, 4, mouth);
  },
  // forty years of hair
  clogg(p, s, mood, mouth) {
    p.part(R.hair, (q) => { q.poly([[6, 62], [10, 40], [20, 20], [38, 9], [56, 19], [67, 40], [71, 62]]); q.oval(38, 34, 27, 25); }, { deep: 5 });
    for (let i = -7; i <= 7; i++) p.part(R.hair, (q) => q.line([[38 + i * 1.4, 10 + Math.abs(i) * 0.7], [38 + i * 4.1, 30 + Math.abs(i)], [38 + i * 4.7 + s, 50], [38 + i * 4.6 + s * 3 + (i % 2) * 2, 61]], 2.2), { deep: 2, edge: i % 2 ? 'ink' : 'plum' });
    p.part(R.milk, (q) => q.poly([[16, 21], [28, 15], [31, 21], [19, 27]]), { deep: 2, edge: 'dough' }); p.part(R.leaf, (q) => { q.poly([[46, 9], [62, 15], [61, 19], [45, 13]]); for (let i = 0; i < 5; i++) q.line([[47 + i * 3, 13 + i], [45 + i * 3, 18 + i]], 0.7); }, { deep: 1 });
    p.part(R.dark, (q) => q.oval(39, 50, 15, 7 + mouth * 2), { deep: 1 }); for (const x of [29, 49]) p.part(R.milk, (q) => q.poly([[x - 2, 46], [x + 2, 46], [x, 52]]), { deep: 1, edge: null });
    for (let i = 0; i < 6; i++) p.part(R.steel, (q) => q.oval(56 + i * 1.6 + s * i * 0.3, 40 + i * 3.4, 1.7, 1.9), { deep: 1 }); p.part(R.dark, (q) => q.poly([[59 + s * 2, 59], [72 + s * 2, 59], [70 + s * 2, 63], [61 + s * 2, 63]]), { deep: 1 });
    eye(p, 27, 34, 6, mood, { lid: 'plum', side: -1, line: 'cream' }); eye(p, 50, 34, 6, mood, { lid: 'plum', line: 'cream' });
  },
  // predates the building
  scone(p, s, mood, mouth) {
    for (const x of [22, 54]) p.part(R.toast, (q) => q.poly([[x - 7, 52], [x + 7, 52], [x + 8, 62], [x - 8, 62]]), { deep: 2 });
    p.part(R.bread, (q) => { q.poly([[6, 50], [8, 38], [68, 38], [71, 50], [64, 57], [12, 57]]); }, { deep: 4, edge: 'crust' });
    p.part(R.jam, (q) => { q.line([[9, 39], [67, 39]], 3); q.oval(15, 43, 3, 4 + s); q.oval(48, 43, 3, 5 - s); q.oval(61, 42, 3, 4); }, { deep: 2 }); p.part(R.milk, (q) => { q.line([[9, 35], [68, 35]], 3.4); for (let i = 0; i < 6; i++) q.oval(13 + i * 10, 37, 5, 3.2); }, { deep: 2, edge: 'sand' });
    p.part(R.bread, (q) => { q.poly([[8, 34], [10, 20], [20, 9], [38, 5], [57, 9], [67, 20], [69, 34]]); q.oval(38, 21, 29, 14); }, { deep: 5, edge: 'crust' }); p.part(R.toast, (q) => q.poly([[19, 11], [30, 7], [46, 6], [58, 11], [50, 14], [39, 12], [27, 15]]), { deep: 2, edge: null });
    for (const [x, y] of [[15, 24], [57, 15], [62, 26], [30, 50], [44, 52], [17, 49]]) p.part(R.dark, (q) => q.oval(x, y, 2.3, 1.7), { deep: 1 });
    eye(p, 29, 23, 4, mood, { side: -1, lid: 'dough' }); eye(p, 47, 23, 4, mood, { lid: 'dough' });
    for (const k of [-1, 1]) p.part(R.milk, (q) => q.line([[38 + k * 5, 17 + (mood === 'mad' ? 2 : 0)], [38 + k * 10, 14], [38 + k * 15, 17 + s]], 2.2), { deep: 2, edge: 'sand' }); if (mouth > 0.2) mouthAt(p, 39, 35, 9, mouth);
  },
};
function cut(p: Pix, cx: number, cy: number, r: number): void { const [X, Y] = p.spot(cx, cy), a = Math.ceil(r); for (let j = -a; j <= a; j++) for (let i = -a; i <= a; i++) if (i * i + j * j < r * r) p.rub(X + i, Y + j); }

export function paint(id: Species, pose: Pose = {}): Pix {
  const p = new Pix(BW, BH); p.bend = { cx: MID, gy: GROUND, sx: pose.sx ?? 1, sy: pose.sy ?? 1, lean: pose.lean ?? 0, dx: pose.dx ?? 0, dy: pose.dy ?? 0, flip: pose.flip ?? false }; DRAW[id](p, pose.sway ?? 0, pose.mood ?? 'plain', pose.mouth ?? 0); return p.outline();
}
/** Named frames. Loops are played at about six a second. */
export type Act = 'idle' | 'wind' | 'lunge' | 'hurt' | 'faint' | 'keen' | 'cheer' | 'peek';
export const ACTS: Record<Act, Pose[]> = {
  idle: [{ sway: 0 }, { sy: 0.97, sx: 1.03, sway: 0.5 }, { sy: 0.94, sx: 1.05, sway: 1 }, { sy: 0.97, sx: 1.03, sway: 0.5 }],
  wind: [{ sy: 0.86, sx: 1.1, lean: -0.1, sway: -1, mood: 'mad' }, { sy: 0.8, sx: 1.14, lean: -0.18, sway: -1, mood: 'mad' }],
  lunge: [{ sy: 1.12, sx: 0.92, lean: 0.24, sway: 1, mood: 'mad', mouth: 1 }, { sy: 0.9, sx: 1.1, lean: 0.14, sway: 0.5, mood: 'mad', mouth: 0.7 }],
  hurt: [{ sy: 0.84, sx: 1.12, lean: -0.22, sway: -1, mood: 'hurt', mouth: 0.8 }, { sy: 1.05, sx: 0.96, lean: -0.1, sway: 1, mood: 'hurt', mouth: 0.4 }],
  faint: [{ sy: 1.08, sx: 0.95, lean: -0.1, mood: 'dead', mouth: 0.6 }, { sy: 0.72, sx: 1.2, lean: -0.2, mood: 'dead', mouth: 0.5 }, { sy: 0.4, sx: 1.32, mood: 'dead', sway: 1 }, { sy: 0.3, sx: 1.36, mood: 'dead', sway: 1 }],
  keen: [{ sy: 1.04, sx: 0.98, mood: 'keen', lean: 0.05 }, { sy: 0.98, sx: 1.02, mood: 'keen', lean: 0.08, sway: 0.6 }], cheer: [{ sy: 0.86, sx: 1.1, mood: 'shut', sway: -1, mouth: 0.5 }, { sy: 1.12, sx: 0.94, dy: -5, mood: 'keen', sway: 1, mouth: 0.8 }], peek: [{}],
};
const shelf = new Map<string, HTMLCanvasElement>();
/** A frame, painted the first time it is wanted. `tint` floods it for hit flashes and silhouettes. */
export function beast(id: Species, act: Act, frame: number, flip: boolean, tint: Ink | null = null): HTMLCanvasElement {
  const list = ACTS[act], f = Math.min(list.length - 1, ((frame % list.length) + list.length) % list.length), key = `${id}|${act}|${f}|${flip}|${tint}`; let c = shelf.get(key); if (c) return c;
  let p = paint(id, { ...list[f], flip }); if (tint) p = p.recolor((k) => (tint !== 'ink' && k === 'ink' ? 'ink' : tint)); c = p.canvas(); shelf.set(key, c); return c;
}
/** Half-size version for the street and the staff board: one pixel from each four, keeping the dark ones. */
export function small(id: Species, flip = false, act: Act = 'idle', frame = 0, tint: Ink | null = null): HTMLCanvasElement {
  const key = `s|${id}|${flip}|${act}|${frame}|${tint}`; let c = shelf.get(key); if (c) return c; const big = beast(id, act, frame, flip, tint); c = document.createElement('canvas'); c.width = BW / 2; c.height = BH / 2; const a = big.getContext('2d')!.getImageData(0, 0, BW, BH), g = c.getContext('2d')!, o = g.createImageData(c.width, c.height);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const px: Array<[number, number]> = []; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const q = ((y * 2 + j) * BW + x * 2 + i) * 4; if (a.data[q + 3]) px.push([a.data[q] + a.data[q + 1] + a.data[q + 2], q]); } if (px.length < 2) continue; px.sort((m, n) => m[0] - n[0]); const dark = px.filter((v) => v[0] < 140).length, pale = px.filter((v) => v[0] > 735).length, pick = pale >= 2 ? px[px.length - 1][1] : dark >= 3 ? px[0][1] : px[px.length >> 1][1], t = (y * c.width + x) * 4; for (let k = 0; k < 4; k++) o.data[t + k] = a.data[pick + k]; }
  g.putImageData(o, 0, 0); shelf.set(key, c); return c;
}
export const emptyShelf = (): void => shelf.clear();
