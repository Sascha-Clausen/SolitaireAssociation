import type { ViewStyle } from 'react-native';
import { NUNITO_CARD_LABEL_WIDTHS, NUNITO_FONT_ASSETS, NUNITO_FONTS } from '../nunito';
import { SYSTEM_FONTS } from '../system-fonts';
import type { Theme } from '../theme-types';
import { NeonHorizonBackground } from './neon-horizon-background';

const navy = '#0A1A5C';
const ink = '#0A1445';
const night = '#0A1763';
const royal = '#1A36A8';
const cyan = '#22B8FF';
const blueEdge = '#1E86FF';
const gold = '#FFC107';
const goldEdge = '#FFDB66';
const pink = '#C2185B';
const magenta = '#CE00A0';
const white = '#FFFFFF';
const glass = (alpha: number) => `rgba(255, 255, 255, ${alpha})`;
const deep = (alpha: number) => `rgba(8, 26, 92, ${alpha})`;

/** An even glow around a control, or along the inside of its edge (`inset`). */
const glow = (color: string, blurRadius: number, inset = false): ViewStyle => ({
  boxShadow: [{ offsetX: 0, offsetY: 0, blurRadius, color, inset }],
});

/**
 * Neon Horizon: a night sky over a glowing grid floor, navy controls with neon edges, a gold moves
 * badge, cream word cards, gold category cards, bright blue card backs and Nunito type.
 */
export const neonHorizonTheme: Theme = {
  id: 'neon-horizon',
  colors: {
    screen: '#080C52',
    cardFace: '#FDF0DC',
    cardFaceBorder: '#EBD3C6',
    cardText: navy,
    categoryCard: gold,
    categoryCardBorder: goldEdge,
    categoryText: ink,
    categoryKicker: '#5C4300',
    cardBack: '#0A4FE0',
    cardBackPattern: cyan,
    // Reads on cream and gold cards and on the dark floor, where navy vanishes.
    selection: magenta,
    landedGlow: '#00A8FF',
    wordCountPill: 'transparent',
    wordCountText: ink,
    lockedCard: '#0B1238',
    lockedCardBorder: '#4A6BFF',
    lockPill: '#24358F',
    lockPillText: white,
    lockMarkBackdrop: 'rgba(5, 11, 58, 0.7)',
    emptySlotFill: deep(0.6),
    emptySlotBorder: white,
    emptySlotMark: white,
    headerBar: 'transparent',
    headerBarBorder: 'transparent',
    headerPill: night,
    headerPillBorder: cyan,
    headerText: white,
    headerSubtext: '#C9DBFF',
    iconButton: night,
    iconButtonBorder: blueEdge,
    iconButtonText: white,
    movesBadge: gold,
    movesBadgeBorder: goldEdge,
    movesBadgeText: ink,
    movesBadgeLabel: ink,
    // A lit warning sign: the gold badge goes dark and its edge glows pink.
    movesBadgeLow: '#1A0226',
    movesBadgeLowBorder: '#FF5CAB',
    movesBadgeLowText: white,
    movesBadgeLowLabel: white,
    countBadge: '#081A5C',
    countBadgeBorder: '#3D8BFF',
    countBadgeText: white,
    actionBar: 'transparent',
    actionBarBorder: 'transparent',
    actionPill: night,
    actionPillBorder: blueEdge,
    actionPillPressed: royal,
    actionPillText: white,
    textOnBackground: white,
    textOnBackgroundMuted: glass(0.9),
    textOnBackgroundFaint: glass(0.75),
    panel: deep(0.85),
    panelBorder: 'rgba(61, 139, 255, 0.6)',
    panelStrong: royal,
    panelHighlight: royal,
    panelHighlightBorder: cyan,
    dangerPanel: 'rgba(122, 12, 58, 0.88)',
    successPanel: 'rgba(11, 92, 84, 0.92)',
    divider: glass(0.2),
    dialog: '#0B1A6B',
    dialogBorder: cyan,
    dialogText: white,
    dialogTextMuted: glass(0.85),
    overlay: 'rgba(3, 6, 36, 0.65)',
    buttonPrimary: gold,
    buttonPrimaryText: ink,
    buttonSecondary: 'rgba(61, 139, 255, 0.22)',
    buttonSecondaryBorder: 'rgba(120, 180, 255, 0.6)',
    buttonSecondaryText: white,
    danger: pink,
    dangerText: white,
    success: '#0FA36B',
    accent: gold,
    accentOnBackground: '#8CE6FF',
    titleOnBackground: white,
    backgroundButton: deep(0.85),
    banner: 'rgba(5, 11, 58, 0.88)',
    bannerText: white,
    celebration: 'rgba(8, 20, 84, 0.95)',
    celebrationText: white,
    shadow: '#02062B',
  },
  locks: { red: '#FF7A8A', orange: '#FF9A1F', violet: '#D0A0FF', white },
  fonts: NUNITO_FONTS,
  fontAssets: NUNITO_FONT_ASSETS,
  fallbackFonts: SYSTEM_FONTS,
  cardLabelWidths: NUNITO_CARD_LABEL_WIDTHS,
  radii: { sm: 6, md: 12, lg: 18, xl: 24, pill: 999, cardRatio: 0.14 },
  shadows: {
    card: {
      shadowColor: '#02062B',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.35,
      shadowRadius: 4,
      elevation: 4,
    },
    cardBack: glow('rgba(34, 184, 255, 0.85)', 7, true),
    floating: {
      shadowColor: '#02062B',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.4,
      shadowRadius: 14,
      elevation: 10,
    },
    button: glow('rgba(30, 134, 255, 0.8)', 9),
    headerPill: glow('rgba(34, 184, 255, 0.75)', 12),
    movesBadge: glow('rgba(255, 193, 7, 0.6)', 10),
    movesBadgeLow: glow('rgba(255, 45, 135, 1)', 10),
  },
  backgroundTextShadow: {
    textShadowColor: 'rgba(5, 11, 58, 0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  titleTextShadow: {
    textShadowColor: 'rgba(20, 70, 230, 0.9)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  statusBar: 'light',
  Background: NeonHorizonBackground,
};
