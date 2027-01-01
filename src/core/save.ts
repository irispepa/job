import { GAME_IDS, type CrewId, type GameId } from './types';
import { LINK_IDS, type LinkId } from '../links/links';

export const SAVE_VERSION = 1;
const KEY = 'the-job.save';

export interface Settings { sound: number; music: number; look: number; /** Camera shake and kick, 0 to 1. */ shake: number }
export interface Worn { outfit: string; hat: string | null }

export interface SaveData {
  version: number;
  won: Record<GameId, boolean>;
  plays: Record<GameId, number>;
  losses: Record<GameId, number>;
  best: Record<GameId, number>;
  favors: LinkId[];
  /** Links whose call-out the player has already seen. */
  seen: string[];
  cash: number;
  earned: number;
  owned: string[];
  worn: Record<CrewId, Worn>;
  settings: Settings;
  last: { game: GameId; won: boolean } | null;
  /** Set when the player jumped from one game to another for help. */
  returnTo: GameId | null;
  /** The helper's game that the trip is for. Winning it is what leads back. */
  tripTo: GameId | null;
  /** Earlier stops of a help trip that led to another help trip. */
  trail: GameId[];
  finaleDone: boolean;
  /** Small per-game progress that must survive a reload, such as puzzles solved. */
  notes: Record<string, number>;
}

/** People who ask their phone for less motion get less of ours. */
const calm = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const each = <T>(make: () => T): Record<GameId, T> => Object.fromEntries(GAME_IDS.map((id) => [id, make()])) as Record<GameId, T>;

export const freshSave = (): SaveData => ({
  version: SAVE_VERSION,
  won: each(() => false), plays: each(() => 0), losses: each(() => 0), best: each(() => 0),
  favors: [], seen: [], cash: 0, earned: 0, owned: [],
  worn: each(() => ({ outfit: 'default', hat: null })),
  settings: { sound: 0.9, music: 0.6, look: 1, shake: calm() ? 0.25 : 1 },
  last: null, returnTo: null, tripTo: null, trail: [], finaleDone: false, notes: {},
});

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Overlay stored values onto a fresh save, keeping only values whose type still matches. */
function overlay<T>(base: T, stored: unknown, open = false): T {
  if (Array.isArray(base)) return (Array.isArray(stored) ? stored : base) as T;
  if (isObject(base)) {
    if (!isObject(stored)) return base;
    const out: Record<string, unknown> = { ...base };
    for (const k of Object.keys(base)) if (k in stored) out[k] = overlay(base[k], stored[k], k === 'notes');
    if (open) for (const k of Object.keys(stored)) if (typeof stored[k] === 'number') out[k] = stored[k];
    return out as T;
  }
  if (base === null) return (stored ?? null) as T;
  if (typeof base === 'number') return (Number.isFinite(stored) ? stored : base) as T;
  return (typeof stored === typeof base ? stored : base) as T;
}

/** Reads any stored text into a valid save. Bad or foreign data gives a fresh one rather than a crash. */
export function parseSave(text: string | null): SaveData {
  const fresh = freshSave();
  if (!text) return fresh;
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return fresh; }
  if (!isObject(raw) || typeof raw.version !== 'number' || raw.version > SAVE_VERSION) return fresh;
  const d = overlay(fresh, raw);
  d.version = SAVE_VERSION;
  d.favors = d.favors.filter((f) => LINK_IDS.includes(f));
  const isGame = (g: unknown): g is GameId => (GAME_IDS as readonly unknown[]).includes(g); if (!isGame(d.returnTo)) d.returnTo = null; if (!isGame(d.tripTo)) d.tripTo = null; d.trail = d.trail.filter(isGame); d.owned = d.owned.filter((x) => typeof x === 'string'); d.seen = d.seen.filter((x) => typeof x === 'string');
  const notes = isObject(raw.notes) ? raw.notes : {};
  for (const [k, v] of Object.entries(notes)) if (typeof v === 'number' && Number.isFinite(v)) d.notes[k] = v;
  if (d.last && !(isObject(d.last) && GAME_IDS.includes(d.last.game))) d.last = null;
  for (const id of GAME_IDS) {
    const w = d.worn[id];
    if (typeof w.outfit !== 'string') w.outfit = 'default';
    if (w.hat !== null && typeof w.hat !== 'string') w.hat = null;
  }
  return d;
}

export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export class Save {
  data: SaveData;
  private listeners = new Set<() => void>();
  constructor(private readonly store: Store | null) {
    let text: string | null = null;
    try { text = store?.getItem(KEY) ?? null; } catch { /* private mode */ }
    this.data = parseSave(text);
  }
  write(): void {
    try { this.store?.setItem(KEY, JSON.stringify(this.data)); } catch { /* storage full or blocked; keep playing */ }
    for (const l of this.listeners) l();
  }
  change(fn: (d: SaveData) => void): void { fn(this.data); this.write(); }
  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  reset(): void { const s = this.data.settings; this.data = { ...freshSave(), settings: s }; this.write(); }

  get wins(): number { return GAME_IDS.filter((id) => this.data.won[id]).length; }
  get allWon(): boolean { return this.wins === GAME_IDS.length; }
  hasSeen(key: string): boolean { return this.data.seen.includes(key); }
  markSeen(key: string): void { if (!this.hasSeen(key)) this.change((d) => d.seen.push(key)); }
}
