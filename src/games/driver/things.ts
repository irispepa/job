/** Everything you can drive into, and what the law thinks about it. No drawing here. */
export interface ThingSpec {
  /** Radius and height in metres. */
  r: number; h: number;
  /** Solid things bounce the van. Everything else flies. */
  solid?: boolean;
  /** Share of speed lost when it is hit. */
  slow: number;
  /** Metres gained on the law when it is smashed in their way. */
  gain: number;
  /** The offence. */
  law: string;
}
export const THINGS = {
  // loose
  cone: { r: 0.35, h: 0.7, slow: 0, gain: 0.5, law: 'Cone abuse' },
  bin: { r: 0.42, h: 1.1, slow: 0.015, gain: 0.9, law: 'Littering, by the bin' },
  table: { r: 0.95, h: 2.2, slow: 0.02, gain: 1.4, law: 'Leaving without paying' },
  flamingo: { r: 0.3, h: 1.1, slow: 0, gain: 0.7, law: 'Flamingo offences' },
  fruit: { r: 1.15, h: 1.5, slow: 0.03, gain: 1.8, law: 'Rushing a grocer' },
  cake: { r: 0.95, h: 2.3, slow: 0.03, gain: 2.7, law: 'Objecting at a wedding' },
  glass: { r: 1.7, h: 2.1, slow: 0.02, gain: 3.1, law: 'Seeing right through glass' },
  stand: { r: 1.55, h: 2.7, slow: 0.05, gain: 16, law: 'Grand theft doughnut' },
  hydrant: { r: 0.35, h: 0.9, slow: 0.03, gain: 1.8, law: 'Unlicensed water feature' },
  post: { r: 0.45, h: 1.5, slow: 0.03, gain: 1.4, law: 'Express delivery' },
  board: { r: 0.45, h: 1.0, slow: 0, gain: 0.7, law: 'Ignoring a special offer' },
  crate: { r: 0.6, h: 1.0, slow: 0.02, gain: 1.1, law: 'Unboxing in public' },
  barrel: { r: 0.45, h: 1.1, slow: 0.025, gain: 1.1, law: 'Barrel disorder' },
  fish: { r: 0.95, h: 1.4, slow: 0.03, gain: 1.8, law: 'Flying fish' },
  duck: { r: 1.0, h: 2.0, slow: 0, gain: 1.4, law: 'Duck trespass' },
  statue: { r: 0.6, h: 2.2, slow: 0, gain: 1.4, law: 'Toppling a statue' },
  ring: { r: 1.5, h: 3.0, slow: 0.03, gain: 2.2, law: 'Doughnut rolling' },
  sack: { r: 0.6, h: 0.8, slow: 0.02, gain: 1.1, law: 'Spilling sugar' },
  chair: { r: 0.4, h: 1.0, slow: 0, gain: 0.7, law: 'Standing room only' },
  // solid
  fountain: { r: 6.4, h: 4, solid: true, slow: 0, gain: 0, law: 'Touching the fountain' },
  vat: { r: 6, h: 7, solid: true, slow: 0, gain: 0, law: 'Touching the glaze' },
  bus: { r: 1.5, h: 3.4, solid: true, slow: 0, gain: 0, law: 'Boarding without a ticket' },
  skip: { r: 1.5, h: 1.6, solid: true, slow: 0, gain: 0, law: 'Skipping' },
  block: { r: 1.15, h: 1.9, solid: true, slow: 0, gain: 0, law: 'Queue jumping' },
  container: { r: 1.7, h: 2.9, solid: true, slow: 0, gain: 0, law: 'Uncontained behaviour' },
  kiosk: { r: 1.5, h: 3, solid: true, slow: 0, gain: 0, law: 'Reading without buying' },
  // not a collision at all
  ramp: { r: 2.4, h: 1.5, slow: 0, gain: 0, law: 'Operating an aircraft' },
  ped: { r: 0.45, h: 1.5, slow: 0, gain: 0, law: 'Startling a pedestrian' },
} satisfies Record<string, ThingSpec>;
export type Kind = keyof typeof THINGS;
export const spec = (k: Kind): ThingSpec => THINGS[k];

/** Ramp size, shared by rules and picture. */
export const RAMP = { len: 7, half: 2.5, h: 1.55 };
export const CARS = { mini: { len: 1.3, r: 1.05 }, van: { len: 1.7, r: 1.15 }, lorry: { len: 2.4, r: 1.3 }, icecream: { len: 1.8, r: 1.2 } } as const;
export type CarKind = keyof typeof CARS;
export const COPS = ['siren', 'cart', 'limo', 'roller'] as const;
export type CopKind = (typeof COPS)[number];
