/** Every value the hidden menu can change. Games read these live, each frame. */
export const TUNING_SPEC = {
  lookSensitivity: { label: 'Look sensitivity', min: 0.3, max: 3, value: 1 },
  aimSlowdown: { label: 'Aim slowdown near targets', min: 0, max: 0.9, value: 0.5 },
  moveSpeed: { label: 'Muscle move speed', min: 0.5, max: 2, value: 1 },
  enemyHealth: { label: 'Robot health', min: 0.25, max: 3, value: 1 },
  steering: { label: 'Steering', min: 0.4, max: 2, value: 1 },
  drift: { label: 'Drift', min: 0.4, max: 2, value: 1 },
  vanSpeed: { label: 'Van speed', min: 0.5, max: 1.6, value: 1 },
  kitchenTimers: { label: 'Kitchen timers (higher is easier)', min: 0.5, max: 2.5, value: 1 },
  catchRate: { label: 'Wretch catch rate', min: 0.25, max: 4, value: 1 },
} as const;

export type TuningKey = keyof typeof TUNING_SPEC;
export type Tuning = Record<TuningKey, number>;
const KEY = 'the-job.tuning';

export const defaultTuning = (): Tuning =>
  Object.fromEntries(Object.entries(TUNING_SPEC).map(([k, s]) => [k, s.value])) as Tuning;

export function loadTuning(): Tuning {
  const t = defaultTuning();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
    for (const k of Object.keys(t) as TuningKey[]) {
      const v = raw[k];
      if (typeof v === 'number' && Number.isFinite(v)) t[k] = Math.min(TUNING_SPEC[k].max, Math.max(TUNING_SPEC[k].min, v));
    }
  } catch { /* keep defaults */ }
  return t;
}
export function storeTuning(t: Tuning): void { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* ignore */ } }
