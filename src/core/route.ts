import { ORDER } from './combination';
import type { GameId } from './types';

/** What to do next. The route follows the help, so each win makes the next job easier. */
export const nextJob = (won: Record<GameId, boolean>): GameId | null => ORDER.find((id) => !won[id]) ?? null;
/** The one thing to suggest: an errand already under way comes first. */
export const suggestion = (d: { won: Record<GameId, boolean>; tripTo: GameId | null }): GameId | null => (d.tripTo && !d.won[d.tripTo] ? d.tripTo : nextJob(d.won));
