import type { WordBank } from '@/domain/generation/word-bank';
import { rateWordBank, wordsWithin } from '@/domain/generation/word-ratings';

const BANK: WordBank = {
  version: 1,
  language: 'en',
  categories: [
    { id: 'fruits', name: 'Fruits', words: ['Apple', 'Lychee', 'Pear', 'Feijoa'] },
    { id: 'acids', name: 'Acids', words: ['Citric', 'Nitric', 'Folic'] },
  ],
  neverTogether: [],
};

const FRUITS = { name: 1, words: { 1: ['Apple', 'Pear'], 2: ['Lychee'], 3: ['Feijoa'] } };
const ACIDS = { name: 2, words: { 1: [], 2: ['Citric'], 3: ['Nitric', 'Folic'] } };

function ratings(change: object = {}, categories: object = {}) {
  return {
    version: 1,
    language: 'en',
    categories: { fruits: FRUITS, acids: ACIDS, ...categories },
    ...change,
  };
}

describe('rateWordBank', () => {
  it('attaches the name rating and one rating per word, in word order', () => {
    expect(rateWordBank(BANK, ratings())).toEqual({
      ok: true,
      wordBank: {
        ...BANK,
        categories: [
          { ...BANK.categories[0], nameRating: 1, wordRatings: [1, 2, 1, 3] },
          { ...BANK.categories[1], nameRating: 2, wordRatings: [2, 3, 3] },
        ],
      },
    });
  });

  it('ignores ratings of words and categories the bank does not have', () => {
    const extra = {
      fruits: { name: 1, words: { ...FRUITS.words, 1: ['Apple', 'Pear', 'Plum'] } },
      pets: { name: 1, words: { 1: ['Dog'], 2: [], 3: [] } },
    };

    expect(rateWordBank(BANK, ratings({}, extra))).toEqual(rateWordBank(BANK, ratings()));
  });

  it('names every word without a rating', () => {
    const fruits = { name: 1, words: { 1: ['Apple'], 2: ['Lychee'], 3: [] } };

    expect(rateWordBank(BANK, ratings({}, { fruits }))).toEqual({
      ok: false,
      issues: ['Pear', 'Feijoa'].map((word) =>
        expect.objectContaining({
          code: 'WORD_RATING_MISSING',
          message: expect.stringContaining(word),
        }),
      ),
    });
  });

  it('rejects ratings of another language', () => {
    expect(rateWordBank(BANK, ratings({ language: 'de' }))).toEqual({
      ok: false,
      issues: [expect.objectContaining({ code: 'WORD_RATINGS_LANGUAGE_MISMATCH' })],
    });
  });

  it.each([
    ['no object', null],
    ['no version', ratings({ version: undefined })],
    ['no categories', ratings({ categories: undefined })],
    ['a missing category', ratings({}, { fruits: undefined })],
    ['an unknown name rating', ratings({}, { fruits: { ...FRUITS, name: 4 } })],
    ['no words', ratings({}, { fruits: { name: 1 } })],
    ['a missing rating list', ratings({}, { fruits: { name: 1, words: { 1: ['Apple'] } } })],
    [
      'a word that is not text',
      ratings({}, { fruits: { name: 1, words: { ...FRUITS.words, 1: [7] } } }),
    ],
    [
      'a word rated twice',
      ratings({}, { fruits: { name: 1, words: { ...FRUITS.words, 2: ['Lychee', 'Apple'] } } }),
    ],
  ])('rejects %s', (_case, raw) => {
    expect(rateWordBank(BANK, raw)).toEqual({
      ok: false,
      issues: [expect.objectContaining({ code: 'WORD_RATINGS_INVALID' })],
    });
  });
});

describe('wordsWithin', () => {
  const rated = { ...BANK.categories[0], nameRating: 1, wordRatings: [1, 2, 1, 3] } as const;

  it('keeps the words up to the limit', () => {
    expect(wordsWithin(rated, 1)).toEqual(['Apple', 'Pear']);
    expect(wordsWithin(rated, 2)).toEqual(['Apple', 'Lychee', 'Pear']);
    expect(wordsWithin(rated, 3)).toEqual(rated.words);
  });

  it('keeps no word when the name is above the limit', () => {
    expect(wordsWithin({ ...rated, nameRating: 2 }, 1)).toEqual([]);
  });

  it('keeps every word of an unrated category', () => {
    expect(wordsWithin(BANK.categories[0], 1)).toEqual(BANK.categories[0].words);
  });
});
