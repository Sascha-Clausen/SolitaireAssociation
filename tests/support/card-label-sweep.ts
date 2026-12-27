/**
 * Sweeps the labels of a word bank over the phone's card sizes, for the tests of the split points.
 */
import { CUSTOM_SETTING_RANGES } from '@/domain/generation/custom-settings';
import type { WordBankCategory } from '@/domain/generation/word-bank';
import {
  calculateCardWidth,
  categoryCardFontSize,
  wordCardFontSize,
} from '@/presentation/layout/card-layout';
import {
  CATEGORY_LABEL_MAX_LINES,
  cardLabelWidth,
  DEFAULT_CARD_SPLIT_SCALE,
  fitCardLabel,
  textWidth,
  WORD_LABEL_MAX_LINES,
} from '@/presentation/layout/card-label';
import type { FittedCardLabel, LetterWidths } from '@/presentation/layout/card-label';
import { splitPointOf } from '@/presentation/layout/word-splits';
import { THEMES, type CardLabelWidths } from '@/presentation/themes';
import { SYSTEM_CARD_LABEL_WIDTHS } from '@/presentation/themes/system-fonts';

/** The part of a word bank that is drawn on cards. */
type LabelBank = { readonly categories: readonly WordBankCategory[] };

/** The card fonts a label can be drawn in: each theme's, and the system fonts they fall back to. */
export const CARD_FONTS: readonly (readonly [string, CardLabelWidths])[] = [
  ['system', SYSTEM_CARD_LABEL_WIDTHS],
  ...THEMES.map((theme) => [theme.id, theme.cardLabelWidths] as const),
];

/** The phone widths the sweep covers, in points. */
export const MIN_WINDOW_WIDTH = 360;
const MAX_WINDOW_WIDTH = 480;

/** Every card width of a 4-column game up to the widest Custom game on those phones. */
const CARD_WIDTHS: readonly number[] = (() => {
  const cardWidths = new Set<number>();
  for (let columns = 4; columns <= CUSTOM_SETTING_RANGES.columns.max; columns++) {
    for (let windowWidth = MIN_WINDOW_WIDTH; windowWidth <= MAX_WINDOW_WIDTH; windowWidth++) {
      cardWidths.add(calculateCardWidth(windowWidth, columns));
    }
  }
  return [...cardWidths];
})();

/** From the smallest tablet cards (8 columns, or a tablet on its side) to the largest. */
export const TABLET_CARD_WIDTHS: readonly number[] = Array.from(
  { length: 151 },
  (_, index) => 50 + index,
);

/**
 * The narrowest of these card widths for each pair of font sizes a card has. A label that fits
 * there fits every wider card with the same fonts, so a bank of thousands of words is swept on
 * these.
 */
function narrowestPerFontSize(cardWidths: readonly number[]): readonly number[] {
  const narrowest = new Map<string, number>();
  for (const cardWidth of cardWidths) {
    const fonts = `${wordCardFontSize(cardWidth)}|${categoryCardFontSize(cardWidth)}`;
    narrowest.set(fonts, Math.min(narrowest.get(fonts) ?? Infinity, cardWidth));
  }
  return [...narrowest.values()];
}

export const NARROWEST_CARD_WIDTHS = narrowestPerFontSize(CARD_WIDTHS);
export const NARROWEST_TABLET_CARD_WIDTHS = narrowestPerFontSize(TABLET_CARD_WIDTHS);

/** Whether a line of the drawn `fit` is wider than a centred label `labelWidth` points wide. */
function overflows(fit: FittedCardLabel, labelWidth: number, widths: LetterWidths): boolean {
  return fit.text
    .split('\n')
    .some((line) => textWidth(line, fit.fontSize, widths) > labelWidth + 1e-9);
}

/**
 * Whether the drawn `fit` of `label` has a break inside a word that is not after a hyphen of its
 * own or at the word's hand-picked split point: closed up, it must read as the label again.
 */
function breaksInsideAWord(label: string, fit: FittedCardLabel): boolean {
  const joined = fit.text.replace(/-\n/g, '-').replace(/\n/g, ' ');
  const closedUp = label.split(' ').reduce((result, word) => {
    const point = splitPointOf(word);
    return point === undefined
      ? result
      : result.replace(`${word.slice(0, point)}-${word.slice(point)}`, word);
  }, joined);

  return closedUp !== label;
}

/**
 * The bank's words and category names that overflow a card of some width in `CARD_WIDTHS`,
 * in the card fonts `widths` measures.
 */
export function labelsOverflowingACard(
  wordBank: LabelBank,
  widths: CardLabelWidths,
  splitScale = DEFAULT_CARD_SPLIT_SCALE,
  cardWidths = CARD_WIDTHS,
): string[] {
  const words = wordBank.categories.flatMap((category) => category.words);
  const categoryNames = wordBank.categories.map((category) => category.name);
  const overflowing = new Set<string>();
  for (const cardWidth of cardWidths) {
    const labelWidth = cardLabelWidth(cardWidth);
    const wordFontSize = wordCardFontSize(cardWidth);
    const categoryFontSize = categoryCardFontSize(cardWidth);
    for (const word of words) {
      const fit = fitCardLabel(
        word,
        cardWidth,
        wordFontSize,
        widths.word,
        WORD_LABEL_MAX_LINES,
        splitScale,
      );
      if (
        overflows(fit, labelWidth, widths.word) ||
        fit.text.split('\n').length > WORD_LABEL_MAX_LINES ||
        breaksInsideAWord(word, fit)
      ) {
        overflowing.add(word);
      }
    }
    for (const name of categoryNames) {
      const fit = fitCardLabel(
        name,
        cardWidth,
        categoryFontSize,
        widths.category,
        CATEGORY_LABEL_MAX_LINES,
        splitScale,
      );
      if (
        overflows(fit, labelWidth, widths.category) ||
        fit.text.split('\n').length > CATEGORY_LABEL_MAX_LINES ||
        breaksInsideAWord(name, fit)
      ) {
        overflowing.add(name);
      }
    }
  }
  return [...overflowing].sort();
}

/** Every word that would shrink below this has a split point, so the option can go up to it. */
const SPLIT_POINTS_UP_TO = 0.85;

/**
 * The bank's words that shrink below `SPLIT_POINTS_UP_TO` on some card and have no split point. A
 * category name of two words is left out: its two lines are taken, so it cannot split.
 */
export function wordsMissingASplitPoint(
  wordBank: LabelBank,
  widths: CardLabelWidths,
  cardWidths = CARD_WIDTHS,
): string[] {
  const missing = new Set<string>();
  const check = (label: string, labelWidth: number, fontSize: number, letters: LetterWidths) => {
    for (const word of label.split(' ')) {
      const wide = textWidth(word, fontSize * SPLIT_POINTS_UP_TO, letters) > labelWidth;
      if (wide && !word.includes('-') && splitPointOf(word) === undefined) missing.add(word);
    }
  };
  for (const cardWidth of cardWidths) {
    const labelWidth = cardLabelWidth(cardWidth);
    for (const { name, words } of wordBank.categories) {
      if (!name.includes(' ')) {
        check(name, labelWidth, categoryCardFontSize(cardWidth), widths.category);
      }
      for (const word of words) {
        check(word, labelWidth, wordCardFontSize(cardWidth), widths.word);
      }
    }
  }
  return [...missing].sort();
}
