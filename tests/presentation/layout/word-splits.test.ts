import germanWordBank from '@/infrastructure/data/word-bank-de.json';
import germanHugeWordBank from '@/infrastructure/data/word-bank-de-huge.json';
import hugeWordBank from '@/infrastructure/data/word-bank-huge.json';
import englishWordBank from '@/infrastructure/data/word-bank.json';
import {
  calculateCardWidth,
  categoryCardFontSize,
  wordCardFontSize,
} from '@/presentation/layout/card-layout';
import {
  DEFAULT_CARD_SPLIT_SCALE,
  fitStripLabel,
  stripLabelWidth,
  textWidth,
} from '@/presentation/layout/card-label';
import type { LetterWidths } from '@/presentation/layout/card-label';
import { DEFAULT_THEME } from '@/presentation/themes';
import { SPLIT_WORDS, splitPointOf } from '@/presentation/layout/word-splits';
import {
  CARD_FONTS,
  labelsOverflowingACard,
  MIN_WINDOW_WIDTH,
  wordsMissingASplitPoint,
} from '@tests/support/card-label-sweep';

type Bank = typeof englishWordBank;
const BANKS: readonly (readonly [string, Bank])[] = [
  ['English', englishWordBank],
  ['German', germanWordBank],
];

/**
 * Words that stay on one line, however small: one syllable, or no split point that reads well.
 */
const UNSPLIT_WORDS: readonly string[] = ['Cheeses', 'Schlucht', 'Schmuck', 'Schrank', 'Wrench'];

/** From the smallest tablet cards (8 columns, or a tablet on its side) to the largest. */
const TABLET_CARD_WIDTHS = Array.from({ length: 151 }, (_, index) => 50 + index);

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

describe.each(BANKS)('%s bank labels on the phone cards', (_name, wordBank) => {
  it.each(CARD_FONTS)(
    'fits every bank word and category name, within its line limit and with no break inside a word, on every 4- to 8-column card from 360 to 480 points in the %s card fonts',
    (_font, widths) => {
      expect(labelsOverflowingACard(wordBank, widths)).toEqual([]);
    },
  );

  it.each(CARD_FONTS)('fits them on every tablet card in the %s card fonts', (_font, widths) => {
    expect(
      labelsOverflowingACard(wordBank, widths, DEFAULT_CARD_SPLIT_SCALE, TABLET_CARD_WIDTHS),
    ).toEqual([]);
  });

  it.each([0.7, 1])('fits them with the Break words below option at %f too', (splitScale) => {
    const widths = DEFAULT_THEME.cardLabelWidths;

    expect(labelsOverflowingACard(wordBank, widths, splitScale)).toEqual([]);
  });

  it.each(CARD_FONTS)(
    'has a split point for every word that would shrink below 85% in the %s card fonts',
    (_font, widths) => {
      const missing = wordsMissingASplitPoint(wordBank, widths);

      expect(missing.filter((word) => !UNSPLIT_WORDS.includes(word))).toEqual([]);
    },
  );
});

describe('words in the strip of a covered card', () => {
  const COLUMNS = 6;
  const words = BANKS.flatMap(([, bank]) => bank.categories.flatMap((category) => category.words));
  const sizeAt = (word: string, windowWidth: number, widths: LetterWidths) => {
    const cardWidth = calculateCardWidth(windowWidth, COLUMNS);
    return fitStripLabel(word, stripLabelWidth(cardWidth), wordCardFontSize(cardWidth), widths);
  };

  it.each(CARD_FONTS)(
    'draws every bank word at 5.5 points or more on a 360-wide phone in the %s card fonts',
    (_font, { word: widths }) => {
      expect(words.filter((word) => sizeAt(word, MIN_WINDOW_WIDTH, widths) < 5.5)).toEqual([]);
    },
  );

  it.each(CARD_FONTS)(
    'keeps long German words readable and whole on a 390-wide phone in the %s card fonts',
    (_font, { word: widths }) => {
      const cardWidth = calculateCardWidth(390, COLUMNS);
      for (const word of ['Transporter', 'Schreibtisch', 'Schneebesen', 'Küchenzange']) {
        const size = sizeAt(word, 390, widths);
        expect(size).toBeGreaterThanOrEqual(7);
        expect(textWidth(word, size, widths)).toBeLessThanOrEqual(
          stripLabelWidth(cardWidth) + 1e-9,
        );
      }
    },
  );
});

describe('the split list', () => {
  it('lists only words and category names that a bank has', () => {
    const labels = new Set(
      [...BANKS.map(([, bank]) => bank), hugeWordBank, germanHugeWordBank].flatMap((bank) =>
        bank.categories
          .flatMap((category) => [category.name, ...category.words])
          .flatMap((label) => label.split(' ')),
      ),
    );

    expect(SPLIT_WORDS.filter((word) => !labels.has(word))).toEqual([]);
  });
});
