import type { Card } from '../entities/card';
import type { Category } from '../entities/category';
import { unsafeCardId } from '../value-objects/card-id';
import { unsafeCategoryId } from '../value-objects/category-id';
import type { Band } from './difficulty-config';
import type { Random } from './random';
import {
  isNeverTogether,
  MIN_WORDS_PER_CATEGORY,
  wordSlug,
  type WordBank,
  type WordBankCategory,
} from './word-bank';
import { wordsWithin, type WordRating } from './word-ratings';

export type SelectWordsOptions = {
  /** Categories are added until their cards, `Σ (1 + requiredCount)`, reach this many. */
  readonly minCards: number;
  /** Each category draws its word count from this band, capped at the words it has. */
  readonly wordsPerCategory: Band;
  /** Words and category names rated above this are left out. */
  readonly maxWordRating: WordRating;
  /** Category IDs to leave out, such as the previous level's. */
  readonly avoid: readonly string[];
};

export type SelectedWords = {
  readonly categories: readonly Category[];
  /** Per category, its category card and then its word cards. All face-up, as in the solved end state. */
  readonly cards: readonly Card[];
};

type Pick = {
  readonly source: WordBankCategory;
  /** The source's words within `maxWordRating`. */
  readonly words: readonly string[];
  readonly requiredCount: number;
};

/**
 * Picks the categories and words of a generated level (`docs/generation.md` §3.1). Returns null
 * when no compatible categories reach `minCards`.
 */
export function selectWords(
  wordBank: WordBank,
  options: SelectWordsOptions,
  random: Random,
): SelectedWords | null {
  const order = random.shuffle(wordBank.categories);
  const withoutAvoided = order.filter((candidate) => !options.avoid.includes(candidate.id));

  // `avoid` is dropped when the remaining categories cannot make up a level.
  const picked =
    pickUntilTarget(withoutAvoided, wordBank, options, random) ??
    pickUntilTarget(order, wordBank, options, random);
  if (picked === null) {
    return null;
  }

  const categories: Category[] = [];
  const cards: Card[] = [];
  for (const { source, words, requiredCount } of picked) {
    const categoryId = unsafeCategoryId(source.id);
    categories.push({ id: categoryId, name: source.name, requiredCount });
    cards.push({
      id: unsafeCardId(`category-${source.id}`),
      type: 'category',
      categoryId,
      name: source.name,
      faceUp: true,
    });

    for (const text of random.shuffle(words).slice(0, requiredCount)) {
      cards.push({
        id: unsafeCardId(`word-${source.id}-${wordSlug(text)}`),
        type: 'word',
        categoryId,
        text,
        faceUp: true,
      });
    }
  }

  return { categories, cards };
}

/**
 * Takes candidates in order, skipping any marked never together with one already taken or left with
 * too few words within `maxWordRating`, and draws each one's word count, until the cards reach
 * `minCards`.
 */
function pickUntilTarget(
  candidates: readonly WordBankCategory[],
  { neverTogether }: WordBank,
  { minCards, wordsPerCategory, maxWordRating }: SelectWordsOptions,
  random: Random,
): Pick[] | null {
  const picked: Pick[] = [];
  let cards = 0;
  for (const candidate of candidates) {
    if (cards >= minCards) {
      break;
    }
    const words = wordsWithin(candidate, maxWordRating);
    if (
      words.length >= MIN_WORDS_PER_CATEGORY &&
      !picked.some(({ source }) => isNeverTogether(neverTogether, source.id, candidate.id))
    ) {
      const requiredCount = Math.min(
        random.nextInt(wordsPerCategory.min, wordsPerCategory.max),
        words.length,
      );
      picked.push({ source: candidate, words, requiredCount });
      cards += requiredCount + 1;
    }
  }

  return cards >= minCards ? picked : null;
}
