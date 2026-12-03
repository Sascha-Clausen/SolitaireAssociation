import { validateWordBank } from '@/domain/generation/word-bank';
import {
  InvalidWordBankError,
  JsonWordBankRepository,
} from '@/infrastructure/repositories/json-word-bank-repository';

describe('JsonWordBankRepository', () => {
  it('loads the shipped word bank: valid, at least 30 categories of 8 words', async () => {
    const wordBank = await new JsonWordBankRepository().load();

    expect(validateWordBank(wordBank)).toEqual({ ok: true, wordBank });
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
});
