import germanWordBank from '@/infrastructure/data/word-bank-de.json';
import englishWordBank from '@/infrastructure/data/word-bank.json';
import { DIFFICULTIES, DIFFICULTY_CONFIG } from '@/domain/generation/difficulty-config';
import {
  calculateCardWidth,
  categoryCardFontSize,
  wordCardFontSize,
} from '@/presentation/layout/card-layout';
import { cardLabelWidth, fitCardLabel, textWidth } from '@/presentation/layout/card-label';
import type { FittedCardLabel, LetterWidths } from '@/presentation/layout/card-label';
import { THEMES, type CardLabelWidths } from '@/presentation/themes';
import { SYSTEM_CARD_LABEL_WIDTHS } from '@/presentation/themes/system-fonts';
import { SPLIT_WORDS, splitPointOf } from '@/presentation/layout/word-splits';

/** The phone widths the sweep covers, in points. */
const MIN_WINDOW_WIDTH = 360;
const MAX_WINDOW_WIDTH = 480;

type Bank = typeof englishWordBank;
const BANKS: readonly (readonly [string, Bank])[] = [
  ['English', englishWordBank],
  ['German', germanWordBank],
];
const COLUMN_COUNTS: readonly number[] = DIFFICULTIES.map(
  (difficulty) => DIFFICULTY_CONFIG[difficulty].columns,
);

/**
 * The pieces a label breaks into: split at spaces and newlines, and after each hyphen, the hyphen
 * staying on the left piece.
 */
function pieces(text: string): string[] {
  return text.split(/[ \n]/).flatMap((word) => {
    const parts = word.split('-');
    return parts.map((part, index) => (index < parts.length - 1 ? `${part}-` : part));
  });
}

/** Whether a piece of the drawn `fit` is wider than a centred label `labelWidth` points wide. */
function overflows(fit: FittedCardLabel, labelWidth: number, widths: LetterWidths): boolean {
  return pieces(fit.text).some(
    (piece) => textWidth(piece, fit.fontSize, widths) > labelWidth + 1e-9,
  );
}

/**
 * The bank's words and category names that overflow their card at some phone width and columns,
 * in the card fonts `widths` measures.
 */
function labelsOverflowingACard(wordBank: Bank, widths: CardLabelWidths): string[] {
  const words = wordBank.categories.flatMap((category) => category.words);
  const categoryNames = wordBank.categories.map((category) => category.name);
  const overflowing = new Set<string>();
  for (let windowWidth = MIN_WINDOW_WIDTH; windowWidth <= MAX_WINDOW_WIDTH; windowWidth++) {
    for (const columns of COLUMN_COUNTS) {
      const cardWidth = calculateCardWidth(windowWidth, columns);
      const labelWidth = cardLabelWidth(cardWidth);
      const wordFontSize = wordCardFontSize(cardWidth);
      const categoryFontSize = categoryCardFontSize(cardWidth);
      for (const word of words) {
        const fit = fitCardLabel(word, cardWidth, wordFontSize, widths.word);
        if (overflows(fit, labelWidth, widths.word)) overflowing.add(word);
      }
      for (const name of categoryNames) {
        const fit = fitCardLabel(name, cardWidth, categoryFontSize, widths.category);
        if (overflows(fit, labelWidth, widths.category)) overflowing.add(name);
      }
    }
  }
  return [...overflowing].sort();
}

describe('splitPointOf', () => {
  it('returns the index where a listed word splits, and undefined for an unlisted word', () => {
    expect(splitPointOf('Screwdriver')).toBe(5);
    expect(splitPointOf('Lion')).toBeUndefined();
  });
});

describe('categoryCardFontSize', () => {
  it('is the card width divided by 4.8, rounded, and at least 9 points', () => {
    expect(categoryCardFontSize(51)).toBe(11);
    expect(categoryCardFontSize(30)).toBe(9);
  });
});

/** The card fonts a label can be drawn in: each theme's, and the system fonts they fall back to. */
const CARD_FONTS: readonly (readonly [string, CardLabelWidths])[] = [
  ['system', SYSTEM_CARD_LABEL_WIDTHS],
  ...THEMES.map((theme) => [theme.name, theme.cardLabelWidths] as const),
];

describe.each(BANKS)('%s bank labels on the phone cards', (_name, wordBank) => {
  it.each(CARD_FONTS)(
    'fits every bank word and category name on every 4- to 6-column card from 360 to 480 points in the %s card fonts',
    (_font, widths) => {
      expect(labelsOverflowingACard(wordBank, widths)).toEqual([]);
    },
  );
});

describe('the split list', () => {
  it('lists only words and category names that a bank has', () => {
    const labels = new Set(
      BANKS.flatMap(([, bank]) =>
        bank.categories
          .flatMap((category) => [category.name, ...category.words])
          .flatMap((label) => label.split(' ')),
      ),
    );

    expect(SPLIT_WORDS.filter((word) => !labels.has(word))).toEqual([]);
  });
});
