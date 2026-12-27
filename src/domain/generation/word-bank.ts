import {
  isNonEmptyString,
  isPositiveInteger,
  isRecord,
  validationIssue,
  type ValidationIssue,
  type ValidationIssueCode,
} from '../models/validation';
import type { WordRating } from './word-ratings';

export type WordBankCategory = {
  readonly id: string;
  readonly name: string;
  readonly words: readonly string[];
  /** How well known the name is; set by `rateWordBank`, absent in an unrated bank. */
  readonly nameRating?: WordRating;
  /** One rating per word, in the order of `words`; set and absent together with `nameRating`. */
  readonly wordRatings?: readonly WordRating[];
};

export type WordBank = {
  readonly version: number;
  /** The language the words are in; it picks the rule a word is checked with. */
  readonly language: Language;
  readonly categories: readonly WordBankCategory[];
  readonly neverTogether: readonly (readonly [string, string])[];
};

export type WordBankValidationResult =
  | { readonly ok: true; readonly wordBank: WordBank }
  | { readonly ok: false; readonly issues: readonly ValidationIssue[] };

/**
 * A little more than the most categories a difficulty can need: 19, for the 75 cards of Medium and
 * Hard (25 in the tableau, 50 in the draw pile) with every category at the fewest words, 3.
 */
const MIN_CATEGORIES = 21;

/**
 * The fewest words a bank category may hold. The import leaves out a new category with fewer
 * (`docs/generation.md` section 8).
 */
export const MIN_WORDS_PER_CATEGORY = 3;

const KEBAB_CASE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** The languages the app is available in, German first: it is the default (`docs/game-rules.md` §12.7). */
export const LANGUAGES = ['de', 'en'] as const;

export type Language = (typeof LANGUAGES)[number];

export const isLanguage = (value: unknown): value is Language =>
  (LANGUAGES as readonly unknown[]).includes(value);

/** Letters, one or two words joined by a single space or hyphen: ASCII for English, plus umlauts and ß for German. */
export const PLAIN_WORD: Readonly<Record<Language, RegExp>> = {
  en: /^[A-Za-z]+([ -][A-Za-z]+)?$/,
  de: /^[A-Za-zÄÖÜäöüß]+([ -][A-Za-zÄÖÜäöüß]+)?$/,
};

/**
 * A word's slug, as used in its card ID `word-<categoryId>-<slug>`: the text in lower case with
 * the space replaced by a hyphen (`Ice Cream` → `ice-cream`).
 */
export function wordSlug(text: string): string {
  return text.toLowerCase().replace(' ', '-');
}

/** The pairs of each `neverTogether` list as keys, built once: the huge bank has thousands. */
const pairKeysByList = new WeakMap<WordBank['neverTogether'], ReadonlySet<string>>();

function pairKeysOf(neverTogether: WordBank['neverTogether']): ReadonlySet<string> {
  let keys = pairKeysByList.get(neverTogether);
  if (keys === undefined) {
    keys = new Set(neverTogether.map(([first, second]) => pairKey(first, second)));
    pairKeysByList.set(neverTogether, keys);
  }

  return keys;
}

/** The key of an unordered pair of category IDs, the same in either order. */
function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** True when the pair of category IDs is marked never together, in either order. */
export function isNeverTogether(
  neverTogether: WordBank['neverTogether'],
  a: string,
  b: string,
): boolean {
  return pairKeysOf(neverTogether).has(pairKey(a, b));
}

/** Checks a bank read from a file; the bank names its own language, and that picks the word rule. */
export function validateWordBank(raw: unknown): WordBankValidationResult {
  if (!isRecord(raw)) {
    return rejected([
      validationIssue('WORD_BANK_NOT_OBJECT', 'wordBank', 'A word bank must be an object.'),
    ]);
  }

  // The rules below read typed fields, so they only run on a well-formed bank.
  const shape = parseWordBankShape(raw);
  if (!shape.ok) {
    return rejected(shape.issues);
  }

  const wordBank = shape.wordBank;

  // Reported alone: too small a bank can never offer a compatible set either.
  if (wordBank.categories.length < MIN_CATEGORIES) {
    return rejected([
      validationIssue(
        'WORD_BANK_TOO_FEW_CATEGORIES',
        'categories',
        `A word bank needs at least ${MIN_CATEGORIES} categories.`,
      ),
    ]);
  }

  const issues = [
    ...findDuplicateField(wordBank.categories, 'id', 'WORD_BANK_CATEGORY_ID_DUPLICATE'),
    ...findDuplicateField(wordBank.categories, 'name', 'WORD_BANK_CATEGORY_NAME_DUPLICATE'),
    ...findShortCategories(wordBank.categories),
    ...findDuplicateWords(wordBank.categories),
    ...findInvalidNeverTogether(wordBank),
    ...findNoCompatibleSet(wordBank),
  ];

  return issues.length > 0 ? rejected(issues) : { ok: true, wordBank };
}

function rejected(issues: readonly ValidationIssue[]): WordBankValidationResult {
  return { ok: false, issues };
}

/**
 * Checks the shape of the untrusted bank and, when it is well formed, builds a fresh
 * `WordBank` from the checked fields in a single pass, so unknown extra properties do not survive.
 */
function parseWordBankShape({
  version,
  language,
  categories,
  neverTogether,
}: Record<string, unknown>): WordBankValidationResult {
  const issues: ValidationIssue[] = [];

  // Without a known language there is no word rule, so the words are not checked at all.
  let validLanguage: Language | undefined;
  if (isLanguage(language)) {
    validLanguage = language;
  } else {
    issues.push(
      validationIssue(
        'WORD_BANK_LANGUAGE_INVALID',
        'language',
        `The language must be one of ${LANGUAGES.join(', ')}.`,
      ),
    );
  }

  let validVersion = 0;
  if (isPositiveInteger(version)) {
    validVersion = version;
  } else {
    issues.push(
      validationIssue(
        'WORD_BANK_VERSION_INVALID',
        'version',
        'The version must be a positive integer.',
      ),
    );
  }

  const parsedCategories: WordBankCategory[] = [];
  if (Array.isArray(categories)) {
    categories.forEach((category, index) => {
      const parsed = parseCategoryShape(category, index, issues, validLanguage);
      if (parsed !== undefined) {
        parsedCategories.push(parsed);
      }
    });
  } else {
    issues.push(
      validationIssue('WORD_BANK_CATEGORIES_INVALID', 'categories', 'Categories must be an array.'),
    );
  }

  const parsedNeverTogether: (readonly [string, string])[] = [];
  if (Array.isArray(neverTogether)) {
    neverTogether.forEach((entry, index) => {
      const parsed = parseNeverTogetherEntry(entry, index, issues);
      if (parsed !== undefined) {
        parsedNeverTogether.push(parsed);
      }
    });
  } else {
    issues.push(
      validationIssue(
        'WORD_BANK_NEVER_TOGETHER_INVALID',
        'neverTogether',
        'neverTogether must be an array.',
      ),
    );
  }

  if (issues.length > 0 || validLanguage === undefined) {
    return rejected(issues);
  }

  return {
    ok: true,
    wordBank: {
      version: validVersion,
      language: validLanguage,
      categories: parsedCategories,
      neverTogether: parsedNeverTogether,
    },
  };
}

function parseCategoryShape(
  category: unknown,
  index: number,
  issues: ValidationIssue[],
  language: Language | undefined,
): WordBankCategory | undefined {
  const path = `categories[${index}]`;

  if (!isRecord(category)) {
    issues.push(
      validationIssue('WORD_BANK_CATEGORY_INVALID', path, 'A category must be an object.'),
    );
    return undefined;
  }

  const { id, name, words } = category;
  let valid = true;

  let validId = '';
  if (typeof id === 'string' && KEBAB_CASE.test(id)) {
    validId = id;
  } else {
    valid = false;
    issues.push(
      validationIssue(
        'WORD_BANK_CATEGORY_ID_INVALID',
        `${path}.id`,
        'A category ID must be kebab-case.',
      ),
    );
  }

  let validName = '';
  if (isNonEmptyString(name)) {
    validName = name;
  } else {
    valid = false;
    issues.push(
      validationIssue(
        'WORD_BANK_CATEGORY_NAME_INVALID',
        `${path}.name`,
        'A category name must be a non-empty string.',
      ),
    );
  }

  if (!Array.isArray(words)) {
    issues.push(
      validationIssue('WORD_BANK_WORDS_INVALID', `${path}.words`, 'Words must be an array.'),
    );
    return undefined;
  }

  const parsedWords: string[] = [];
  words.forEach((word, wordIndex) => {
    if (language === undefined) {
      // The language issue is already reported.
    } else if (typeof word === 'string' && PLAIN_WORD[language].test(word)) {
      parsedWords.push(word);
    } else {
      valid = false;
      issues.push(
        validationIssue(
          'WORD_BANK_WORD_INVALID',
          `${path}.words[${wordIndex}]`,
          `A word must be plain ${language === 'de' ? 'German' : 'English'}, one or two words.`,
        ),
      );
    }
  });

  return valid ? { id: validId, name: validName, words: parsedWords } : undefined;
}

function parseNeverTogetherEntry(
  entry: unknown,
  index: number,
  issues: ValidationIssue[],
): readonly [string, string] | undefined {
  if (!isPairOfStrings(entry)) {
    issues.push(
      validationIssue(
        'WORD_BANK_NEVER_TOGETHER_INVALID',
        `neverTogether[${index}]`,
        'An entry must be a pair of category IDs.',
      ),
    );
    return undefined;
  }

  return [entry[0], entry[1]];
}

function isPairOfStrings(value: unknown): value is [string, string] {
  return (
    Array.isArray(value) && value.length === 2 && value.every((item) => typeof item === 'string')
  );
}

/** Category IDs and names are each unique across the bank, compared exactly. */
function findDuplicateField(
  categories: readonly WordBankCategory[],
  field: 'id' | 'name',
  code: ValidationIssueCode,
): ValidationIssue[] {
  const seen = new Set<string>();

  return categories.flatMap((category, index) => {
    const value = category[field];

    if (!seen.has(value)) {
      seen.add(value);
      return [];
    }

    return [
      validationIssue(
        code,
        `categories[${index}].${field}`,
        `The category ${field} "${value}" is repeated.`,
      ),
    ];
  });
}

function findShortCategories(categories: readonly WordBankCategory[]): ValidationIssue[] {
  return categories.flatMap((category, index) =>
    category.words.length < MIN_WORDS_PER_CATEGORY
      ? [
          validationIssue(
            'WORD_BANK_TOO_FEW_WORDS',
            `categories[${index}].words`,
            `A category needs at least ${MIN_WORDS_PER_CATEGORY} words.`,
          ),
        ]
      : [],
  );
}

/** Word text is unique across the bank, ignoring case; a word slug is unique within its category. */
function findDuplicateWords(categories: readonly WordBankCategory[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const texts = new Set<string>();

  categories.forEach((category, categoryIndex) => {
    const slugs = new Set<string>();

    category.words.forEach((word, wordIndex) => {
      const path = `categories[${categoryIndex}].words[${wordIndex}]`;
      const text = word.toLowerCase();
      const slug = wordSlug(word);

      if (texts.has(text)) {
        issues.push(
          validationIssue('WORD_BANK_WORD_DUPLICATE', path, `The word "${word}" is repeated.`),
        );
      } else if (slugs.has(slug)) {
        issues.push(
          validationIssue(
            'WORD_BANK_WORD_SLUG_DUPLICATE',
            path,
            `The word "${word}" repeats the slug "${slug}".`,
          ),
        );
      }

      texts.add(text);
      slugs.add(slug);
    });
  });

  return issues;
}

/** Every `neverTogether` entry names two different existing categories. */
function findInvalidNeverTogether({ categories, neverTogether }: WordBank): ValidationIssue[] {
  const ids = new Set(categories.map((category) => category.id));

  return neverTogether.flatMap(([first, second], index) => {
    const path = `neverTogether[${index}]`;

    if (!ids.has(first) || !ids.has(second)) {
      return [
        validationIssue(
          'WORD_BANK_NEVER_TOGETHER_UNKNOWN_CATEGORY',
          path,
          `The pair "${first}", "${second}" names a category that does not exist.`,
        ),
      ];
    }

    return first === second
      ? [
          validationIssue(
            'WORD_BANK_NEVER_TOGETHER_SAME_CATEGORY',
            path,
            `The pair names the category "${first}" twice.`,
          ),
        ]
      : [];
  });
}

/** `neverTogether` still allows `MIN_CATEGORIES` categories to be picked together. */
function findNoCompatibleSet({ categories, neverTogether }: WordBank): ValidationIssue[] {
  const conflicts = (a: string, b: string) => isNeverTogether(neverTogether, a, b);

  // Backtracking: either pick the first candidate and drop those it conflicts with, or skip it.
  const canPick = (count: number, candidates: readonly string[]): boolean => {
    if (count === 0) return true;
    if (candidates.length < count) return false;

    const [head, ...rest] = candidates;
    const compatibleWithHead = rest.filter((id) => !conflicts(head, id));

    return canPick(count - 1, compatibleWithHead) || canPick(count, rest);
  };

  const ids = categories.map((category) => category.id);
  // Enough categories in no pair answer it at once; the search is slow on a bank of over 1000.
  const paired = new Set(neverTogether.flat());
  const unpaired = ids.filter((id) => !paired.has(id)).length;

  return unpaired >= MIN_CATEGORIES || canPick(MIN_CATEGORIES, ids)
    ? []
    : [
        validationIssue(
          'WORD_BANK_NO_COMPATIBLE_CATEGORY_SET',
          'neverTogether',
          `No ${MIN_CATEGORIES} categories can be picked together.`,
        ),
      ];
}
