import {
  isPositiveInteger,
  isRecord,
  validationIssue,
  type ValidationIssue,
} from '../models/validation';
import type { WordBank, WordBankCategory, WordBankValidationResult } from './word-bank';

/**
 * How well known a word is to an adult speaker of its language, judged inside its category:
 * 1 everyday, 2 less common, 3 specialist (`docs/level-format.md` §10.4).
 */
export type WordRating = 1 | 2 | 3;

export const WORD_RATINGS: readonly WordRating[] = [1, 2, 3];

type CategoryRatings = {
  readonly name: WordRating;
  readonly words: ReadonlyMap<string, WordRating>;
};

const isWordRating = (value: unknown): value is WordRating =>
  (WORD_RATINGS as readonly unknown[]).includes(value);

/**
 * Attaches the ratings read from a language's ratings file to a validated bank. Every category
 * name and word of the bank needs a rating; ratings for words of other banks are ignored, because
 * one file serves every bank of its language.
 */
export function rateWordBank(wordBank: WordBank, raw: unknown): WordBankValidationResult {
  if (!isRecord(raw) || !isPositiveInteger(raw.version) || !isRecord(raw.categories)) {
    return rejected([
      validationIssue(
        'WORD_RATINGS_INVALID',
        'wordRatings',
        'Word ratings need a positive integer version and a categories object.',
      ),
    ]);
  }
  if (raw.language !== wordBank.language) {
    return rejected([
      validationIssue(
        'WORD_RATINGS_LANGUAGE_MISMATCH',
        'wordRatings.language',
        `The ratings must be in the language of the bank, ${wordBank.language}.`,
      ),
    ]);
  }

  const issues: ValidationIssue[] = [];
  const categories: WordBankCategory[] = [];
  for (const category of wordBank.categories) {
    const path = `wordRatings.categories.${category.id}`;
    const ratings = parseCategoryRatings(raw.categories[category.id]);
    if (ratings === null) {
      issues.push(
        validationIssue(
          'WORD_RATINGS_INVALID',
          path,
          'A category needs a name rating and its words listed once each under 1, 2 or 3.',
        ),
      );
      continue;
    }

    const wordRatings: WordRating[] = [];
    for (const word of category.words) {
      const rating = ratings.words.get(word);
      if (rating === undefined) {
        issues.push(validationIssue('WORD_RATING_MISSING', path, `"${word}" has no rating.`));
      } else {
        wordRatings.push(rating);
      }
    }
    categories.push({ ...category, nameRating: ratings.name, wordRatings });
  }

  return issues.length > 0 ? rejected(issues) : { ok: true, wordBank: { ...wordBank, categories } };
}

/**
 * The words of a category that a level may use when nothing in it may be rated above `maxRating`.
 * None when the category's name is above it. An unrated category allows every word.
 */
export function wordsWithin(
  { words, nameRating, wordRatings }: WordBankCategory,
  maxRating: WordRating,
): readonly string[] {
  if (nameRating !== undefined && nameRating > maxRating) {
    return [];
  }

  return wordRatings === undefined
    ? words
    : words.filter((_, index) => wordRatings[index] <= maxRating);
}

function parseCategoryRatings(raw: unknown): CategoryRatings | null {
  if (!isRecord(raw) || !isWordRating(raw.name) || !isRecord(raw.words)) {
    return null;
  }

  const words = new Map<string, WordRating>();
  for (const rating of WORD_RATINGS) {
    const listed = raw.words[rating];
    if (!Array.isArray(listed)) {
      return null;
    }
    for (const word of listed as readonly unknown[]) {
      if (typeof word !== 'string' || words.has(word)) {
        return null;
      }
      words.set(word, rating);
    }
  }

  return { name: raw.name, words };
}

function rejected(issues: readonly ValidationIssue[]): WordBankValidationResult {
  return { ok: false, issues };
}
