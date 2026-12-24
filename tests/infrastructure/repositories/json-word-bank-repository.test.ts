import germanBank from '@/infrastructure/data/word-bank-de.json';
import germanHugeBank from '@/infrastructure/data/word-bank-de-huge.json';
import germanLargeBank from '@/infrastructure/data/word-bank-de-large.json';
import englishBank from '@/infrastructure/data/word-bank.json';
import hugeBank from '@/infrastructure/data/word-bank-huge.json';
import largeBank from '@/infrastructure/data/word-bank-large.json';
import germanRatings from '@/infrastructure/data/word-ratings-de.json';
import englishRatings from '@/infrastructure/data/word-ratings-en.json';
import * as wordBankModule from '@/domain/generation/word-bank';
import {
  InvalidWordBankError,
  JsonWordBankRepository,
} from '@/infrastructure/repositories/json-word-bank-repository';

describe('JsonWordBankRepository', () => {
  afterEach(() => jest.restoreAllMocks());

  it('loads the shipped word bank: valid, at least 30 categories of 8 words', async () => {
    const wordBank = await new JsonWordBankRepository().load();

    expect(wordBankModule.validateWordBank(wordBank)).toEqual({ ok: true, wordBank });
    expect(wordBank.categories.length).toBeGreaterThanOrEqual(30);
    expect(wordBank.categories.filter((category) => category.words.length !== 8)).toEqual([]);
  });

  it('rejects an invalid word bank with the validation issues', async () => {
    const repository = new JsonWordBankRepository({
      version: 1,
      language: 'en',
      categories: [],
      neverTogether: [],
    });

    const error: unknown = await repository.load().then(
      () => null,
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(InvalidWordBankError);
    expect((error as InvalidWordBankError).issues).toEqual([
      expect.objectContaining({ code: 'WORD_BANK_TOO_FEW_CATEGORIES' }),
    ]);
  });

  it('returns the same validated word bank without validating again', async () => {
    const spy = jest.spyOn(wordBankModule, 'validateWordBank');
    const repository = new JsonWordBankRepository();

    const first = await repository.load();
    const second = await repository.load();

    expect(second).toBe(first);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('keeps rejecting an invalid word bank on every load', async () => {
    const repository = new JsonWordBankRepository({ nonsense: true });

    await expect(repository.load()).rejects.toBeInstanceOf(InvalidWordBankError);
    await expect(repository.load()).rejects.toBeInstanceOf(InvalidWordBankError);
  });

  it('rejects a word bank with a word its ratings miss', async () => {
    const [first, ...rest] = englishBank.categories;
    const bank = {
      ...englishBank,
      categories: [{ ...first, words: [...first.words, 'Unrated'] }, ...rest],
    };

    await expect(new JsonWordBankRepository(bank, englishRatings).load()).rejects.toMatchObject({
      issues: [expect.objectContaining({ code: 'WORD_RATING_MISSING' })],
    });
  });

  describe('the shipped word ratings', () => {
    const languages = [
      ['English', englishRatings, [englishBank, largeBank, hugeBank]],
      ['German', germanRatings, [germanBank, germanLargeBank, germanHugeBank]],
    ] as const;

    it.each(languages)('rate every name and word of each %s bank', async (_, ratings, banks) => {
      for (const bank of banks) {
        const { categories } = await new JsonWordBankRepository(bank, ratings).load();

        expect(categories.filter(({ nameRating }) => nameRating === undefined)).toEqual([]);
        expect(
          categories.filter(({ words, wordRatings }) => wordRatings?.length !== words.length),
        ).toEqual([]);
      }
    });

    it.each(languages)('hold no %s word or category that no bank has', (_, ratings, banks) => {
      const known = new Set(
        banks.flatMap(({ categories }) =>
          categories.flatMap(({ id, words }) => [id, ...words.map((word) => `${id}/${word}`)]),
        ),
      );
      const rated = Object.entries(ratings.categories).flatMap(([id, { words }]) => [
        id,
        ...Object.values(words)
          .flat()
          .map((word) => `${id}/${word}`),
      ]);

      expect(rated.filter((entry) => !known.has(entry))).toEqual([]);
    });
  });

  describe('the shipped banks', () => {
    it('each declares its own language', async () => {
      expect((await new JsonWordBankRepository(englishBank).load()).language).toBe('en');
      expect((await new JsonWordBankRepository(germanBank).load()).language).toBe('de');
    });

    it.each([
      ['large', largeBank],
      ['huge', hugeBank],
    ])(
      'the %s English bank is valid and holds every category of the small one',
      async (_, file) => {
        const wordBank = await new JsonWordBankRepository(file).load();
        const ids = new Set(wordBank.categories.map((category) => category.id));

        expect(wordBank.language).toBe('en');
        expect(englishBank.categories.filter((category) => !ids.has(category.id))).toEqual([]);
      },
    );

    it.each([
      ['large', largeBank],
      ['huge', hugeBank],
    ])('every category of the %s English bank has at least 5 words', (_, file) => {
      expect(file.categories.filter(({ words }) => words.length < 5)).toEqual([]);
    });

    it.each([
      ['English', largeBank, hugeBank],
      ['German', germanLargeBank, germanHugeBank],
    ])(
      'the large %s bank is a part of the huge one: same categories, words and never-together pairs',
      (_, large, huge) => {
        const ids = new Set(large.categories.map((category) => category.id));

        expect(large.categories).toEqual(huge.categories.filter(({ id }) => ids.has(id)));
        expect(large.neverTogether).toEqual(
          huge.neverTogether.filter((pair) => pair.every((id) => ids.has(id))),
        );
      },
    );

    it.each([
      ['English', hugeBank],
      ['German', germanHugeBank],
    ])(
      'a huge %s bank category is never together with one that has its name as a word',
      (_, bank) => {
        const owners = new Map(
          bank.categories.flatMap(({ id, words }) =>
            words.map((word) => [word.toLowerCase(), id] as const),
          ),
        );
        const neverTogether = bank.neverTogether as [string, string][];
        const unmarked = bank.categories.filter(({ id, name }) => {
          const owner = owners.get(name.toLowerCase());
          return (
            owner !== undefined &&
            owner !== id &&
            !wordBankModule.isNeverTogether(neverTogether, owner, id)
          );
        });

        expect(unmarked).toEqual([]);
      },
    );

    it.each([
      ['small', germanBank],
      ['large', germanLargeBank],
      ['huge', germanHugeBank],
    ])('the %s German bank is valid German with the umlaut rule', async (_, file) => {
      const wordBank = await new JsonWordBankRepository(file).load();

      expect(wordBank.language).toBe('de');

      expect(wordBankModule.validateWordBank(wordBank)).toEqual({ ok: true, wordBank });
    });

    it('the German bank is rejected when it claims to be English', async () => {
      const claimsEnglish = { ...germanBank, language: 'en' };

      await expect(new JsonWordBankRepository(claimsEnglish).load()).rejects.toBeInstanceOf(
        InvalidWordBankError,
      );
    });

    it.each([
      ['small', germanBank, englishBank],
      ['large', germanLargeBank, largeBank],
      ['huge', germanHugeBank, hugeBank],
    ])(
      'the %s German bank mirrors the English one: same category IDs, word counts and never-together pairs',
      (_, german, english) => {
        const shape = (bank: typeof englishBank) =>
          bank.categories.map((category) => [category.id, category.words.length]);

        expect(shape(german)).toEqual(shape(english));
        expect(german.neverTogether).toEqual(english.neverTogether);
      },
    );
  });
});
