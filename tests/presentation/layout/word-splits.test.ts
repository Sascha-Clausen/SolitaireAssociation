import germanWordBank from '@/infrastructure/data/word-bank-de.json';
import englishWordBank from '@/infrastructure/data/word-bank.json';
import { DIFFICULTIES, DIFFICULTY_CONFIG } from '@/domain/generation/difficulty-config';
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
  fitStripLabel,
  stripLabelWidth,
  textWidth,
  WORD_LABEL_MAX_LINES,
} from '@/presentation/layout/card-label';
import type { FittedCardLabel, LetterWidths } from '@/presentation/layout/card-label';
import { DEFAULT_THEME, THEMES, type CardLabelWidths } from '@/presentation/themes';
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

/** Whether a line of the drawn `fit` is wider than a centred label `labelWidth` points wide. */
function overflows(fit: FittedCardLabel, labelWidth: number, widths: LetterWidths): boolean {
  return fit.text
    .split('\n')
    .some((line) => textWidth(line, fit.fontSize, widths) > labelWidth + 1e-9);
}

/** The drawn text with its line breaks closed up, and the hand-picked split hyphens removed. */
function closedUp(text: string): string {
  const joined = text.replace(/-\n/g, '-').replace(/\n/g, ' ');
  return SPLIT_WORDS.reduce((result, word) => {
    const point = splitPointOf(word) as number;
    return result.replace(`${word.slice(0, point)}-${word.slice(point)}`, word);
  }, joined);
}

/**
 * Whether the drawn `fit` of `label` has a break inside a word that is not after a hyphen of its
 * own or at the word's hand-picked split point: closed up, it must read as the label again.
 */
function breaksInsideAWord(label: string, fit: FittedCardLabel): boolean {
  return closedUp(fit.text) !== label;
}

/**
 * The bank's words and category names that overflow their card at some phone width and columns,
 * in the card fonts `widths` measures.
 */
function labelsOverflowingACard(
  wordBank: Bank,
  widths: CardLabelWidths,
  splitScale = DEFAULT_CARD_SPLIT_SCALE,
): string[] {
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
  }
  return [...overflowing].sort();
}

/** Every word that would shrink below this has a split point, so the option can go up to it. */
const SPLIT_POINTS_UP_TO = 0.85;

/**
 * Words that stay on one line, however small: one syllable, or no split point that reads well.
 */
const UNSPLIT_WORDS: readonly string[] = ['Cheeses', 'Schlucht', 'Schmuck', 'Schrank'];

/**
 * The bank's words that shrink below `SPLIT_POINTS_UP_TO` on some card and have no split point. A
 * category name of two words is left out: its two lines are taken, so it cannot split.
 */
function wordsMissingASplitPoint(wordBank: Bank, widths: CardLabelWidths): string[] {
  const missing = new Set<string>();
  const check = (label: string, labelWidth: number, fontSize: number, letters: LetterWidths) => {
    for (const word of label.split(' ')) {
      const wide = textWidth(word, fontSize * SPLIT_POINTS_UP_TO, letters) > labelWidth;
      if (wide && !word.includes('-') && splitPointOf(word) === undefined) missing.add(word);
    }
  };
  for (let windowWidth = MIN_WINDOW_WIDTH; windowWidth <= MAX_WINDOW_WIDTH; windowWidth++) {
    for (const columns of COLUMN_COUNTS) {
      const cardWidth = calculateCardWidth(windowWidth, columns);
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
  }
  return [...missing].filter((word) => !UNSPLIT_WORDS.includes(word)).sort();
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
  ...THEMES.map((theme) => [theme.id, theme.cardLabelWidths] as const),
];

describe.each(BANKS)('%s bank labels on the phone cards', (_name, wordBank) => {
  it.each(CARD_FONTS)(
    'fits every bank word and category name, within its line limit and with no break inside a word, on every 4- to 6-column card from 360 to 480 points in the %s card fonts',
    (_font, widths) => {
      expect(labelsOverflowingACard(wordBank, widths)).toEqual([]);
    },
  );

  it.each([0.7, 1])('fits them with the Break words below option at %f too', (splitScale) => {
    const widths = DEFAULT_THEME.cardLabelWidths;

    expect(labelsOverflowingACard(wordBank, widths, splitScale)).toEqual([]);
  });

  it.each(CARD_FONTS)(
    'has a split point for every word that would shrink below 85% in the %s card fonts',
    (_font, widths) => {
      expect(wordsMissingASplitPoint(wordBank, widths)).toEqual([]);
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
      BANKS.flatMap(([, bank]) =>
        bank.categories
          .flatMap((category) => [category.name, ...category.words])
          .flatMap((label) => label.split(' ')),
      ),
    );

    expect(SPLIT_WORDS.filter((word) => !labels.has(word))).toEqual([]);
  });
});
