import type { GameId } from './types';

/** Order on the board. Each one helps the next, so this is also the suggested route. Digits read 1-2-0-2-7. */
export const ORDER: readonly GameId[] = ['muscle', 'safecracker', 'driver', 'lookout', 'insideman'];
export const COMBINATION = '12027';
export const DIGITS = Object.fromEntries(ORDER.map((id, i) => [id, COMBINATION[i]])) as Record<GameId, string>;
