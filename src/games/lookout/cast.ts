/** Who works here: wretches, what they can do, and who they work for. */
export type Kind = 'soggy' | 'crispy' | 'sticky';
export const KINDS: Kind[] = ['soggy', 'crispy', 'sticky'];
/** Soggy ruins crispy. Crispy crumbs up sticky. Sticky soaks up soggy. */
export const BEATS: Record<Kind, Kind> = { soggy: 'crispy', crispy: 'sticky', sticky: 'soggy' };
/** `gloom` weakens their hits, `recoil` costs the user, `heal` mends, `brace` halves the next hit. */
export type Twist = 'gloom' | 'recoil' | 'heal' | 'brace';
export interface Move { name: string; kind: Kind | null; power: number; twist?: Twist }
export type Species = 'trodd' | 'mope' | 'crustin' | 'rustle' | 'james' | 'brewd' | 'clogg' | 'scone';
export interface Spec { id: Species; name: string; kind: Kind; hp: number; pow: number; line: string; moves: [Move, Move, Move] }
const m = (name: string, kind: Kind | null, power: number, twist?: Twist): Move => ({ name, kind, power, twist });
/** Order is the order on the staff board, and the number used in the save. */
export const SPECS: Spec[] = [
  { id: 'trodd', name: 'TRODD', kind: 'sticky', hp: 19, pow: 1, line: 'Was stepped on. Kept the shoe.', moves: [m('CLING', 'sticky', 1), m('SHOE', null, 1.1), m('DIG IN', null, 0.42, 'heal')] },
  { id: 'mope', name: 'MOPE', kind: 'soggy', hp: 18, pow: 1, line: 'A mop, until the promotion.', moves: [m('SLOP', 'soggy', 1), m('SIGH', null, 0.6, 'gloom'), m('WRING', 'soggy', 1.5, 'recoil')] },
  { id: 'crustin', name: 'CRUSTIN', kind: 'crispy', hp: 17, pow: 1.05, line: 'Turned down by four toasters.', moves: [m('CRUMBS', 'crispy', 1), m('ELBOW', null, 1.1), m('BURN ON', 'crispy', 1.5, 'recoil')] },
  { id: 'rustle', name: 'RUSTLE', kind: 'crispy', hp: 15, pow: 1.14, line: 'Mostly air. Aware of it.', moves: [m('CRINKLE', 'crispy', 1), m('DAMP BIT', 'soggy', 0.9), m('GO POP', 'crispy', 1.55, 'recoil')] },
  { id: 'james', name: 'JAMES', kind: 'sticky', hp: 20, pow: 0.98, line: 'Jam. Expired. Still hopeful.', moves: [m('SMEAR', 'sticky', 1), m('LID', null, 1.1), m('PRESERVE', null, 0.45, 'heal')] },
  { id: 'brewd', name: 'BREWD', kind: 'soggy', hp: 19, pow: 1, line: 'Left in too long. Bitter.', moves: [m('STEEP', 'soggy', 1), m('STRING', 'sticky', 0.9), m('BE BITTER', 'soggy', 0.8, 'gloom')] },
  { id: 'clogg', name: 'CLOGG', kind: 'soggy', hp: 26, pow: 1.1, line: 'Forty years of hair. All yours.', moves: [m('GURGLE', 'soggy', 1.05), m('HAIR', 'sticky', 1), m('BLOCK', null, 0.5, 'brace')] },
  { id: 'scone', name: 'OLD SCONE', kind: 'crispy', hp: 28, pow: 1.08, line: 'Older than the building. Buttered once.', moves: [m('DROP', 'crispy', 1.05), m('JAM FIRST', 'sticky', 1), m('SIT ON', null, 1.25)] },
];
export const indexOf = (id: Species): number => SPECS.findIndex((s) => s.id === id);
export const specOf = (id: Species): Spec => SPECS[indexOf(id)];
/** The third move turns up at this level. */
export const THIRD = 5;

export type RivalId = 'bus' | 'nan' | 'inspector';
export interface Rival { id: RivalId; name: string; x: number; y: number; /** Where they shuffle off to once beaten. */ aside: [number, number]; team: Array<[Species, number]>; wits: number }
export const RIVALS: Rival[] = [
  { id: 'bus', name: 'BUS STOP MAN', x: 19, y: 15, aside: [21, 14], team: [['crustin', 3], ['rustle', 4]], wits: 0.35 },
  { id: 'nan', name: "SOMEONE'S NAN", x: 19, y: 9, aside: [17, 10], team: [['mope', 5], ['trodd', 5], ['brewd', 6]], wits: 0.55 },
  { id: 'inspector', name: 'THE INSPECTOR', x: 12, y: 4, aside: [12, 4], team: [['rustle', 7], ['brewd', 7], ['james', 9]], wits: 0.8 },
];
/** Who lurks in which patch, and how experienced they are. */
export const LURKERS: Array<{ patch: number; who: Species[]; level: [number, number]; /** Stays gone once hired or beaten. */ once?: boolean }> = [
  { patch: 0, who: ['crustin'], level: [2, 3] }, { patch: 0, who: ['mope'], level: [2, 3] },
  { patch: 1, who: ['rustle', 'james'], level: [4, 5] }, { patch: 1, who: ['james', 'rustle'], level: [4, 5] },
  { patch: 2, who: ['brewd', 'mope'], level: [4, 5] }, { patch: 2, who: ['crustin', 'brewd'], level: [4, 5] },
  { patch: 3, who: ['james', 'brewd', 'rustle'], level: [6, 7] }, { patch: 3, who: ['brewd', 'crustin', 'mope'], level: [6, 7] },
  { patch: 4, who: ['scone'], level: [8, 8] }, { patch: 5, who: ['clogg'], level: [8, 8] },
];
