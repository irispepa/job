import { Color } from 'three';

/** The whole game's colours. If a colour is not here, it does not belong. */
export const P = {
  ink: '#24142f', plum: '#472048', night: '#1f2a5c', dusk: '#4b4f9e',
  cream: '#fff0d4', paper: '#f3ddb5', dough: '#e0a458', crust: '#a85f2c', cocoa: '#5a3222',
  glaze: '#ff5d9e', blush: '#ffb3cf', rose: '#c9306f',
  mustard: '#ffb520', lemon: '#ffe066', tomato: '#ee4230', rust: '#a83222',
  teal: '#159c93', mint: '#8fe0c2', pine: '#14574f', sky: '#7cc8f2', steel: '#9aa4b8', slate: '#525a73', white: '#fffaf0',
  skinA: '#f2b48c', skinB: '#8d5435', skinC: '#d98e5f', skinD: '#ffcfa8', skinE: '#5f3825',
} as const;
export type PaletteKey = keyof typeof P;

/** Each job has one accent, used for its card, radio frame, results and lighting. */
export const ACCENT = {
  muscle: { main: P.tomato, dark: P.rust, light: '#ffb09a' },
  safecracker: { main: P.mustard, dark: '#b36b00', light: P.lemon },
  lookout: { main: P.teal, dark: P.pine, light: P.mint },
  insideman: { main: P.glaze, dark: P.rose, light: P.blush },
  driver: { main: '#3f6fe0', dark: P.night, light: P.sky },
} as const;

export const col = (c: string | Color): Color => (c instanceof Color ? c : new Color(c));
export const shade = (c: string, amount: number): string => {
  const k = new Color(c); const hsl = { h: 0, s: 0, l: 0 }; k.getHSL(hsl);
  return `#${k.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amount))).getHexString()}`;
};
