// Joud's official palette (JOUD_BRANDING_2026.ai p.9, docs/joud-brand.md). Items are painted only
// with these ten swatches, stored by index, so a bird can't carry any other colour.

export const PALETTE = [
  '#F5EEE7', // 0 cream
  '#EDCAB2', // 1 peach
  '#F8EA9B', // 2 yellow
  '#C45435', // 3 red
  '#D18C62', // 4 orange
  '#6E3219', // 5 brown
  '#BA7984', // 6 rose
  '#709BE3', // 7 blue
  '#648A64', // 8 green
  '#33582F', // 9 dark green
] as const;

export const SWATCH = {
  cream: 0,
  peach: 1,
  yellow: 2,
  red: 3,
  orange: 4,
  brown: 5,
  rose: 6,
  blue: 7,
  green: 8,
  darkGreen: 9,
} as const;

export function isSwatch(c: unknown): c is number {
  return typeof c === 'number' && Number.isInteger(c) && c >= 0 && c < PALETTE.length;
}

/** One swatch per college for the cap's tassel and the college badge (Amr, 5 Dec 2026). */
export const COLLEGE_SWATCH: Readonly<Record<string, number>> = {
  BUS: SWATCH.blue,
  ENG: SWATCH.red,
  LAW: SWATCH.darkGreen,
};
