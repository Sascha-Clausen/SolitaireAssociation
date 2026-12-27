import type { ViewStyle } from 'react-native';
import { NUNITO_CARD_LABEL_WIDTHS, NUNITO_FONT_ASSETS, NUNITO_FONTS } from '../nunito';
import { SYSTEM_FONTS } from '../system-fonts';
import type { Theme } from '../theme-types';
import { MeadowBackground } from './meadow-background';

const navy = '#123B6B';
const blue = '#1F5FA8';
const blueEdge = '#174A86';
const sun = '#FFC928';
const sunEdge = '#E0A000';
const cream = '#FBF6EA';
const ink = '#2A2A2A';
const white = '#FFFFFF';
const glass = (alpha: number) => `rgba(255, 255, 255, ${alpha})`;
const deep = (alpha: number) => `rgba(18, 59, 107, ${alpha})`;

const cardShadow: ViewStyle = {
  shadowColor: '#0B2545',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.22,
  shadowRadius: 4,
  elevation: 4,
};

/**
 * Sunny Meadow: a bright sky over a grass field, deep-blue rounded controls, a sunny moves badge,
 * cream word cards, yellow category cards and Nunito type.
 */
export const sunnyMeadowTheme: Theme = {
  id: 'sunny-meadow',
  colors: {
    screen: '#56B044',
    burst: [sun, blue, '#D9472F', white],
    cardFace: cream,
    cardFaceBorder: '#E6DCC6',
    cardText: ink,
    categoryCard: sun,
    categoryCardBorder: sunEdge,
    categoryText: '#3B2A00',
    categoryKicker: '#5C4300',
    cardBack: '#1E6FD9',
    cardBackPattern: '#5AA0F2',
    selection: navy,
    categorySelection: navy,
    landedGlow: '#FF9F1C',
    wordCountPill: 'transparent',
    wordCountText: '#3B2A00',
    lockedCard: '#1B2A3C',
    lockedCardBorder: '#3E4C5E',
    lockPill: '#3E4C5E',
    lockPillText: '#FFFFFF',
    lockMarkBackdrop: 'rgba(11, 37, 69, 0.6)',
    emptySlotFill: deep(0.6),
    emptySlotBorder: glass(0.9),
    emptySlotMark: white,
    headerBar: 'transparent',
    headerBarBorder: 'transparent',
    headerPill: blue,
    headerPillBorder: blueEdge,
    headerText: white,
    headerSubtext: '#DCE9FF',
    iconButton: blue,
    iconButtonBorder: blueEdge,
    iconButtonText: white,
    movesBadge: sun,
    movesBadgeBorder: sunEdge,
    movesBadgeText: '#3B2A00',
    movesBadgeLabel: '#5C4300',
    movesBadgeLow: '#C0392B',
    movesBadgeLowBorder: sunEdge,
    movesBadgeLowText: white,
    movesBadgeLowLabel: white,
    countBadge: navy,
    countBadgeBorder: glass(0.35),
    countBadgeText: white,
    actionBar: 'transparent',
    actionBarBorder: 'transparent',
    actionPill: '#1E4F7A',
    actionPillBorder: '#163C5E',
    actionPillPressed: '#2A6396',
    actionPillText: white,
    textOnBackground: white,
    textOnBackgroundMuted: glass(0.9),
    textOnBackgroundFaint: glass(0.75),
    panel: deep(0.88),
    panelBorder: glass(0.25),
    panelStrong: deep(0.95),
    panelHighlight: blue,
    panelHighlightBorder: glass(0.5),
    dangerPanel: 'rgba(192, 57, 43, 0.75)',
    successPanel: 'rgba(46, 125, 50, 0.9)',
    divider: glass(0.2),
    dialog: blue,
    dialogBorder: glass(0.25),
    dialogText: white,
    dialogTextMuted: glass(0.85),
    overlay: 'rgba(8, 30, 60, 0.55)',
    buttonPrimary: sun,
    buttonPrimaryText: '#3B2A00',
    buttonSecondary: glass(0.16),
    buttonSecondaryBorder: glass(0.35),
    buttonSecondaryText: white,
    danger: '#D9472F',
    dangerText: white,
    success: '#2E9E46',
    accent: sun,
    accentOnBackground: '#FFF1BF',
    titleOnBackground: '#0A2240',
    greetingOnBackground: '#000000',
    backgroundButton: deep(0.88),
    banner: deep(0.82),
    bannerText: white,
    celebration: deep(0.94),
    celebrationText: white,
    shadow: '#0B2545',
  },
  locks: { red: '#FF7A7A', orange: '#FF8A00', violet: '#C79BFF', white: '#FFFFFF' },
  fonts: NUNITO_FONTS,
  fontAssets: NUNITO_FONT_ASSETS,
  fallbackFonts: SYSTEM_FONTS,
  cardLabelWidths: NUNITO_CARD_LABEL_WIDTHS,
  radii: { sm: 6, md: 12, lg: 18, xl: 24, pill: 999, cardRatio: 0.14 },
  shadows: {
    card: cardShadow,
    cardBack: cardShadow,
    categoryCard: cardShadow,
    floating: {
      shadowColor: '#0B2545',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 14,
      elevation: 10,
    },
    button: {
      shadowColor: '#0B2545',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.3,
      shadowRadius: 3,
      elevation: 4,
    },
    headerPill: {},
    movesBadge: {},
    movesBadgeLow: {},
  },
  backgroundTextShadow: {
    textShadowColor: deep(0.9),
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  greetingTextShadow: {},
  titleTextShadow: {
    textShadowColor: glass(0.6),
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  statusBar: 'light',
  Background: MeadowBackground,
};
