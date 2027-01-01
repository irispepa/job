/** The one street the whole city plays on. Pure data: no drawing, no rules. */
export const W = 44, H = 22;
/** Where the signal gives out. Everything from here east is the bonus area. */
export const EDGE = 30;

/** pavement, road, grass, long stuff, hedge, water, bridge, fancy paving, fancy long stuff, mat (healing), desk mat (training) */
export type Ground = '.' | '=' | ',' | '"' | 'h' | '~' | 'B' | '%' | '*' | 'm' | 'd';
export type PropKind = 'tree' | 'lamp' | 'bench' | 'bin' | 'sign' | 'stop' | 'kiosk' | 'canteen' | 'flats' | 'shops' | 'fountain' | 'topiary' | 'desk' | 'trolley' | 'cone' | 'car' | 'bags' | 'vent';
export interface Prop { kind: PropKind; x: number; y: number; w: number; h: number; text?: number; flip?: boolean }
export interface Patch { x0: number; y0: number; x1: number; y1: number }
export interface Spot { x: number; y: number }

const g: Ground[] = Array<Ground>(W * H).fill(',');
const fill = (c: Ground, x0: number, y0: number, x1: number, y1: number): void => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y * W + x] = c; };
export const at = (x: number, y: number): number => y * W + x;
export const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H;

export const PATCHES: Patch[] = [
  { x0: 9, y0: 16, x1: 14, y1: 20 }, // by the bus stop
  { x0: 23, y0: 10, x1: 26, y1: 14 }, // towards the signal
  { x0: 6, y0: 10, x1: 11, y1: 14 }, // the verge
  { x0: 22, y0: 4, x1: 27, y1: 7 }, // behind the shops
  { x0: 36, y0: 10, x1: 40, y1: 12 }, // bonus, north
  { x0: 31, y0: 17, x1: 35, y1: 20 }, // bonus, south
];
// bonus paving, then hedges, water, paths
fill('%', EDGE, 10, W - 2, 20);
fill('h', 0, 15, 29, 15); fill('h', 0, 21, W - 1, 21); fill('h', 0, 0, 0, 21); fill('h', W - 1, 0, W - 1, 21); fill('h', 29, 10, 29, 20); fill('h', 0, 0, W - 1, 0); fill('h', 28, 1, 42, 7);
fill('~', 1, 8, W - 2, 9);
fill('.', 1, 18, 24, 19); fill('=', 1, 20, 8, 20); fill('=', 15, 20, 28, 20); fill('.', 3, 12, 29, 12); fill('.', 19, 10, 20, 14); fill('.', 5, 4, 21, 7); fill('.', 19, 16, 21, 17);
fill('%', 29, 11, 29, 13); fill('.', 19, 15, 19, 15); fill('B', 19, 8, 19, 9);
for (const [i, p] of PATCHES.entries()) fill(i > 3 ? '*' : '"', p.x0, p.y0, p.x1, p.y1);
export const KIOSK: Spot = { x: 23, y: 18 }, DESK: Spot = { x: 40, y: 18 }, START: Spot = { x: 3, y: 18 }, DOORWAY: Spot = { x: 29, y: 12 };
g[at(KIOSK.x, KIOSK.y)] = 'm'; g[at(DESK.x, DESK.y)] = 'd';
export const GROUND: readonly Ground[] = g;

const tree = (x: number, y: number): Prop => ({ kind: 'tree', x, y, w: 2, h: 1 });
export const PROPS: Prop[] = [
  // the top: where the inspector waits
  { kind: 'flats', x: 1, y: 0, w: 5, h: 4 }, { kind: 'canteen', x: 8, y: 0, w: 10, h: 4 }, { kind: 'shops', x: 20, y: 0, w: 8, h: 3 }, { kind: 'flats', x: 29, y: 2, w: 5, h: 4 }, { kind: 'flats', x: 36, y: 1, w: 5, h: 4 }, tree(34, 6),
  tree(1, 5), tree(3, 7), { kind: 'bin', x: 7, y: 4, w: 1, h: 1 }, { kind: 'lamp', x: 9, y: 4, w: 1, h: 1 }, { kind: 'lamp', x: 16, y: 4, w: 1, h: 1 }, { kind: 'sign', x: 15, y: 4, w: 1, h: 1, text: 0 }, { kind: 'bench', x: 6, y: 7, w: 2, h: 1 },
  // the middle
  tree(1, 10), tree(2, 14), tree(13, 10), tree(15, 14), { kind: 'sign', x: 18, y: 14, w: 1, h: 1, text: 1 }, { kind: 'lamp', x: 21, y: 10, w: 1, h: 1 }, { kind: 'bench', x: 16, y: 11, w: 2, h: 1 }, { kind: 'bags', x: 4, y: 11, w: 1, h: 1 }, { kind: 'vent', x: 13, y: 14, w: 1, h: 1 }, { kind: 'sign', x: 28, y: 11, w: 1, h: 1, text: 2 }, { kind: 'cone', x: 28, y: 14, w: 1, h: 1 },
  // the bottom
  { kind: 'stop', x: 20, y: 15, w: 1, h: 1 }, { kind: 'kiosk', x: 22, y: 16, w: 3, h: 2 }, tree(1, 16), { kind: 'lamp', x: 7, y: 17, w: 1, h: 1 }, { kind: 'bin', x: 17, y: 17, w: 1, h: 1 }, { kind: 'sign', x: 5, y: 17, w: 1, h: 1, text: 3 }, tree(26, 17), { kind: 'car', x: 25, y: 20, w: 3, h: 1 }, { kind: 'lamp', x: 16, y: 16, w: 1, h: 1 },
  // the nice bit
  { kind: 'fountain', x: 34, y: 14, w: 3, h: 2 }, { kind: 'topiary', x: 31, y: 10, w: 1, h: 1 }, { kind: 'topiary', x: 31, y: 14, w: 1, h: 1 }, { kind: 'topiary', x: 42, y: 14, w: 1, h: 1 }, { kind: 'desk', x: 39, y: 17, w: 3, h: 1 }, { kind: 'bench', x: 37, y: 20, w: 2, h: 1 }, { kind: 'sign', x: 33, y: 10, w: 1, h: 1, text: 4 }, { kind: 'lamp', x: 38, y: 14, w: 1, h: 1 },
];
const solid = new Uint8Array(W * H); g.forEach((c, i) => { if (c === 'h' || c === '~') solid[i] = 1; });
for (const p of PROPS) for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) solid[at(x, y)] = 1;
export const SOLID: Readonly<Uint8Array> = solid;
/** The prop standing on a tile, for reading signs. */
export const propAt = (x: number, y: number): Prop | null => PROPS.find((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) ?? null;
export const patchAt = (x: number, y: number): number => PATCHES.findIndex((p) => x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1);
