import type { Card } from '../../domain/entities/card';
import type { Language } from '../../domain/generation/word-bank';
import type { LevelDefinition } from '../../domain/models/level-definition';
import { unsafeCardId, type CardId } from '../../domain/value-objects/card-id';
import { unsafeCategoryId } from '../../domain/value-objects/category-id';

type PracticeCategory = {
  readonly key: 'a' | 'b' | 'c' | 'd';
  readonly names: Readonly<Record<Language, string>>;
  readonly words: Readonly<Record<Language, readonly [string, string, string, string]>>;
};

const LEVEL_NAMES: Readonly<Record<Language, string>> = {
  en: 'Practice table',
  de: 'Übungstisch',
};

/** Short words, so a card never splits one. */
const CATEGORIES: readonly PracticeCategory[] = [
  {
    key: 'a',
    names: { en: 'Fruit', de: 'Obst' },
    words: { en: ['Apple', 'Pear', 'Plum', 'Fig'], de: ['Apfel', 'Birne', 'Kiwi', 'Feige'] },
  },
  {
    key: 'b',
    names: { en: 'Pets', de: 'Tiere' },
    words: { en: ['Dog', 'Cat', 'Fish', 'Bird'], de: ['Hund', 'Katze', 'Fisch', 'Vogel'] },
  },
  {
    key: 'c',
    names: { en: 'Colours', de: 'Farben' },
    words: { en: ['Red', 'Blue', 'Gold', 'Pink'], de: ['Rot', 'Blau', 'Gold', 'Rosa'] },
  },
  {
    key: 'd',
    names: { en: 'Tools', de: 'Geräte' },
    words: { en: ['Saw', 'Drill', 'Axe', 'File'], de: ['Säge', 'Zange', 'Beil', 'Feile'] },
  },
];

const cardId = (name: string): CardId => unsafeCardId(`practice-${name}`);

/** Everything dealt face-up; the rest of the cards are the draw pile. */
const TABLEAU: readonly (readonly CardId[])[] = [
  [cardId('a1'), cardId('a2')],
  [cardId('a3')],
  [cardId('b1')],
  [cardId('b')],
  [cardId('a')],
];

/**
 * The one hand-made level: the table of the Throw lab, never saved
 * (`docs/adr/0056-the-throw-lab-plays-a-fixed-practice-level.md`).
 */
export function practiceLevel(language: Language): LevelDefinition {
  const dealt = new Set(TABLEAU.flat());
  const cards: readonly Card[] = CATEGORIES.flatMap(({ key, names, words }): readonly Card[] => {
    const categoryId = unsafeCategoryId(`practice-${key}`);
    const category = cardId(key);
    return [
      {
        id: category,
        type: 'category',
        categoryId,
        name: names[language],
        faceUp: dealt.has(category),
      },
      ...words[language].map((text, index): Card => {
        const id = cardId(`${key}${index + 1}`);
        return { id, type: 'word', categoryId, text, faceUp: dealt.has(id) };
      }),
    ];
  });

  return {
    id: 'practice',
    name: LEVEL_NAMES[language],
    moves: 99,
    foundationSlots: 4,
    categories: CATEGORIES.map(({ key, names }) => ({
      id: unsafeCategoryId(`practice-${key}`),
      name: names[language],
      requiredCount: 4,
    })),
    cards,
    tableau: TABLEAU,
    drawPile: cards.map((card) => card.id).filter((id) => !dealt.has(id)),
  };
}
