import germanBank from '@/infrastructure/data/word-bank-de.json';
import englishBank from '@/infrastructure/data/word-bank.json';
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

  describe('the German bank', () => {
    it('is valid German with the umlaut rule', async () => {
      const wordBank = await new JsonWordBankRepository(germanBank, 'german').load();

      expect(wordBankModule.validateWordBank(wordBank, 'german')).toEqual({ ok: true, wordBank });
    });

    it('is rejected when read as English', async () => {
      await expect(new JsonWordBankRepository(germanBank).load()).rejects.toBeInstanceOf(
        InvalidWordBankError,
      );
    });

    it('mirrors the English bank: same category IDs, word counts and never-together pairs', () => {
      const shape = (bank: typeof englishBank) =>
        bank.categories.map((category) => [category.id, category.words.length]);

      expect(shape(germanBank)).toEqual(shape(englishBank));
      expect(germanBank.neverTogether).toEqual(englishBank.neverTogether);
    });
  });
});
