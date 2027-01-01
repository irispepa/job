import type { Scene, PerspectiveCamera, OrthographicCamera } from 'three';
import type { Stage } from './stage';
import type { Input } from './input';
import type { Feel } from './feel';
import type { Audio } from '../audio/audio';
import type { Ui } from '../ui/ui';
import type { LinkView } from '../links/registry';
import type { Tuning } from './tuning';
import type { Save } from './save';
import type { Rng } from './rng';

export const GAME_IDS = ['muscle', 'safecracker', 'lookout', 'insideman', 'driver'] as const;
/** A crew member and their game share one id. */
export type GameId = (typeof GAME_IDS)[number];
export type CrewId = GameId;
export type PlaceId = GameId | 'hideout' | 'finale';

export interface ResultStat { label: string; value: string }

export interface GameResult {
  won: boolean;
  /** Cash earned. Losing should still pay a little. */
  cash: number;
  /** Big headline, e.g. "Tower flattened". Six words or fewer. */
  headline: string;
  /** The gag under it. Twelve words or fewer. */
  quip: string;
  /** Up to four short stats. */
  stats: ResultStat[];
  /** 0 to 3 stars, for bragging only. */
  stars?: number;
}

/** Everything a game is allowed to touch. Games never import each other. */
export interface GameContext {
  readonly stage: Stage;
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  readonly input: Input;
  readonly feel: Feel;
  readonly audio: Audio;
  readonly ui: Ui;
  readonly links: LinkView;
  readonly tuning: Tuning;
  readonly save: Save;
  readonly rng: Rng;
  /** Swap the camera used for rendering (e.g. orthographic puzzle). */
  useCamera(camera: PerspectiveCamera | OrthographicCamera): void;
  /** End the run. The shell saves, shows the result screen and offers retry. */
  finish(result: GameResult): void;
  goTo(place: PlaceId): void;
  /** Report load progress, 0 to 1. */
  progress(fraction: number): void;
}

/**
 * The one interface behind every game, the hideout and the Final Job.
 * `update` runs at a fixed 60 Hz and is skipped during a hit freeze; `always` runs every step regardless.
 */
export interface GameModule {
  mount(ctx: GameContext): Promise<void> | void;
  update(dt: number): void;
  always?(dt: number): void;
  pause?(): void;
  resume?(): void;
  unmount(): void;
  /** Test-build hooks: jump to moments, run the bot, read state. */
  debug?: Record<string, (...args: never[]) => unknown>;
}

export type GameFactory = () => GameModule;
