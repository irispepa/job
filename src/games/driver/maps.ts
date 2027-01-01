import { Path, cutProgress, makeCut, type Cut, type Seg } from './track';

/** Once round the block: out to one side, along, and back onto the same line. */
const round = (side: 1 | -1, r: number, out: number, along: number, name: string): Seg[] => [
  { turn: 90 * side, r, tag: `${name}.in` }, { len: out, tag: `${name}.a` }, { turn: -90 * side, r, tag: `${name}.b` }, { len: along, tag: `${name}.long` }, { turn: -90 * side, r, tag: `${name}.c` }, { len: out, tag: `${name}.d` }, { turn: 90 * side, r, tag: `${name}.out` },
];
export type Mood = 'sunset' | 'night';
export interface CityMap { id: 0 | 1; mood: Mood; main: Path; cuts: Cut[]; /** The run ends here; the road carries on for show. */ finish: number }

const SUNSET: Seg[] = [
  { len: 78, w: 14, road: 8, tag: 'forecourt' }, { turn: 86, r: 34, w: 11, road: 7, tag: 'first' }, { len: 124, tag: 'market' }, { turn: -90, r: 38, tag: 'second' }, { len: 54, tag: 'cafes' },
  { len: 92, w: 23, road: 19, tag: 'plaza' }, { len: 44, w: 11, road: 7, rise: 2, tag: 'after' }, { turn: -62, r: 46, rise: 3, tag: 'climb' }, { len: 64, rise: 3, tag: 'hill' }, { len: 96, rise: -8, tag: 'approach' },
  ...round(-1, 30, 30, 62, 'gate'), { len: 46, tag: 'rejoin' }, { turn: 100, r: 40, tag: 'parkIn' }, { len: 116, w: 15, road: 7.5, tag: 'park' }, { turn: -48, r: 50, w: 11, road: 7, tag: 'bendA' }, { turn: 48, r: 50, tag: 'bendB' }, { len: 42, tag: 'fork' },
  ...round(1, 28, 16, 46, 'alley'), { len: 84, w: 20, road: 16, tag: 'wedding' }, { turn: -80, r: 36, w: 11, road: 7, tag: 'last' }, { len: 112, tag: 'finale' }, { len: 62, w: 8, road: 6.5, rise: 1.5, tag: 'bridge' }, { len: 110, w: 14, road: 8, tag: 'over' },
];
const NIGHT: Seg[] = [
  { len: 86, w: 14, road: 10, tag: 'slip' }, { turn: -72, r: 56, rise: 3, tag: 'sweep' }, { len: 88, w: 13, rise: -3, tag: 'ring' }, { turn: 108, r: 38, w: 11, road: 7.5, tag: 'first' }, { len: 104, tag: 'containers' }, { turn: -90, r: 34, tag: 'second' },
  { len: 104, w: 15, road: 8, tag: 'quay' }, { len: 70, w: 11, road: 7, tag: 'approach' }, ...round(1, 30, 34, 66, 'gate'), { len: 40, tag: 'rejoin' }, { turn: -84, r: 38, tag: 'yardIn' }, { len: 88, w: 22, road: 19, tag: 'vats' }, { len: 96, w: 11, road: 7, tag: 'factory' },
  { turn: 90, r: 36, tag: 'neonIn' }, { len: 128, tag: 'neon' }, { turn: -56, r: 48, rise: 2, tag: 'bendA' }, { turn: 56, r: 48, rise: -2, tag: 'bendB' }, { len: 42, tag: 'fork' }, ...round(-1, 28, 16, 46, 'alley'), { len: 50, tag: 'sheds' }, { turn: 82, r: 38, tag: 'last' },
  { len: 140, w: 12, road: 8, tag: 'pier' }, { len: 110, w: 16, road: 9, tag: 'over' },
];
const build = (id: 0 | 1): CityMap => {
  const main = new Path(id ? NIGHT : SUNSET), cuts = [makeCut(main, 'garage', 'gate.in', 'gate.out', true, 7), makeCut(main, 'alley', 'alley.in', 'alley.out', false, 6.5)];
  return { id, mood: id ? 'night' : 'sunset', main, cuts, finish: main.zone('over').from + 6 };
};
const made: Array<CityMap | undefined> = [];
export const cityMap = (id: 0 | 1): CityMap => (made[id] ??= build(id));

/** A road you can be on: the main one (0) or a cut (1 and up). */
export const roadOf = (m: CityMap, road: number): Path => (road ? m.cuts[road - 1].path : m.main);
export const progressOf = (m: CityMap, road: number, s: number): number => (road ? cutProgress(m.cuts[road - 1], s) : s);
