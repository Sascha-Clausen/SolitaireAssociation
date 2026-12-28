import type { ComponentType } from 'react';
import type { TextStyle, ViewStyle } from 'react-native';
import type { LockColor } from '@/domain/entities/lock';
import type { LetterWidths } from '../layout/card-label';

/**
 * Every color a screen or component draws, by role (`docs/ui.md` §6). A theme fills all of them;
 * components never write a color of their own.
 */
export type ThemeColors = {
  /** The plain screen color behind the background art, and the system navigation area. */
  readonly screen: string;
  /** The pieces of the burst when a level is won. */
  readonly burst: readonly string[];
  readonly cardFace: string;
  readonly cardFaceBorder: string;
  /** The fine line around a word card's face, just inside its edge. */
  readonly cardFaceLine: string;
  readonly cardText: string;
  readonly categoryCard: string;
  readonly categoryCardBorder: string;
  /** The same line on a category card. */
  readonly categoryCardLine: string;
  readonly categoryText: string;
  readonly categoryKicker: string;
  readonly cardBack: string;
  readonly cardBackPattern: string;
  /** The ring of the selected word card. */
  readonly selection: string;
  /** The ring of the selected category card, and of a slot that Send back can empty. */
  readonly categorySelection: string;
  /** The ring that flashes on a card that landed on a column. */
  readonly landedGlow: string;
  readonly wordCountPill: string;
  readonly wordCountText: string;
  /** The face and edge of a locked card on top of a column, and the pill that counts its keys. */
  readonly lockedCard: string;
  readonly lockedCardBorder: string;
  readonly lockPill: string;
  readonly lockPillText: string;
  /** Darkens the strip behind the lock or key mark on a face-down card, so every color reads. */
  readonly lockMarkBackdrop: string;
  readonly emptySlotFill: string;
  readonly emptySlotBorder: string;
  readonly emptySlotMark: string;
  /** The header strip across the top of the game screen. */
  readonly headerBar: string;
  readonly headerBarBorder: string;
  /** The pill that groups the level name, the category progress and the moves badge. */
  readonly headerPill: string;
  readonly headerPillBorder: string;
  readonly headerText: string;
  readonly headerSubtext: string;
  /** Round icon buttons: back, menu, settings. */
  readonly iconButton: string;
  readonly iconButtonBorder: string;
  readonly iconButtonText: string;
  readonly movesBadge: string;
  readonly movesBadgeBorder: string;
  readonly movesBadgeText: string;
  readonly movesBadgeLabel: string;
  /** The moves badge when few moves are left. */
  readonly movesBadgeLow: string;
  readonly movesBadgeLowBorder: string;
  readonly movesBadgeLowText: string;
  readonly movesBadgeLowLabel: string;
  /** The "N left" pill on the draw pile. */
  readonly countBadge: string;
  readonly countBadgeBorder: string;
  readonly countBadgeText: string;
  readonly actionBar: string;
  readonly actionBarBorder: string;
  readonly actionPill: string;
  readonly actionPillBorder: string;
  readonly actionPillPressed: string;
  readonly actionPillText: string;
  /** Text drawn straight on the background. */
  readonly textOnBackground: string;
  readonly textOnBackgroundMuted: string;
  readonly textOnBackgroundFaint: string;
  /** Rows and boxes drawn on the background (start screen, options, custom settings). */
  readonly panel: string;
  readonly panelBorder: string;
  readonly panelStrong: string;
  readonly panelHighlight: string;
  readonly panelHighlightBorder: string;
  readonly dangerPanel: string;
  readonly successPanel: string;
  readonly divider: string;
  readonly dialog: string;
  readonly dialogBorder: string;
  readonly dialogText: string;
  readonly dialogTextMuted: string;
  readonly overlay: string;
  readonly buttonPrimary: string;
  readonly buttonPrimaryText: string;
  readonly buttonSecondary: string;
  readonly buttonSecondaryBorder: string;
  readonly buttonSecondaryText: string;
  readonly danger: string;
  readonly dangerText: string;
  readonly success: string;
  readonly accent: string;
  /** The accent for text drawn straight on the background art (eyebrows, section titles, Back). */
  readonly accentOnBackground: string;
  /** The app's name on the start screen, drawn straight on the background art, clouds included. */
  readonly titleOnBackground: string;
  /** The Settings screen's greeting, drawn straight on the background art, clouds included. */
  readonly greetingOnBackground: string;
  /** The fill of an outlined button drawn straight on the background art. */
  readonly backgroundButton: string;
  readonly banner: string;
  readonly bannerText: string;
  readonly celebration: string;
  readonly celebrationText: string;
  readonly shadow: string;
};

/**
 * Text weights by role. A theme with its own font sets `fontFamily` (one family per weight, as
 * Android needs) and leaves `fontWeight` out; a system-font theme sets only `fontWeight`.
 */
export type ThemeFonts = {
  readonly regular: TextStyle;
  readonly medium: TextStyle;
  readonly bold: TextStyle;
  readonly heavy: TextStyle;
  /** The Settings screen's greeting, in a script font (ADR-0050, ADR-0051). */
  readonly greeting: TextStyle;
};

/**
 * The letter widths of the fonts the card labels are drawn in: `fonts.medium` on word cards and
 * `fonts.bold` on category cards. A label is fitted to its card with them (`docs/ui.md` §7).
 */
export type CardLabelWidths = {
  readonly word: LetterWidths;
  readonly category: LetterWidths;
};

export type ThemeRadii = {
  readonly sm: number;
  readonly md: number;
  readonly lg: number;
  readonly xl: number;
  readonly pill: number;
  /** A card's corner radius as a share of its width. */
  readonly cardRatio: number;
};

export type ThemeShadows = {
  readonly card: ViewStyle;
  /** Face-down cards; Neon Horizon adds a glow along the inside of the edge. */
  readonly cardBack: ViewStyle;
  /** Face-up category cards. */
  readonly categoryCard: ViewStyle;
  readonly floating: ViewStyle;
  readonly button: ViewStyle;
  readonly headerPill: ViewStyle;
  readonly movesBadge: ViewStyle;
  /** Laid over `movesBadge` when few moves are left; empty keeps that shadow. */
  readonly movesBadgeLow: ViewStyle;
};

/**
 * One look of the app (`docs/adr/0024-themes-own-every-visual.md`). A theme owns every visual:
 * colors, fonts, corner radii, shadows and the art behind the screens. It never changes what the game does or where things are.
 */
export type Theme = {
  readonly id: string;
  readonly colors: ThemeColors;
  /** The color of each lock and its keys. Seed-picked per level; a shape tells them apart too. */
  readonly locks: Readonly<Record<LockColor, string>>;
  readonly fonts: ThemeFonts;
  /** Font files to load before `fonts` apply; until they load, `fallbackFonts` are used. */
  readonly fontAssets: Readonly<Record<string, number>>;
  readonly fallbackFonts: ThemeFonts;
  /** Measures `fonts`; while `fallbackFonts` apply, labels use `SYSTEM_CARD_LABEL_WIDTHS`. */
  readonly cardLabelWidths: CardLabelWidths;
  readonly radii: ThemeRadii;
  readonly shadows: ThemeShadows;
  /**
   * Added to text drawn straight on the background art, so it stays readable on every part of the
   * art; empty for a plain background.
   */
  readonly backgroundTextShadow: TextStyle;
  /** The halo of the text in `titleOnBackground`; empty for a plain background. */
  readonly titleTextShadow: TextStyle;
  /** The halo of the text in `greetingOnBackground`; empty where the color reads without one. */
  readonly greetingTextShadow: TextStyle;
  readonly statusBar: 'light' | 'dark';
  /** Drawn behind every screen, full size; it ignores touches. */
  readonly Background: ComponentType;
};

/** The corner radius of a card this wide in this theme. */
export function cardRadius(width: number, theme: Theme): number {
  return Math.max(theme.radii.sm, Math.round(width * theme.radii.cardRatio));
}

/** The corner radius of an empty place: fixed on phone cards, the card's own on larger ones. */
export function placeRadius(width: number, theme: Theme): number {
  return Math.max(theme.radii.md, cardRadius(width, theme));
}
