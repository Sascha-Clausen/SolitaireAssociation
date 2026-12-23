import type { Card } from '@/domain/entities/card';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { unsafeCardId } from '@/domain/value-objects/card-id';
import { unsafeCategoryId } from '@/domain/value-objects/category-id';
import { deepClone } from '@tests/support/fixtures/deep-freeze';

export const TEST_CATEGORY_IDS = {
  flowers: unsafeCategoryId('flowers'),
  pets: unsafeCategoryId('pets'),
} as const;

export const TEST_CARD_IDS = {
  categoryFlowers: unsafeCardId('category-flowers'),
  tulip: unsafeCardId('word-flowers-tulip'),
  rose: unsafeCardId('word-flowers-rose'),
  categoryPets: unsafeCardId('category-pets'),
  dog: unsafeCardId('word-pets-dog'),
  cat: unsafeCardId('word-pets-cat'),
} as const;

/** A Custom game's ID, so a save of any fixture level passes the real repository. */
export const FIXTURE_LEVEL_ID = 'gen-custom-1';

/**
 * A small but complete level used by domain tests.
 *
 * Two categories with two words each, three tableau columns, two foundation slots, and two
 * cards in the draw pile.
 */
export function createValidLevel(): LevelDefinition {
  const cards: readonly Card[] = [
    {
      id: TEST_CARD_IDS.categoryFlowers,
      type: 'category',
      categoryId: TEST_CATEGORY_IDS.flowers,
      name: 'Flowers',
      faceUp: false,
    },
    {
      id: TEST_CARD_IDS.tulip,
      type: 'word',
      categoryId: TEST_CATEGORY_IDS.flowers,
      text: 'Tulip',
      faceUp: true,
    },
    {
      id: TEST_CARD_IDS.rose,
      type: 'word',
      categoryId: TEST_CATEGORY_IDS.flowers,
      text: 'Rose',
      faceUp: false,
    },
    {
      id: TEST_CARD_IDS.categoryPets,
      type: 'category',
      categoryId: TEST_CATEGORY_IDS.pets,
      name: 'Pets',
      faceUp: true,
    },
    {
      id: TEST_CARD_IDS.dog,
      type: 'word',
      categoryId: TEST_CATEGORY_IDS.pets,
      text: 'Dog',
      faceUp: false,
    },
    {
      id: TEST_CARD_IDS.cat,
      type: 'word',
      categoryId: TEST_CATEGORY_IDS.pets,
      text: 'Cat',
      faceUp: true,
    },
  ];

  return {
    id: FIXTURE_LEVEL_ID,
    name: 'Test Level',
    moves: 20,
    foundationSlots: 2,
    categories: [
      { id: TEST_CATEGORY_IDS.flowers, name: 'Flowers', requiredCount: 2 },
      { id: TEST_CATEGORY_IDS.pets, name: 'Pets', requiredCount: 2 },
    ],
    cards,
    tableau: [
      [TEST_CARD_IDS.categoryFlowers, TEST_CARD_IDS.tulip],
      [TEST_CARD_IDS.categoryPets],
      [TEST_CARD_IDS.cat],
    ],
    drawPile: [TEST_CARD_IDS.rose, TEST_CARD_IDS.dog],
  };
}

export type RawCategory = {
  id: unknown;
  name: unknown;
  requiredCount: unknown;
};

export type RawCard = {
  id: unknown;
  type: unknown;
  categoryId: unknown;
  text?: unknown;
  name?: unknown;
  faceUp: unknown;
};

export type RawLevel = {
  id: unknown;
  name: unknown;
  moves: unknown;
  foundationSlots: unknown;
  categories: RawCategory[];
  cards: RawCard[];
  tableau: unknown[][];
  drawPile: unknown[];
};

/**
 * A mutable, structurally-typed copy of the valid fixture for negative validation tests.
 */
export function createRawLevel(): RawLevel {
  return deepClone(createValidLevel()) as unknown as RawLevel;
}

export function findRawCategory(level: RawLevel, id: string): RawCategory {
  const category = level.categories.find((candidate) => candidate.id === id);
  if (!category) {
    throw new Error(`Test fixture category not found: ${id}`);
  }
  return category;
}

export function findRawCard(level: RawLevel, id: string): RawCard {
  const card = level.cards.find((candidate) => candidate.id === id);
  if (!card) {
    throw new Error(`Test fixture card not found: ${id}`);
  }
  return card;
}
