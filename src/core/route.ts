import { ORDER } from './combination';
import type { GameId } from './types';

/** What to do next. The route follows the help, so each win makes the next job easier. */
export const nextJob = (won: Record<GameId, boolean>): GameId | null => ORDER.find((id) => !won[id]) ?? null;
