/**
 * The tower as plain data: one long building, entered at +z and climbed towards -z.
 * Rules read it for collision and spawning, the room dressers read it to put furniture in the same places.
 */
export interface Box { x0: number; z0: number; x1: number; z1: number; /** Top, in metres. */ h: number; /** Breakable thing this belongs to. */ prop?: number; door?: DoorId }
export type RobotType = 'greeter' | 'usher' | 'bouncer' | 'boss';
export type PropKind = 'vase' | 'monitor' | 'lamp' | 'boxes' | 'cooler' | 'printer' | 'bust' | 'cake' | 'pillar' | 'pot';
export interface Prop { kind: PropKind; x: number; y: number; z: number; r: number; h: number; yaw: number; room: RoomId; hp: number; solid: boolean }
export type RoomId = 0 | 1 | 2 | 3;
export type DoorId = 'liftIn' | 'liftOut' | 'office' | 'vault' | 'lift2In' | 'lift2Out';
export interface Hatch { x: number; z: number; /** Way the robot walks out. */ dir: 1 | -1 }
export interface Spawn { type: RobotType; /** Hatch number, or a place to stand and wait. */ hatch?: number; at?: [number, number]; yaw?: number }
/** Starts when this many robots or fewer are still standing and the player has got past `past`. */
export interface Wave { at: number; list: Spawn[]; past?: number }
export interface Room {
  id: RoomId; name: string; cx: number; cz: number; w: number; d: number; h: number;
  hatches: Hatch[]; waves: Wave[]; dinners: Array<[number, number]>; enter: number;
}

const room = (id: RoomId, name: string, cz: number, w: number, d: number, h: number, o: Omit<Room, 'id' | 'name' | 'cx' | 'cz' | 'w' | 'd' | 'h'>): Room => ({ id, name, cx: 0, cz, w, d, h, ...o });
export const LIFT = { w: 2.9, d: 3 }, HALL = { w: 4.4, d: 7 };
export const EYE = 1.58;

export const ROOMS: readonly Room[] = [
  room(0, 'Lobby', 0, 16, 22, 6, {
    hatches: [{ x: 8, z: -2.4, dir: -1 }, { x: -8, z: -8.6, dir: 1 }], enter: 9.4, dinners: [[5.9, -8.4], [-6.6, 5.4]],
    waves: [
      { at: 99, list: [{ type: 'greeter', at: [0.5, 4.2], yaw: 0 }] },
      { at: 0, list: [{ type: 'greeter', hatch: 0 }, { type: 'greeter', at: [-3, -7.6], yaw: 0.4 }] },
      { at: 1, list: [{ type: 'usher', hatch: 1 }, { type: 'greeter', hatch: 0 }] },
      { at: 2, list: [{ type: 'usher', hatch: 0 }, { type: 'greeter', hatch: 1 }, { type: 'greeter', hatch: 0 }] },
      { at: 2, list: [{ type: 'bouncer', hatch: 1 }, { type: 'usher', hatch: 0 }] },
    ],
  }),
  room(1, 'Offices', -26, 20, 24, 3.9, {
    hatches: [{ x: 10, z: -25.4, dir: -1 }, { x: -10, z: -25, dir: 1 }], enter: -12.5, dinners: [[7.9, -35.2], [-8.8, -15.4], [-7.6, -36.4]],
    waves: [
      { at: 99, list: [{ type: 'greeter', at: [0.9, -22], yaw: 0 }, { type: 'usher', at: [-3.1, -28.6], yaw: 0.2 }] },
      { at: 1, list: [{ type: 'bouncer', at: [2.6, -35.6], yaw: 0 }, { type: 'greeter', hatch: 0 }, { type: 'greeter', hatch: 1 }] },
      { at: 2, list: [{ type: 'usher', hatch: 1 }, { type: 'usher', hatch: 0 }, { type: 'greeter', hatch: 1 }] },
      { at: 2, list: [{ type: 'greeter', hatch: 0 }, { type: 'greeter', hatch: 1 }, { type: 'greeter', hatch: 0 }, { type: 'usher', hatch: 1 }] },
      { at: 3, list: [{ type: 'bouncer', hatch: 1 }, { type: 'bouncer', hatch: 0 }, { type: 'usher', hatch: 0 }] },
    ],
  }),
  room(2, 'Security', -56, 18, 22, 5.2, {
    hatches: [{ x: 9, z: -54.2, dir: -1 }, { x: -9, z: -54.2, dir: 1 }], enter: -43.6, dinners: [[-7.9, -47], [7.9, -50.6], [0.2, -51.4]],
    waves: [{ at: 1, past: -50.6, list: [{ type: 'greeter', hatch: 0 }] }, { at: 1, past: -54.4, list: [{ type: 'greeter', hatch: 1 }] }],
  }),
  room(3, 'Penthouse', -82, 24, 24, 7, {
    hatches: [{ x: 12, z: -74, dir: -1 }, { x: -12, z: -74, dir: 1 }], enter: -68.6, dinners: [[-9.6, -71.6], [9.6, -71.6], [-10.4, -87.6], [10.4, -87.6]], waves: [{ at: 99, list: [{ type: 'boss', at: [0, -85.5], yaw: 0 }] }],
  }),
];
export const roomEnds = (r: Room): { near: number; far: number } => ({ near: r.cz + r.d / 2, far: r.cz - r.d / 2 });

// ---- furniture, shared with the dressers ----
export const LOBBY_ROPES = [-1, 1].flatMap((k) => [4.6, 7].map((z) => ({ x: k * 2.05, z0: z, z1: z + 2.2 })));
export const LOBBY_COLUMNS = [-4.9, 4.9].flatMap((x) => [-7, -2.4, 2.4, 7].map((z) => [x, z] as const));
export const RECEPTION = Array.from({ length: 9 }, (_, i) => { const a = -0.72 + i * 0.18; return { a, x: Math.sin(a) * 4.4, z: -10 + Math.cos(a) * 4.4 }; });
export const LOBBY_SOFAS = [0, 4.7].map((z) => [6.3, z] as const);
/** Desk islands: two desks wide, back to back, with a partition down the middle. */
export const ISLANDS = [{ x: -5.3, z: -19.4 }, { x: 5.4, z: -19 }, { x: 0.2, z: -26 }, { x: 5.9, z: -31.6 }] as const;
export const ISLAND = { w: 3.3, d: 1.64, desk: 0.76, screen: 1.34 };
export const MEETING = { x0: -10, x1: -3.9, z0: -38, z1: -30.6, door: [-5.9, -4.5] as const };
export const OFFICE_PLANTS = [[-9.3, -14.7, 1.1], [9.1, -14.8, 1.2], [3.3, -22.6, 1], [-3.2, -30.2, 1.1], [9.2, -36.4, 1.1]] as const;
/** Filing cabinets: x, z, how many in the row. Rows against a side wall run along z. */
export const CABINETS = [[-9.55, -17.9, 2], [9.5, -33.2, 3], [6.9, -37.55, 2]] as const;
/** Security room cover: [x, z, width]. */
export const COVER: ReadonlyArray<readonly [number, number, number]> = [[-3.6, -49.2, 2.8], [4.1, -49.2, 2.6], [0.2, -52.7, 2.8], [-6.9, -52.6, 2], [6.9, -52.6, 2], [-3.7, -56.2, 2.6], [3.9, -56.2, 2.6], [0, -58.6, 1.6]];
export const COVER_H = 1.5;
export const TURRET = { x: 0, z: -62 };
/** Where the operator has his lasagna, if somebody has made him one. */
export const SLEEPER = { x: -3.8, z: -61.4 };
export const SLEEPER_SOLID: Box = { x0: -4.6, x1: -3, z0: -62.4, z1: -60.5, h: 1.2 };
export const STAGE = { z: -90.8, w: 13 };
export const PILLARS: ReadonlyArray<readonly [number, number]> = [[-5.6, -78], [5.6, -78], [-5.6, -86], [5.6, -86]];

// ---- things that break ----
const PROP: Record<PropKind, { r: number; h: number; hp: number; solid: boolean }> = {
  vase: { r: 0.26, h: 0.95, hp: 1, solid: false }, monitor: { r: 0.27, h: 0.48, hp: 1, solid: false }, lamp: { r: 0.17, h: 0.5, hp: 1, solid: false }, boxes: { r: 0.4, h: 1, hp: 1, solid: true }, cooler: { r: 0.26, h: 1.35, hp: 2, solid: true },
  printer: { r: 0.46, h: 1.1, hp: 3, solid: true }, bust: { r: 0.3, h: 1.6, hp: 2, solid: true }, cake: { r: 0.42, h: 1.25, hp: 2, solid: true }, pillar: { r: 0.85, h: 4, hp: 999, solid: true }, pot: { r: 0.3, h: 1, hp: 1, solid: false },
};
const put = (r: RoomId, kind: PropKind, x: number, z: number, y = 0, yaw = 0): Prop => ({ kind, x, y, z, yaw, room: r, ...PROP[kind] });
export const PROPS: readonly Prop[] = [
  // lobby
  put(0, 'bust', -6.9, 2.4, 0, 1.57), put(0, 'bust', -6.9, -2.4, 0, 1.57), put(0, 'vase', -3.5, 8.6), put(0, 'vase', 3.5, 8.6), put(0, 'vase', -2.9, 1.6), put(0, 'vase', 2.9, 1.6), put(0, 'vase', -4.9, -4.7), put(0, 'vase', 4.9, -4.7),
  put(0, 'boxes', 7, -5.6, 0, 0.3), put(0, 'boxes', 7.1, -6.6, 0, -0.2), put(0, 'lamp', -1.9, -5.95, 1.14), put(0, 'lamp', 1.9, -5.95, 1.14), put(0, 'monitor', -0.8, -5.7, 1.14, 3.14), put(0, 'cake', 6.3, 7.6),
  // offices
  ...ISLANDS.flatMap(({ x, z }, i) => [-1, 1].flatMap((s) => [-1, 1].map((k) => put(1, 'monitor', x + s * 0.78, z + k * 0.34, ISLAND.desk + 0.03, (k > 0 ? 0 : Math.PI) + ((i * 3 + s + k) % 3) * 0.12)))),
  ...ISLANDS.map(({ x, z }) => put(1, 'lamp', x + 1.42, z + 0.42, ISLAND.desk + 0.03)), ...ISLANDS.map(({ x, z }) => put(1, 'lamp', x - 1.42, z - 0.42, ISLAND.desk + 0.03)),
  put(1, 'printer', 9.35, -22.2, 0, -Math.PI / 2), put(1, 'printer', 9.35, -28.3, 0, -Math.PI / 2), put(1, 'cooler', -9.5, -22.2, 0, Math.PI / 2), put(1, 'boxes', 9.2, -29.9, 0, 0.3), put(1, 'boxes', 8.2, -36.9, 0, -0.3), put(1, 'boxes', -2.9, -37, 0, 0.2), put(1, 'cooler', 3.7, -37.5),
  put(1, 'vase', -3.1, -15), put(1, 'vase', 3.1, -15), put(1, 'bust', -9.3, -28.2, 0, 1.57), put(1, 'cake', -6.9, -34.2, 0.78),
  // security
  put(2, 'monitor', -8.3, -49, 1, 1.57), put(2, 'monitor', -8.3, -50.2, 1, 1.57), put(2, 'monitor', 8.3, -48, 1, -1.57), put(2, 'boxes', -8.1, -58.4, 0, 0.3), put(2, 'boxes', 8.1, -58.6, 0, 0.1), put(2, 'boxes', 7.2, -59.3, 0, 0.5), put(2, 'cooler', -8.5, -61.5, 0, 1.57), put(2, 'lamp', -3.6, -49.2, COVER_H), put(2, 'boxes', -7.6, -65.9, 0, -0.3),
  put(2, 'cake', 3.3, -65.6),
  // penthouse
  ...PILLARS.map(([x, z]) => put(3, 'pillar', x, z)), put(3, 'bust', -11, -78.4, 0, 1.57), put(3, 'bust', 11, -78.4, 0, -1.57), put(3, 'bust', -11, -84.6, 0, 1.57), put(3, 'bust', 11, -84.6, 0, -1.57), put(3, 'vase', -2.9, -71), put(3, 'vase', 2.9, -71), put(3, 'cake', -8.6, -90.2), put(3, 'cake', 8.6, -90.2), put(3, 'vase', -7.6, -71.2), put(3, 'vase', 7.6, -71.2), put(3, 'cake', -11, -75.6), put(3, 'cake', 11, -75.6),
];

// ---- solids ----
const box = (cx: number, cz: number, w: number, d: number, h: number): Box => ({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, h });
/** Cupboards the robots come out of. */
const booths = ROOMS.flatMap((r) => r.hatches.map((q) => box(q.x + q.dir * 0.56, q.z, 1.16, 1.84, 2.3)));
const T = 1.2;
/** Four walls with gaps in the two ends. */
const shell = (r: Room, gapNear: number, gapFar: number): Box[] => {
  const { near, far } = roomEnds(r), W = r.w / 2, out = [box(-W - T / 2, r.cz, T, r.d + 2 * T, 9), box(W + T / 2, r.cz, T, r.d + 2 * T, 9)];
  for (const [z, gap] of [[near + T / 2, gapNear], [far - T / 2, gapFar]]) { const g = gap / 2, w = W + T - g; if (!gap) out.push(box(0, z, r.w + 2 * T, T, 9)); else out.push(box(-g - w / 2, z, w, T, 9), box(g + w / 2, z, w, T, 9)); }
  return out;
};
/** Side walls of a lift or corridor between two rooms. */
const passage = (z0: number, z1: number, w: number): Box[] => [box(-w / 2 - T / 2, (z0 + z1) / 2, T, Math.abs(z1 - z0), 9), box(w / 2 + T / 2, (z0 + z1) / 2, T, Math.abs(z1 - z0), 9)];
export const DOOR_W = 2.5;
export const DOORS: Record<DoorId, { z: number; w: number }> = {
  liftIn: { z: -11.05, w: DOOR_W }, liftOut: { z: -13.95, w: DOOR_W }, office: { z: -38.05, w: DOOR_W }, vault: { z: -44.95, w: 3 }, lift2In: { z: -67.05, w: DOOR_W }, lift2Out: { z: -69.95, w: DOOR_W },
};
const M = MEETING;
export const SOLIDS: readonly Box[] = [
  ...shell(ROOMS[0], 0, DOOR_W), ...passage(-11, -14, LIFT.w), ...shell(ROOMS[1], DOOR_W, DOOR_W), ...passage(-38, -45, HALL.w), ...shell(ROOMS[2], 3, DOOR_W), ...passage(-67, -70, LIFT.w), ...shell(ROOMS[3], DOOR_W, 0),
  ...booths,
  // lobby
  ...LOBBY_COLUMNS.map(([x, z]) => box(x, z, 0.75, 0.75, 6)), ...RECEPTION.map((q) => box(q.x, q.z, 0.94, 0.9, 1.14)), box(0, 0.3, 2.6, 2.6, 1.16), ...LOBBY_SOFAS.map(([x, z]) => box(x + 0.1, z, 1.15, 2.5, 0.9)),
  ...LOBBY_ROPES.map((r) => box(r.x, (r.z0 + r.z1) / 2, 0.24, r.z1 - r.z0 + 0.2, 0.95)), ...([[-6.9, -9.9], [6.9, -9.9], [-6.9, 9.8], [6.9, 9.8], [-3.2, -9.9], [3.2, -9.9]] as const).map(([x, z]) => box(x, z, 0.72, 0.72, 1)),
  // offices
  ...ISLANDS.flatMap(({ x, z }) => [box(x, z, ISLAND.w, ISLAND.d, ISLAND.desk), box(x, z, ISLAND.w, 0.1, ISLAND.screen)]),
  box(M.x1, (M.z0 + M.z1) / 2, 0.14, M.z1 - M.z0, 3.9), box((M.x0 + M.door[0]) / 2, M.z1, M.door[0] - M.x0, 0.14, 3.9), box((M.x1 + M.door[1]) / 2, M.z1, M.x1 - M.door[1], 0.14, 3.9), box(-6.9, -34.2, 2.6, 1.3, 0.78),
  ...OFFICE_PLANTS.map(([x, z, k]) => box(x, z, 0.55 * k, 0.55 * k, 1)), ...CABINETS.flatMap(([x, z, n]) => Array.from({ length: n }, (_, i) => box(Math.abs(x) > 9 ? x : x + i * 0.56, Math.abs(x) > 9 ? z + i * 0.56 : z, 0.54, 0.54, 1.15))),
  // security
  ...COVER.map(([x, z, w]) => box(x, z, w, 0.9, COVER_H)), box(-8.6, -49.6, 0.8, 3.4, 1), box(8.6, -47.9, 0.8, 2.6, 1), box(TURRET.x, TURRET.z - 0.2, 2.9, 2.7, 1.3), box(-5.2, -66.15, 4.6, 0.7, 1), box(5.2, -66.15, 4.6, 0.7, 1),
  // penthouse
  box(0, -92.6, 24, 3.4, 0.7), ...[-1, 1].flatMap((k) => [box(k * 11, -90.45, 0.75, 0.75, 7), box(k * 4.2, -70.7, 0.72, 0.72, 1), box(k * 11, -81.4, 1.15, 2.85, 0.9)]),
];
export const PROP_SOLIDS: readonly Box[] = PROPS.flatMap((p, i) => (p.solid ? [{ ...box(p.x, p.z, p.r * 1.8, p.r * 1.8, p.y + p.h), prop: i }] : []));
export const DOOR_SOLIDS: readonly Box[] = (Object.entries(DOORS) as Array<[DoorId, { z: number; w: number }]>).map(([door, d]) => ({ ...box(0, d.z, d.w + 0.4, 0.3, 9), door }));
