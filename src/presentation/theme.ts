/** The Cozy Felt palette. Words are paper, categories are honey, hidden cards are blueberry. */
export const colors = {
  felt: '#2F6B57',
  feltDark: '#24574A',
  feltLight: '#3A7A64',
  mint: '#CFE3D8',
  paper: '#FFFBF2',
  paperEdge: '#EADFC8',
  paperShadow: '#E2D5BA',
  ink: '#2B2A33',
  honey: '#F6C453',
  honeyEdge: '#E3A42B',
  honeyDeep: '#C98F1F',
  cocoa: '#4A3410',
  cocoaMuted: '#6B4C14',
  blueberry: '#3E4FA3',
  blueberryDot: '#5466BD',
  blueberryDeep: '#2F3E8A',
  coral: '#F49A82',
  coralDeep: '#C4614A',
  coralInk: '#3A1208',
  buttonEdge: '#C9BFA8',
  /** The ring on the selected card; darker than honey so it shows on category cards too. */
  selection: '#E07B00',
  cardFace: '#FFFBF2',
  cardFaceMuted: '#EADFC8',
  categoryCard: '#F6C453',
  categoryCardMuted: '#E3A42B',
  cardBack: '#3E4FA3',
  cardBackPattern: '#5466BD',
  gold: '#F6C453',
  text: '#2B2A33',
  textMuted: '#5B5966',
  textOnDark: '#FFFBF2',
  danger: '#C0392B',
  success: '#2F6B57',
  overlay: 'rgba(0, 0, 0, 0.55)',
  white: '#FFFFFF',
  black: '#000000',
} as const;

/**
 * Font families loaded by the root layout (`fonts.ts`). Each face is its own family, so set
 * `fontFamily` and leave `fontWeight` unset: Android ignores a weight on a custom family.
 */
export const fonts = {
  /** Fredoka 600: category names, level title, buttons. */
  display: 'Fredoka_600SemiBold',
  /** Fredoka 700: numbers on counters. */
  displayBold: 'Fredoka_700Bold',
  /** Nunito 800: words on cards. */
  word: 'Nunito_800ExtraBold',
  /** Nunito 900: tiny caps labels (CATEGORY, MOVES LEFT). */
  label: 'Nunito_900Black',
  /** Nunito 700: body text and captions. */
  body: 'Nunito_700Bold',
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
  title: { fontSize: 28, fontFamily: fonts.display },
  heading: { fontSize: 20, fontFamily: fonts.display },
  body: { fontSize: 16, fontFamily: fonts.body },
  caption: { fontSize: 12, fontFamily: fonts.body },
  cardWord: { fontSize: 16, fontFamily: fonts.word },
  cardCategory: { fontSize: 14, fontFamily: fonts.display },
} as const;

export const shadows = {
  card: {
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 4,
  },
  floating: {
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 12,
    elevation: 8,
  },
} as const;

/** The corner radius of a card this wide: chunky and rounded. */
export function cardRadius(width: number): number {
  return Math.max(6, Math.round(width * 0.15));
}

/**
 * A solid bottom edge in `color`, so a card, counter or button looks raised and pressable. Drawn
 * as a bottom border, which renders the same on Android and iOS.
 */
export function raisedEdge(color: string, depth = 3) {
  return { borderBottomWidth: depth, borderBottomColor: color } as const;
}

export const gameTheme = {
  colors,
  fonts,
  spacing,
  radii,
  typography,
  shadows,
} as const;

export type GameTheme = typeof gameTheme;
