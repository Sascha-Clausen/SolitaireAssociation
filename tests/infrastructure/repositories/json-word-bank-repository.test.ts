import germanBank from '@/infrastructure/data/word-bank-de.json';
import englishBank from '@/infrastructure/data/word-bank.json';
import hugeBank from '@/infrastructure/data/word-bank-huge.json';
import largeBank from '@/infrastructure/data/word-bank-large.json';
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

    it('the large English bank is a part of the huge one: same categories, words and never-together pairs', () => {
      const ids = new Set(largeBank.categories.map((category) => category.id));

      expect(largeBank.categories).toEqual(hugeBank.categories.filter(({ id }) => ids.has(id)));
      expect(largeBank.neverTogether).toEqual(
        hugeBank.neverTogether.filter((pair) => pair.every((id) => ids.has(id))),
      );
    });

    it('a huge English bank category is never together with one that has its name as a word', () => {
      const owners = new Map(
        hugeBank.categories.flatMap(({ id, words }) =>
          words.map((word) => [word.toLowerCase(), id] as const),
        ),
      );
      const neverTogether = hugeBank.neverTogether as [string, string][];
      const unmarked = hugeBank.categories.filter(({ id, name }) => {
        const owner = owners.get(name.toLowerCase());
        return (
          owner !== undefined &&
          owner !== id &&
          !wordBankModule.isNeverTogether(neverTogether, owner, id)
        );
      });

      expect(unmarked).toEqual([]);
    });

    it('the German bank is valid German with the umlaut rule', async () => {
      const wordBank = await new JsonWordBankRepository(germanBank).load();

      expect(wordBankModule.validateWordBank(wordBank)).toEqual({ ok: true, wordBank });
    });

    it('the German bank is rejected when it claims to be English', async () => {
      const claimsEnglish = { ...germanBank, language: 'en' };

      await expect(new JsonWordBankRepository(claimsEnglish).load()).rejects.toBeInstanceOf(
        InvalidWordBankError,
      );
    });

    it('the German bank mirrors the English bank: same category IDs, word counts and never-together pairs', () => {
      const shape = (bank: typeof englishBank) =>
        bank.categories.map((category) => [category.id, category.words.length]);

      expect(shape(germanBank)).toEqual(shape(englishBank));
      expect(germanBank.neverTogether).toEqual(englishBank.neverTogether);
    });
  });
});
