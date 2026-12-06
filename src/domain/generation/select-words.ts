import type { Card } from '../entities/card';
import type { Category } from '../entities/category';
import { unsafeCardId } from '../value-objects/card-id';
import { unsafeCategoryId } from '../value-objects/category-id';
import type { Band } from './difficulty-config';
import type { Random } from './random';
import { isNeverTogether, wordSlug, type WordBank, type WordBankCategory } from './word-bank';

export type SelectWordsOptions = {
  /** Categories to pick. */
  readonly count: number;
  /** Each category draws its word count from this band, capped at the words it has. */
  readonly wordsPerCategory: Band;
  /** Category IDs to leave out, such as the previous level's. */
  readonly avoid: readonly string[];
};

export type SelectedWords = {
  readonly categories: readonly Category[];
  /** Per category, its category card and then its word cards. All face-up, as in the solved end state. */
  readonly cards: readonly Card[];
};

/**
 * Picks the categories and words of a generated level (`docs/generation.md` §3.1). Returns null when no `count` categories can be picked together.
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
    pickCompatible(withoutAvoided, wordBank, options.count) ??
    pickCompatible(order, wordBank, options.count);
  if (picked === null) {
    return null;
  }

  const categories: Category[] = [];
  const cards: Card[] = [];
  for (const source of picked) {
    const categoryId = unsafeCategoryId(source.id);
    const requiredCount = Math.min(
      random.nextInt(options.wordsPerCategory.min, options.wordsPerCategory.max),
      source.words.length,
    );
    categories.push({ id: categoryId, name: source.name, requiredCount });
    cards.push({
      id: unsafeCardId(`category-${source.id}`),
      type: 'category',
      categoryId,
      name: source.name,
      faceUp: true,
    });

    for (const text of random.shuffle(source.words).slice(0, requiredCount)) {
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

/** Takes candidates in order, skipping any marked never together with one already taken. */
function pickCompatible(
  candidates: readonly WordBankCategory[],
  { neverTogether }: WordBank,
  count: number,
): WordBankCategory[] | null {
  const picked: WordBankCategory[] = [];
  for (const candidate of candidates) {
    if (picked.length === count) {
      break;
    }
    if (!picked.some((taken) => isNeverTogether(neverTogether, taken.id, candidate.id))) {
      picked.push(candidate);
    }
  }

  return picked.length === count ? picked : null;
}
