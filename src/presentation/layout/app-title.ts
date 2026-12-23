import { spacing } from '../theme';

/** The sizes of the start screen's title (`docs/ui.md` §7). */
export type AppTitleSizes = {
  /** The space between two letter cards. */
  readonly gap: number;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly letterSize: number;
  /** The font size of the word under the letter cards. */
  readonly wordSize: number;
};

const LETTER_COUNT = 'Solitaire'.length;
const GAP = 3;
const MAX_CARD_WIDTH = 44;
const CARD_ASPECT_RATIO = 1.3;
const LETTER_SHARE = 0.8;
/** "Associations" is a little over 6 em wide in a heavy font, so this leaves some room spare. */
const WORD_WIDTH_IN_EM = 7;
const MAX_WORD_SIZE = 60;

/** The space between the letter cards, the word and the greeting. */
export const TITLE_GAP = 6;
export const TITLE_PADDING_TOP = spacing.lg;
export const TITLE_PADDING_BOTTOM = spacing.md;
/** The word's line height as a multiple of its font size. */
export const TITLE_WORD_LINE_HEIGHT = 1.2;

/** The greeting under the word. Its line fits Dancing Script's tallest and lowest letters. */
export const GREETING_SIZE = 24;
export const GREETING_LINE_HEIGHT = 30;

/** Sizes the title to fit between the start screen's side paddings. */
export function appTitleSizes(windowWidth: number): AppTitleSizes {
  const inner = windowWidth - 2 * spacing.lg;
  const cardWidth = Math.min(
    MAX_CARD_WIDTH,
    Math.floor((inner - (LETTER_COUNT - 1) * GAP) / LETTER_COUNT),
  );
  return {
    gap: GAP,
    cardWidth,
    cardHeight: Math.round(cardWidth * CARD_ASPECT_RATIO),
    letterSize: Math.round(cardWidth * LETTER_SHARE),
    wordSize: Math.min(MAX_WORD_SIZE, Math.floor(inner / WORD_WIDTH_IN_EM)),
  };
}

/** The height the whole title takes on the start screen. */
export function appTitleHeight(windowWidth: number): number {
  const { cardHeight, wordSize } = appTitleSizes(windowWidth);
  return (
    TITLE_PADDING_TOP +
    cardHeight +
    TITLE_GAP +
    wordSize * TITLE_WORD_LINE_HEIGHT +
    TITLE_GAP +
    GREETING_LINE_HEIGHT +
    TITLE_PADDING_BOTTOM
  );
}
