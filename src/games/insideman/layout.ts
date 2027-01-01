/** Where everything stands, in metres. Shared by the rules and the picture. No three.js here. */
export type Recipe = 'tower' | 'soup' | 'lasagna' | 'pudding';
export const RECIPES: readonly Recipe[] = ['tower', 'soup', 'lasagna', 'pudding'];

export type Crate = 'dough' | 'veg' | 'pasta' | 'mould';
export type Slot = 'fryer0' | 'fryer1' | 'hob0' | 'hob1' | 'oven0' | 'oven1' | 'board0' | 'board1' | 'fount0' | 'fount1' | 'torch';
export type Spot = Crate | Slot | 'pass' | 'sink' | 'bin' | 'fuse' | 'glaze';
export type Area = 'fryer' | 'hob' | 'oven' | 'board' | 'fount' | 'torch';

export const BACK = -1.12, FRONT = 1.12, TOP = 0.94, WALL = -1.55;
export interface Place { x: number; y: number; z: number; /** Where the Inside Man stands to work here, and which way he faces: -1 is the back wall, 1 is the camera. */ stand: number; face: -1 | 1 }
/** He stands beside his work, never in front of it. */
const back = (x: number, side: number, y = TOP, z = BACK): Place => ({ x, y, z, stand: x + side, face: -1 });
const front = (x: number, side = 0, y = TOP, z = FRONT): Place => ({ x, y, z, stand: x + side, face: 1 });
export const SPOTS: Record<Spot, Place> = {
  dough: front(-3.62), veg: front(-2.86), board0: front(-1.96, 0.1), board1: front(-1.2, -0.1), sink: front(-0.26), fount0: front(0.62, 0.16, TOP, 1.2), fount1: front(1.34, -0.16, TOP, 1.2), torch: front(2.16), pasta: front(2.96), mould: front(3.72),
  fryer0: back(-4.06, 0.56), fryer1: back(-3.34, 0.54), hob0: back(-2.65, 0.5), hob1: back(-1.96, -0.52), oven0: back(2.06, -0.5), oven1: back(2.8, 0.52),
  pass: back(0, 0, 1.02, -1.2), bin: front(-0.72, 0, 0.3, 0.3), fuse: back(3.5, -0.3, 1.72, WALL), glaze: back(2.24, 0.1, 2.02, WALL),
};
/** Four seats at the pass. A diner, a plate and a ticket share a number. */
export const SEATS = [-1.17, -0.39, 0.39, 1.17] as const;
export const SLOTS: Record<Area, readonly Slot[]> = { fryer: ['fryer0', 'fryer1'], hob: ['hob0', 'hob1'], oven: ['oven0', 'oven1'], board: ['board0', 'board1'], fount: ['fount0', 'fount1'], torch: ['torch'] };
export const COOKERS: readonly Slot[] = ['fryer0', 'fryer1', 'hob0', 'hob1', 'oven0', 'oven1'];
/** The rat's stroll, along the front edge of the counter to the inspector. */
export const RAT = { from: -4.1, to: 4.2, y: TOP, z: 1.52 } as const;

export type Verb = 'drop' | 'chop' | 'layer' | 'glaze' | 'flambe' | 'serve' | 'wash' | 'douse' | 'fuse' | 'taste';
export interface Step { at: Area; /** Cooked steps have a clock. Worked steps need his hands. */ cook?: number; work?: Verb }
export interface Dish { crate: Crate; from: number; steps: readonly Step[] }
/** `from` is the shift that introduces it. */
export const MENU: Record<Recipe, Dish> = {
  tower: { crate: 'dough', from: 0, steps: [{ at: 'fryer', cook: 4.6 }, { at: 'fount', work: 'glaze' }] },
  soup: { crate: 'veg', from: 0, steps: [{ at: 'board', work: 'chop' }, { at: 'hob', cook: 5.6 }] },
  lasagna: { crate: 'pasta', from: 1, steps: [{ at: 'board', work: 'layer' }, { at: 'oven', cook: 6.6 }] },
  pudding: { crate: 'mould', from: 2, steps: [{ at: 'hob', cook: 5.2 }, { at: 'torch', work: 'flambe' }] },
};
export const CRATE_OF: Record<Crate, Recipe> = { dough: 'tower', veg: 'soup', pasta: 'lasagna', mould: 'pudding' };
export const isCrate = (s: string): s is Crate => s in CRATE_OF;
