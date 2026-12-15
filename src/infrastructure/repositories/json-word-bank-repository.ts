import {
  validateWordBank,
  type WordBank,
  type WordBankLanguage,
} from '@/domain/generation/word-bank';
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

/** Loads the bundled static JSON word bank, validating it on first load and caching the result. */
export class JsonWordBankRepository implements WordBankRepository {
  private cached: WordBank | null = null;

  constructor(
    private readonly rawWordBank: unknown = bundledWordBank,
    private readonly language: WordBankLanguage = 'english',
  ) {}

  async load(): Promise<WordBank> {
    if (this.cached !== null) {
      return this.cached;
    }

    const result = validateWordBank(this.rawWordBank, this.language);
    if (!result.ok) {
      throw new InvalidWordBankError(result.issues);
    }

    this.cached = result.wordBank;
    return result.wordBank;
  }
}
