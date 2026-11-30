export const colors = {
  felt: '#1E6B45',
  feltDark: '#155133',
  feltLight: '#2B7F55',
  cardFace: '#FFF8E7',
  cardFaceMuted: '#F2E8D0',
  categoryCard: '#F4C542',
  categoryCardMuted: '#D9A91F',
  cardBack: '#1E4F91',
  cardBackPattern: '#3A6FB8',
  gold: '#E8B923',
  text: '#1C1C1C',
  textMuted: '#5A5A5A',
  textOnDark: '#FFFFFF',
  danger: '#C0392B',
  success: '#2E7D32',
  overlay: 'rgba(0, 0, 0, 0.55)',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 20,
  pill: 999,
} as const;

export const typography = {
  title: { fontSize: 28, fontWeight: '700' },
  heading: { fontSize: 20, fontWeight: '700' },
  body: { fontSize: 16, fontWeight: '400' },
  caption: { fontSize: 12, fontWeight: '500' },
  cardWord: { fontSize: 16, fontWeight: '600' },
  cardCategory: { fontSize: 14, fontWeight: '700' },
} as const;

export const shadows = {
  card: {
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3,
  },
  floating: {
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 12,
    elevation: 8,
  },
} as const;

export const gameTheme = {
  colors,
  spacing,
  radii,
  typography,
  shadows,
} as const;

export type GameTheme = typeof gameTheme;
