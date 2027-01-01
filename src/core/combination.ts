import type { GameId } from './types';

/** Play order on the board; the digits read 1-2-0-2-7. */
export const ORDER: readonly GameId[] = ['muscle', 'safecracker', 'lookout', 'insideman', 'driver'];
export const COMBINATION = '12027';
export const DIGITS = Object.fromEntries(ORDER.map((id, i) => [id, COMBINATION[i]])) as Record<GameId, string>;
