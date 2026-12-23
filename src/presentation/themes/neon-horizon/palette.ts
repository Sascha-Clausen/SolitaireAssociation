/**
 * The Synthwave Dream palette: a neon environment, orchid category cards and icy word cards. Only the Neon Horizon
 * theme reads it; components read the theme's roles.
 */
export const palette = {
  midnightIndigo: '#11145B',
  cosmicPurple: '#322078',
  deepInk: '#191747',

  electricCyan: '#21D9FF',
  hotPink: '#FF55CE',

  nebulaViolet: '#30266F',
  dreamLavender: '#E9DDFB',
  electricOrchid: '#D957E8',
  deepPlum: '#27103F',
  softPink: '#F3B8FA',
  icyLavender: '#E2E8FF',
  mutedLavender: '#B8B8EC',

  /** Lighter and darker variants of the lavender and the violet, for edges and progress. */
  paleLavender: '#F8F3FF',
  dustyLavender: '#CDB9F3',
  softViolet: '#8F7BE0',
  brightViolet: '#4A3A9C',
  /** The pink that stays readable on the word cards, where hot pink is too pale. */
  magenta: '#CE00A0',
  white: '#FFFFFF',
} as const;

/** A `#RRGGBB` palette color with an alpha. */
export function withAlpha(hex: string, alpha: number): string {
  const channel = (start: number) => parseInt(hex.slice(start, start + 2), 16);
  return `rgba(${channel(1)}, ${channel(3)}, ${channel(5)}, ${alpha})`;
}
