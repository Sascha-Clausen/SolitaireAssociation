import { validateWordBank, type WordBank } from '@/domain/generation/word-bank';
import { rateWordBank } from '@/domain/generation/word-ratings';
import type { ValidationIssue } from '@/domain/models/validation';
import type { WordBankRepository } from '@/application/ports/word-bank-repository';
import bundledWordBank from '../data/word-bank.json';

export class InvalidWordBankError extends Error {
  readonly issues: readonly ValidationIssue[];

  constructor(issues: readonly ValidationIssue[]) {
    const details = issues.map((issue) => `${issue.path}: ${issue.message}`).join(' ');
    super(`The word bank is invalid. ${details}`.trim());
    this.name = 'InvalidWordBankError';
    this.issues = issues;
  }
}

/**
 * Loads a bundled static JSON word bank, validating it on first load and caching the result. The
 * file names its own language. With a ratings file of that language, the words come rated.
 */
export class JsonWordBankRepository implements WordBankRepository {
  private cached: WordBank | null = null;

  constructor(
    private readonly rawWordBank: unknown = bundledWordBank,
    private readonly rawRatings?: unknown,
  ) {}

  async load(): Promise<WordBank> {
    if (this.cached !== null) {
      return this.cached;
    }

    const validated = validateWordBank(this.rawWordBank);
    const result =
      validated.ok && this.rawRatings !== undefined
        ? rateWordBank(validated.wordBank, this.rawRatings)
        : validated;
    if (!result.ok) {
      throw new InvalidWordBankError(result.issues);
    }

    this.cached = result.wordBank;
    return result.wordBank;
  }
}
