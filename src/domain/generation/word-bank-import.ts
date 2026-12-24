/**
 * The pure parser and merge for a levels text file, the input of `npm run import:word-bank`
 * (`docs/generation.md` section 8). The parser reads the category lines and reports every other
 * line that is neither a level heading nor blank. The merge adds the categories to a word bank.
 */

import {
  MIN_WORDS_PER_CATEGORY,
  PLAIN_WORD,
  type WordBank,
  type WordBankCategory,
} from './word-bank';

export type LevelsTextCategory = {
  readonly name: string;
  readonly words: readonly string[];
  /** The 1-based line of the file the category is on. */
  readonly line: number;
};

export type LevelsTextError = {
  /** The 1-based line of the file. */
  readonly line: number;
  /** The line, trimmed. */
  readonly text: string;
};

export type LevelsTextParseResult =
  | { readonly ok: true; readonly categories: readonly LevelsTextCategory[] }
  | { readonly ok: false; readonly errors: readonly LevelsTextError[] };

/** An existing category that gained words; `name` is the bank's name. */
export type ExtendedCategory = {
  readonly id: string;
  readonly name: string;
  readonly added: readonly string[];
};

/**
 * A word the merge left out. A duplicate names the category that holds the word as `owner`; an
 * invalid word has no `owner` key at all.
 */
export type SkippedWord = {
  /**
   * The category the word was in, by the name the merge holds it: the bank's name for an extended
   * category, the file's name for a new one, as first written.
   */
  readonly category: string;
  /** The word as written in the file. */
  readonly word: string;
  readonly reason: 'invalid' | 'duplicate';
  /** The name of the category that holds the word. Set only for a duplicate. */
  readonly owner?: string;
};

/** A file category left out of the bank, with the words it had after the skips. */
export type DroppedCategory = {
  readonly name: string;
  readonly words: readonly string[];
};

/** What a merge added to the bank and what it left out. */
export type WordBankImportReport = {
  readonly newCategories: readonly WordBankCategory[];
  readonly extendedCategories: readonly ExtendedCategory[];
  readonly skippedWords: readonly SkippedWord[];
  readonly droppedCategories: readonly DroppedCategory[];
  /** Pairs of category IDs to consider for `neverTogether`. Suggested only, never added. */
  readonly suggestedNeverTogether: readonly (readonly [string, string])[];
};

const BYTE_ORDER_MARK = /^\uFEFF/;

/** `Word Solitaire Associations Level <n>:`, the line that starts a level. */
const LEVEL_HEADING = /^Word Solitaire Associations Level \d+:$/;

/**
 * The category lines in file order, or, when a line is neither a level heading, blank nor a
 * category line, every such line as an error (`docs/generation.md` section 8). Accepts CRLF and LF
 * line endings and a leading UTF-8 BOM.
 */
export function parseLevelsText(text: string): LevelsTextParseResult {
  const categories: LevelsTextCategory[] = [];
  const errors: LevelsTextError[] = [];

  text
    .replace(BYTE_ORDER_MARK, '')
    .split(/\r?\n/)
    .forEach((rawLine, index) => {
      const line = rawLine.trim();
      const lineNumber = index + 1;

      if (line === '' || LEVEL_HEADING.test(line)) {
        return;
      }

      const category = parseCategoryLine(line, lineNumber);

      if (category === undefined) {
        errors.push({ line: lineNumber, text: line });
      } else {
        categories.push(category);
      }
    });

  return errors.length > 0 ? { ok: false, errors } : { ok: true, categories };
}

/**
 * `<name> : <word>, <word>, ...`, split on the first colon and then on commas. Undefined when the
 * line has no colon or no name. A word part that is empty is dropped.
 */
function parseCategoryLine(line: string, lineNumber: number): LevelsTextCategory | undefined {
  const colon = line.indexOf(':');

  if (colon === -1) {
    return undefined;
  }

  const name = collapseSpaces(line.slice(0, colon));

  if (name === '') {
    return undefined;
  }

  const words = line
    .slice(colon + 1)
    .split(',')
    .map(collapseSpaces)
    .filter((word) => word !== '');

  return { name, words, line: lineNumber };
}

/** Trims a part and collapses its inner whitespace to one space. */
function collapseSpaces(part: string): string {
  return part.trim().replace(/\s+/g, ' ');
}

/**
 * The ID a category gets from its name: lower case, each run of characters other than `a-z` and
 * `0-9` as one hyphen, and no hyphen at either end (`Hot dog` → `hot-dog`).
 */
export function categoryIdFromName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Merges the file's categories into a copy of the bank (`docs/generation.md` section 8). A file
 * category joins the category, in the bank or earlier in the file, with the same name ignoring case
 * or the same derived ID; otherwise it starts a new category. A word is added unless it is not
 * plain text of the bank's language, its category already holds it ignoring case, or another
 * category holds it, in the bank or earlier in the file. A new category left with fewer than
 * `MIN_WORDS_PER_CATEGORY` words is left out, and its words are not held, so a later category can
 * take them. Each skipped duplicate suggests its pair of categories as a `neverTogether` pair,
 * once, unless a category left out is involved. The input bank is not changed.
 */
export function mergeWordBank(
  wordBank: WordBank,
  categories: readonly LevelsTextCategory[],
): { readonly wordBank: WordBank; readonly report: WordBankImportReport } {
  const pass = mergeLeavingOutShort(wordBank, categories);
  const kept = pass.created.filter((category) => !category.leftOut);
  const dropped = pass.created.filter((category) => category.leftOut);

  return {
    wordBank: { ...wordBank, categories: [...pass.existing, ...kept].map(toCategory) },
    report: {
      newCategories: kept.map(toCategory),
      extendedCategories: pass.existing
        .filter((category) => category.added.length > 0)
        .map(({ id, name, added }) => ({ id, name, added })),
      skippedWords: pass.skippedWords,
      droppedCategories: dropped.map(({ name, words }) => ({ name, words })),
      suggestedNeverTogether: pass.suggestedNeverTogether,
    },
  };
}

/**
 * Merges the file again and again until no new category is short, leaving out the earliest short
 * one each time. One at a time, because a category left out frees its words for the categories
 * after it, and only those: leaving out every short category in one pass would also drop a later
 * one that the freed words would have lifted to the minimum.
 */
function mergeLeavingOutShort(
  wordBank: WordBank,
  categories: readonly LevelsTextCategory[],
): MergePass {
  const leftOut = new Set<string>();
  let pass = mergePass(wordBank, categories, leftOut);
  let short = findShortCategory(pass);

  while (short !== undefined) {
    leftOut.add(short.id);
    pass = mergePass(wordBank, categories, leftOut);
    short = findShortCategory(pass);
  }

  return pass;
}

/** The earliest new category that is not left out yet and has fewer than the minimum words. */
function findShortCategory({ created }: MergePass): MergingCategory | undefined {
  return created.find(
    (category) => !category.leftOut && category.words.length < MIN_WORDS_PER_CATEGORY,
  );
}

/** What one pass over the file produced. */
type MergePass = {
  /** The bank's categories, with the words the file added to them. */
  readonly existing: readonly MergingCategory[];
  /** The file's new categories, in the order the file first names them. */
  readonly created: readonly MergingCategory[];
  readonly skippedWords: readonly SkippedWord[];
  readonly suggestedNeverTogether: readonly (readonly [string, string])[];
};

/**
 * One pass over the file, in file order. A category in `leftOut` holds no words, so it blocks no
 * later word, but its own words are still read, so its skips are reported.
 */
function mergePass(
  wordBank: WordBank,
  categories: readonly LevelsTextCategory[],
  leftOut: ReadonlySet<string>,
): MergePass {
  const existingCount = wordBank.categories.length;
  // Bank categories keep their order; new ones are appended as the file first names them.
  const merged: MergingCategory[] = wordBank.categories.map((category) => ({
    id: category.id,
    name: category.name,
    words: [...category.words],
    added: [],
    leftOut: false,
  }));
  // Every word a kept category holds, lower-cased, with the category that holds it.
  const holders = new Map<string, MergingCategory>();

  for (const category of merged) {
    for (const word of category.words) {
      holders.set(word.toLowerCase(), category);
    }
  }

  const state: PassState = {
    plainWord: PLAIN_WORD[wordBank.language],
    holders,
    skippedWords: [],
    suggestedPairs: new Map<string, readonly [string, string]>(),
  };

  for (const { name, words } of categories) {
    const target = findOrStartCategory(merged, name, leftOut);

    for (const word of words) {
      mergeWord(state, target, word);
    }
  }

  return {
    existing: merged.slice(0, existingCount),
    created: merged.slice(existingCount),
    skippedWords: state.skippedWords,
    suggestedNeverTogether: [...state.suggestedPairs.values()],
  };
}

/** What one pass accumulates as it reads the file's words. */
type PassState = {
  /** The word rule of the bank's language. */
  readonly plainWord: RegExp;
  /** Every word a kept category holds, lower-cased, with the category that holds it. */
  readonly holders: Map<string, MergingCategory>;
  readonly skippedWords: SkippedWord[];
  /** The suggested pairs by `pairKey`, each in the order it was first suggested. */
  readonly suggestedPairs: Map<string, readonly [string, string]>;
};

/**
 * The category a file category joins: the first one in `merged` with its name or its derived ID,
 * which is a bank category or an earlier new one. Otherwise a new category, left out when `leftOut`
 * names its ID.
 */
function findOrStartCategory(
  merged: MergingCategory[],
  name: string,
  leftOut: ReadonlySet<string>,
): MergingCategory {
  const existing = merged.find((category) => isSameCategory(category, name));

  if (existing !== undefined) {
    return existing;
  }

  const id = categoryIdFromName(name);
  const created: MergingCategory = { id, name, words: [], added: [], leftOut: leftOut.has(id) };
  merged.push(created);

  return created;
}

/**
 * Adds one word of the file to its category, or records why the merge skips it. The first claim to
 * a word wins, so a word is held only when no category holds it yet.
 */
function mergeWord(state: PassState, target: MergingCategory, word: string): void {
  if (!state.plainWord.test(word)) {
    state.skippedWords.push({ category: target.name, word, reason: 'invalid' });
    return;
  }

  const key = word.toLowerCase();

  // Already held by this category, ignoring case: not a skip.
  if (target.words.some((held) => held.toLowerCase() === key)) {
    return;
  }

  const holder = state.holders.get(key);

  if (holder !== undefined) {
    state.skippedWords.push({
      category: target.name,
      word,
      reason: 'duplicate',
      owner: holder.name,
    });
    suggestPair(state, target, holder);
    return;
  }

  target.words.push(word);
  target.added.push(word);

  // A category left out holds no words for the categories after it.
  if (!target.leftOut) {
    state.holders.set(key, target);
  }
}

/**
 * Suggests the pair of a skipped duplicate's two categories, once, in the order first suggested. A
 * category left out is not in the bank, so it suggests no pair.
 */
function suggestPair(state: PassState, target: MergingCategory, holder: MergingCategory): void {
  if (target.leftOut) {
    return;
  }

  const key = pairKey(target.id, holder.id);

  if (!state.suggestedPairs.has(key)) {
    state.suggestedPairs.set(key, [target.id, holder.id]);
  }
}

/**
 * A category during a merge: its words so far, the words the merge added to it, and whether it is
 * left out. A category left out holds no words for the categories after it.
 */
type MergingCategory = {
  readonly id: string;
  readonly name: string;
  readonly words: string[];
  readonly added: string[];
  readonly leftOut: boolean;
};

/** A file category joins a category when the names are equal ignoring case, or the IDs are. */
function isSameCategory(category: MergingCategory, name: string): boolean {
  return equalIgnoringCase(category.name, name) || category.id === categoryIdFromName(name);
}

/** The key of an unordered pair of category IDs, the same in either order. */
function pairKey(a: string, b: string): string {
  return JSON.stringify(a < b ? [a, b] : [b, a]);
}

function equalIgnoringCase(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

function toCategory({ id, name, words }: MergingCategory): WordBankCategory {
  return { id, name, words };
}
