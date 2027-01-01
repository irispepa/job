import { COLS, ROWS } from './sim';

/** Shared measurements. One unit is one cell; the face of the mechanism is z = 0 and looks at the player. */
export const BEAM_Z = 0.44;
export const cx = (x: number): number => x - (COLS - 1) / 2;
export const cy = (y: number): number => (ROWS - 1) / 2 - y;
export const cellX = (i: number): number => cx(i % COLS);
export const cellY = (i: number): number => cy(Math.floor(i / COLS));

/**
 * The joke is also the architecture: the chamber a safe stands in, shrunk by K, is exactly the hollow inside that
 * safe. So the camera can fall into the next one and the picture is the same as where it started.
 */
export const K = 0.4;
export const INNER = { x: 0, y: 0, z: -2 };
/** The point that stays still when everything shrinks by K toward INNER. */
export const FIXED_Z = INNER.z / (1 - K);
/** The hollow: width, height. The chamber is this divided by K. */
export const HOLE = { w: 8, h: 5.7 };
export const ROOM = { w: HOLE.w / K, h: HOLE.h / K, back: -6, front: 4.95 };
export const DOOR = { w: 7.86, h: 5.56, thick: 0.5, hinge: -3.93 };
export const RIM = { w: 9, h: 6.7, depth: 4.55 };
/** Spare pieces sit here, one above the other. */
export const TRAY_X = 4.62, TRAY_Y = -0.56, TRAY_STEP = 0.99, TRAY_Z = 0.3, SLOTS = 4;
export const slotY = (k: number): number => TRAY_Y + ((SLOTS - 1) / 2 - k) * TRAY_STEP;
