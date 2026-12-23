import hugeWordBank from '@/infrastructure/data/word-bank-huge.json';
import { fitStripLabel, stripLabelWidth } from '@/presentation/layout/card-label';
import { calculateCardWidth, wordCardFontSize } from '@/presentation/layout/card-layout';
import { DEFAULT_THEME } from '@/presentation/themes';
import {
  CARD_FONTS,
  labelsOverflowingACard,
  MIN_WINDOW_WIDTH,
  NARROWEST_CARD_WIDTHS,
  wordsMissingASplitPoint,
} from '@tests/support/card-label-sweep';

/**
 * Words that stay on one line, however small: one syllable, or no split point that reads well.
 * The large bank is part of the huge one, so this file covers both.
 */
const UNSPLIT_WORDS: readonly string[] = [
  'AMOLED',
  'Amazed',
  'Amounts',
  'Amused',
  'Awards',
  'Borscht',
  'Brahms',
  'Breathe',
  'Brogues',
  'Canned',
  'Cheeses',
  'Cheque',
  'Chipped',
  'Chrome',
  'Cracked',
  'Doomed',
  'Greaves',
  'Hushed',
  'Masked',
  'Months',
  'Mosque',
  'Queens',
  'Rhythm',
  'Scheme',
  'Screech',
  'Shelves',
  'Shocked',
  'Smashed',
  'Smooth',
  'Smudge',
  'Spreads',
  'Squawk',
  'Straight',
  'Strange',
  'Strength',
  'Stressed',
  'Thames',
  'Thieves',
  'Warmth',
  'Warped',
  'Whales',
  'Whence',
  'Whipped',
  'Wrench',
];

describe('huge English bank labels on the phone cards', () => {
  it.each(CARD_FONTS)(
    'fits every bank word and category name, with no break inside a word, on every 4- to 8-column card from 360 to 480 points in the %s card fonts',
    (_font, widths) => {
      expect(
        labelsOverflowingACard(hugeWordBank, widths, undefined, NARROWEST_CARD_WIDTHS),
      ).toEqual([]);
    },
  );

  it.each([0.7, 1])('fits them with the Break words below option at %f too', (splitScale) => {
    const widths = DEFAULT_THEME.cardLabelWidths;

    expect(labelsOverflowingACard(hugeWordBank, widths, splitScale, NARROWEST_CARD_WIDTHS)).toEqual(
      [],
    );
  });

  it.each(CARD_FONTS)(
    'has a split point for every word that would shrink below 85% in the %s card fonts',
    (_font, widths) => {
      const missing = wordsMissingASplitPoint(hugeWordBank, widths, NARROWEST_CARD_WIDTHS);

      expect(missing.filter((word) => !UNSPLIT_WORDS.includes(word))).toEqual([]);
    },
  );

  it.each(CARD_FONTS)(
    'draws every bank word at 5.5 points or more in the strip of a covered card on a 360-wide phone in the %s card fonts',
    (_font, { word: widths }) => {
      const cardWidth = calculateCardWidth(MIN_WINDOW_WIDTH, 6);
      const sizeOf = (word: string) =>
        fitStripLabel(word, stripLabelWidth(cardWidth), wordCardFontSize(cardWidth), widths);
      const words = hugeWordBank.categories.flatMap((category) => category.words);

      expect(words.filter((word) => sizeOf(word) < 5.5)).toEqual([]);
    },
  );
});
