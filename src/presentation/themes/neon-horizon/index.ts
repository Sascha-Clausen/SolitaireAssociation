import type { BoxShadowValue, ViewStyle } from 'react-native';
import { softCardShadow, softShadow } from '../card-shadow';
import { NUNITO_CARD_LABEL_WIDTHS, NUNITO_FONT_ASSETS, NUNITO_FONTS } from '../nunito';
import { SYSTEM_FONTS } from '../system-fonts';
import type { Theme } from '../theme-types';
import { NeonHorizonBackground } from './neon-horizon-background';
import { palette, withAlpha } from './palette';

/** An even glow around a control, or along the inside of a card's edge (`inset`). */
const glowValue = (color: string, blurRadius: number, inset = false): BoxShadowValue => ({
  offsetX: 0,
  offsetY: 0,
  blurRadius,
  color,
  inset,
});

const glow = (color: string, blurRadius: number): ViewStyle => ({
  boxShadow: [glowValue(color, blurRadius)],
});

/** Darker than in the other themes, because the night floor is dark too. */
const cardShade = 'rgba(2, 6, 43, 0.48)';

/**
 * Neon Horizon: a night sky over a glowing grid floor, violet controls with cyan edges, icy
 * lavender word cards, saturated orchid category cards, violet card backs and Nunito type. The word
 * cards are calm, so the category cards stand out at a glance.
 */
export const neonHorizonTheme: Theme = {
  id: 'neon-horizon',
  colors: {
    screen: '#080C52',
    burst: [palette.electricCyan, palette.softViolet, '#C2185B', palette.white],
    cardFace: palette.icyLavender,
    cardFaceBorder: palette.mutedLavender,
    cardFaceLine: withAlpha(palette.deepInk, 0.25),
    cardText: palette.deepInk,
    categoryCard: palette.electricOrchid,
    categoryCardBorder: palette.softPink,
    categoryCardLine: withAlpha(palette.deepPlum, 0.25),
    categoryText: palette.deepPlum,
    categoryKicker: palette.deepPlum,
    cardBack: palette.nebulaViolet,
    cardBackPattern: palette.electricCyan,
    // Reads on the icy cards, where hot pink is too pale, and on the dark floor.
    selection: palette.magenta,
    // Magenta sinks into orchid, and no one color reads on both cards.
    categorySelection: palette.white,
    landedGlow: palette.electricCyan,
    wordCountPill: palette.softPink,
    wordCountText: palette.deepPlum,
    lockedCard: palette.midnightIndigo,
    lockedCardBorder: palette.softViolet,
    lockPill: palette.brightViolet,
    lockPillText: palette.white,
    lockMarkBackdrop: 'rgba(5, 11, 58, 0.7)',
    emptySlotFill: withAlpha(palette.midnightIndigo, 0.65),
    emptySlotBorder: palette.electricCyan,
    emptySlotMark: palette.electricCyan,
    headerBar: 'transparent',
    headerBarBorder: 'transparent',
    headerPill: palette.nebulaViolet,
    headerPillBorder: palette.electricCyan,
    headerText: palette.white,
    headerSubtext: palette.dreamLavender,
    iconButton: palette.nebulaViolet,
    iconButtonBorder: palette.electricCyan,
    iconButtonText: palette.white,
    movesBadge: palette.dreamLavender,
    movesBadgeBorder: palette.paleLavender,
    movesBadgeText: palette.deepInk,
    movesBadgeLabel: palette.deepInk,
    // A lit warning sign: the lavender badge goes dark and its edge glows pink.
    movesBadgeLow: '#1A0226',
    movesBadgeLowBorder: palette.hotPink,
    movesBadgeLowText: palette.white,
    movesBadgeLowLabel: palette.white,
    countBadge: palette.midnightIndigo,
    countBadgeBorder: palette.electricCyan,
    countBadgeText: palette.white,
    actionBar: 'transparent',
    actionBarBorder: 'transparent',
    actionPill: palette.nebulaViolet,
    actionPillBorder: palette.electricCyan,
    actionPillPressed: palette.brightViolet,
    actionPillText: palette.white,
    textOnBackground: palette.white,
    textOnBackgroundMuted: withAlpha(palette.white, 0.9),
    textOnBackgroundFaint: withAlpha(palette.white, 0.75),
    panel: withAlpha(palette.deepInk, 0.88),
    panelBorder: withAlpha(palette.softViolet, 0.7),
    panelStrong: palette.brightViolet,
    panelHighlight: palette.brightViolet,
    panelHighlightBorder: palette.electricCyan,
    dangerPanel: 'rgba(122, 12, 58, 0.88)',
    successPanel: 'rgba(11, 92, 84, 0.92)',
    divider: withAlpha(palette.dreamLavender, 0.2),
    dialog: palette.cosmicPurple,
    dialogBorder: palette.electricCyan,
    dialogText: palette.white,
    dialogTextMuted: withAlpha(palette.white, 0.85),
    overlay: 'rgba(3, 6, 36, 0.65)',
    buttonPrimary: palette.electricCyan,
    buttonPrimaryText: palette.deepInk,
    buttonSecondary: withAlpha(palette.softViolet, 0.25),
    buttonSecondaryBorder: withAlpha(palette.dustyLavender, 0.6),
    buttonSecondaryText: palette.white,
    danger: '#C2185B',
    dangerText: palette.white,
    success: '#0FA36B',
    accent: palette.electricCyan,
    accentOnBackground: '#8CE6FF',
    titleOnBackground: palette.white,
    greetingOnBackground: palette.white,
    backgroundButton: withAlpha(palette.deepInk, 0.88),
    banner: withAlpha(palette.midnightIndigo, 0.92),
    bannerText: palette.white,
    celebration: withAlpha(palette.midnightIndigo, 0.95),
    celebrationText: palette.white,
    shadow: '#02062B',
  },
  locks: { red: '#FF7A8A', orange: '#FF9A1F', violet: '#D0A0FF', white: palette.white },
  fonts: NUNITO_FONTS,
  fontAssets: NUNITO_FONT_ASSETS,
  fallbackFonts: SYSTEM_FONTS,
  cardLabelWidths: NUNITO_CARD_LABEL_WIDTHS,
  radii: { sm: 6, md: 12, lg: 18, xl: 24, pill: 999, cardRatio: 0.14 },
  shadows: {
    card: softCardShadow(cardShade),
    cardBack: {
      boxShadow: [softShadow(cardShade), glowValue(withAlpha(palette.hotPink, 0.45), 8, true)],
    },
    categoryCard: softCardShadow(withAlpha(palette.hotPink, 0.32)),
    floating: {
      shadowColor: '#02062B',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.4,
      shadowRadius: 14,
      elevation: 10,
    },
    button: glow(withAlpha(palette.electricCyan, 0.45), 8),
    headerPill: glow(withAlpha(palette.electricCyan, 0.45), 8),
    movesBadge: glow(withAlpha(palette.dreamLavender, 0.45), 8),
    movesBadgeLow: glow('rgba(255, 45, 135, 1)', 10),
  },
  backgroundTextShadow: {
    textShadowColor: 'rgba(5, 11, 58, 0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  greetingTextShadow: {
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
