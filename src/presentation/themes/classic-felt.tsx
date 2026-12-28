import { StyleSheet, View } from 'react-native';
import { colors, radii, shadows } from '../theme';
import { softCardShadow } from './card-shadow';
import { GREETING_FONT, GREETING_FONT_ASSETS } from './greeting-font';
import { SYSTEM_CARD_LABEL_WIDTHS, SYSTEM_FONTS } from './system-fonts';
import type { Theme } from './theme-types';

function FeltBackground() {
  return (
    <View
      pointerEvents="none"
      testID="theme-background-classic-felt"
      style={[StyleSheet.absoluteFill, styles.felt]}
    />
  );
}

const styles = StyleSheet.create({ felt: { backgroundColor: colors.felt } });

const cardShadow = softCardShadow('rgba(0, 0, 0, 0.32)');
const onFelt = (alpha: number) => `rgba(255, 255, 255, ${alpha})`;

/** Classic Felt: green felt, cream word cards, yellow category cards, blue backs. */
export const classicFeltTheme: Theme = {
  id: 'classic-felt',
  colors: {
    screen: colors.felt,
    burst: [colors.gold, colors.textOnDark, colors.success, colors.danger],
    cardFace: colors.cardFace,
    cardFaceBorder: colors.cardFaceMuted,
    cardFaceLine: 'rgba(28, 28, 28, 0.25)',
    cardText: colors.text,
    categoryCard: colors.categoryCard,
    categoryCardBorder: colors.categoryCardMuted,
    categoryCardLine: 'rgba(28, 28, 28, 0.25)',
    categoryText: colors.text,
    categoryKicker: '#4A4A4A',
    cardBack: colors.cardBack,
    cardBackPattern: colors.cardBackPattern,
    selection: '#123B6B',
    categorySelection: '#123B6B',
    landedGlow: colors.gold,
    wordCountPill: colors.gold,
    wordCountText: colors.text,
    lockedCard: '#1F2937',
    lockedCardBorder: '#4B5563',
    lockPill: '#374151',
    lockPillText: '#F9FAFB',
    lockMarkBackdrop: 'rgba(0, 0, 0, 0.5)',
    emptySlotFill: 'rgba(0, 0, 0, 0.10)',
    emptySlotBorder: onFelt(0.6),
    emptySlotMark: onFelt(0.7),
    headerBar: colors.feltDark,
    headerBarBorder: onFelt(0.12),
    headerPill: 'transparent',
    headerPillBorder: 'transparent',
    headerText: colors.textOnDark,
    headerSubtext: onFelt(0.68),
    iconButton: onFelt(0.1),
    iconButtonBorder: 'transparent',
    iconButtonText: colors.textOnDark,
    movesBadge: colors.gold,
    movesBadgeBorder: 'transparent',
    movesBadgeText: colors.text,
    movesBadgeLabel: colors.text,
    movesBadgeLow: '#C0392B',
    movesBadgeLowBorder: 'transparent',
    movesBadgeLowText: colors.textOnDark,
    movesBadgeLowLabel: colors.textOnDark,
    countBadge: colors.feltDark,
    countBadgeBorder: onFelt(0.25),
    countBadgeText: colors.textOnDark,
    actionBar: colors.feltDark,
    actionBarBorder: onFelt(0.12),
    actionPill: onFelt(0.14),
    actionPillBorder: 'transparent',
    actionPillPressed: onFelt(0.24),
    actionPillText: colors.textOnDark,
    textOnBackground: colors.textOnDark,
    textOnBackgroundMuted: onFelt(0.9),
    textOnBackgroundFaint: onFelt(0.55),
    panel: onFelt(0.09),
    panelBorder: onFelt(0.12),
    panelStrong: onFelt(0.16),
    panelHighlight: 'rgba(46, 125, 50, 0.9)',
    panelHighlightBorder: onFelt(0.28),
    dangerPanel: 'rgba(192, 57, 43, 0.18)',
    successPanel: 'rgba(46, 125, 50, 0.9)',
    divider: onFelt(0.12),
    dialog: colors.feltDark,
    dialogBorder: onFelt(0.16),
    dialogText: colors.textOnDark,
    dialogTextMuted: onFelt(0.78),
    overlay: colors.overlay,
    buttonPrimary: colors.gold,
    buttonPrimaryText: colors.text,
    buttonSecondary: onFelt(0.12),
    buttonSecondaryBorder: onFelt(0.2),
    buttonSecondaryText: colors.textOnDark,
    danger: colors.danger,
    dangerText: colors.textOnDark,
    success: colors.success,
    accent: colors.gold,
    accentOnBackground: colors.gold,
    titleOnBackground: colors.gold,
    greetingOnBackground: colors.textOnDark,
    backgroundButton: 'transparent',
    banner: 'rgba(0, 0, 0, 0.55)',
    bannerText: colors.textOnDark,
    celebration: 'rgba(21, 81, 51, 0.94)',
    celebrationText: colors.textOnDark,
    shadow: colors.black,
  },
  locks: { red: '#E5484D', orange: '#F59E0B', violet: '#9B6BE0', white: '#F8FAFC' },
  fonts: { ...SYSTEM_FONTS, ...GREETING_FONT },
  fontAssets: GREETING_FONT_ASSETS,
  fallbackFonts: SYSTEM_FONTS,
  cardLabelWidths: SYSTEM_CARD_LABEL_WIDTHS,
  radii: { ...radii, cardRatio: 0.12 },
  shadows: {
    card: cardShadow,
    cardBack: cardShadow,
    categoryCard: cardShadow,
    floating: shadows.floating,
    button: {},
    headerPill: {},
    movesBadge: {},
    movesBadgeLow: {},
  },
  backgroundTextShadow: {},
  greetingTextShadow: {},
  titleTextShadow: {},
  statusBar: 'light',
  Background: FeltBackground,
};
