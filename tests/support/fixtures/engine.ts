import type { Card } from '@/domain/entities/card';
import type { LockColor } from '@/domain/entities/lock';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { initializeGameState } from '@/domain/services/game-initializer';
import { validateLevelDefinition } from '@/domain/services/level-validator';
import { unsafeCardId, type CardId } from '@/domain/value-objects/card-id';
import { unsafeCategoryId, type CategoryId } from '@/domain/value-objects/category-id';
import { FIXTURE_LEVEL_ID } from '@tests/support/fixtures/levels';

export type CategorySpec = {
  readonly id: string;
  readonly name: string;
  readonly words: readonly string[];
};

export type LockSpec = {
  readonly card: string;
  readonly color: LockColor;
  readonly keys: readonly string[];
};

export type LevelSpec = {
  readonly id?: string;
  readonly name?: string;
  readonly moves?: number;
  readonly foundationSlots?: number;
  readonly categories: readonly CategorySpec[];
  readonly tableau: readonly (readonly string[])[];
  readonly drawPile: readonly string[];
  /** Explicit face-state overrides. Unlisted tableau tops default to face-up. */
  readonly faceUp?: Readonly<Record<string, boolean>>;
  /** Locks by card ID. A lock dealt as a column top stays face-up in the level. */
  readonly locks?: readonly LockSpec[];
};

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function categoryCardId(category: string): string {
  return `category-${category}`;
}

export function wordCardId(category: string, word: string): string {
  return `word-${category}-${slugify(word)}`;
}

export function cardId(value: string): CardId {
  return unsafeCardId(value);
}

export function categoryId(value: string): CategoryId {
  return unsafeCategoryId(value);
}

/**
 * Builds a valid level definition from a compact specification.
 *
 * Card IDs follow the project conventions. Face states default to face-down everywhere except
 * the top card of each tableau column, and can be overridden per card.
 */
export function createLevelFromSpec(spec: LevelSpec): LevelDefinition {
  const categories = spec.categories.map((category) => ({
    id: categoryId(category.id),
    name: category.name,
    requiredCount: category.words.length,
  }));

  const cards: Card[] = [];
  for (const category of spec.categories) {
    cards.push({
      id: cardId(categoryCardId(category.id)),
      type: 'category',
      categoryId: categoryId(category.id),
      name: category.name,
      faceUp: spec.faceUp?.[categoryCardId(category.id)] ?? false,
    });

    for (const word of category.words) {
      cards.push({
        id: cardId(wordCardId(category.id, word)),
        type: 'word',
        categoryId: categoryId(category.id),
        text: word,
        faceUp: spec.faceUp?.[wordCardId(category.id, word)] ?? false,
      });
    }
  }

  const setFaceUp = (rawId: string, faceUp: boolean) => {
    const index = cards.findIndex((card) => card.id === rawId);
    if (index === -1) {
      throw new Error(`Test level places an undefined card: ${rawId}`);
    }
    cards[index] = { ...cards[index], faceUp };
  };

  const tableau = spec.tableau.map((column) =>
    column.map((rawId, cardIndex) => {
      const isTop = cardIndex === column.length - 1;
      setFaceUp(rawId, spec.faceUp?.[rawId] ?? isTop);
      return cardId(rawId);
    }),
  );

  const drawPile = spec.drawPile.map((rawId) => {
    setFaceUp(rawId, spec.faceUp?.[rawId] ?? false);
    return cardId(rawId);
  });

  const result = validateLevelDefinition({
    id: spec.id ?? FIXTURE_LEVEL_ID,
    name: spec.name ?? 'Engine Test Level',
    moves: spec.moves ?? 40,
    foundationSlots: spec.foundationSlots ?? 2,
    categories,
    cards,
    tableau,
    drawPile,
    ...(spec.locks
      ? {
          locks: spec.locks.map((lock) => ({
            cardId: lock.card,
            color: lock.color,
            keyCardIds: lock.keys,
          })),
        }
      : {}),
  });

  if (!result.ok) {
    throw new Error(`Invalid test level:\n${JSON.stringify(result.issues, null, 2)}`);
  }

  return result.level;
}

export function createFixture(spec: LevelSpec): { level: LevelDefinition; state: GameState } {
  const level = createLevelFromSpec(spec);
  return { level, state: initializeGameState(level) };
}

/**
 * Three categories with two words each, four tableau columns, two foundation slots, and one
 * card in the draw pile. It can be completed by script.
 */
export const ENGINE_SPEC: LevelSpec = {
  name: 'Engine Level',
  moves: 40,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
    { id: 'colors', name: 'Colors', words: ['Red', 'Blue'] },
  ],
  tableau: [
    [wordCardId('flowers', 'Tulip'), categoryCardId('flowers')],
    [wordCardId('pets', 'Dog'), categoryCardId('pets')],
    [wordCardId('pets', 'Cat'), wordCardId('colors', 'Red')],
    [wordCardId('colors', 'Blue'), categoryCardId('colors')],
  ],
  drawPile: [wordCardId('flowers', 'Rose')],
};

export function createEngineFixture(): { level: LevelDefinition; state: GameState } {
  return createFixture(ENGINE_SPEC);
}

/**
 * A scripted winning line for `ENGINE_SPEC`. It exercises activation, assignment from the
 * tableau and the waste pile, drawing, category completion, and slot reuse.
 */
export function engineSolution(): GameAction[] {
  return [
    { type: 'ACTIVATE_CATEGORY', cardId: cardId(categoryCardId('flowers')), slotIndex: 0 },
    { type: 'ASSIGN_WORD', cardId: cardId(wordCardId('flowers', 'Tulip')), slotIndex: 0 },
    { type: 'DRAW_CARD' },
    { type: 'ASSIGN_WORD', cardId: cardId(wordCardId('flowers', 'Rose')), slotIndex: 0 },
    {
      type: 'MOVE_TABLEAU_STACK',
      fromColumnIndex: 2,
      cardId: cardId(wordCardId('colors', 'Red')),
      toColumnIndex: 0,
    },
    { type: 'ACTIVATE_CATEGORY', cardId: cardId(categoryCardId('pets')), slotIndex: 0 },
    { type: 'ASSIGN_WORD', cardId: cardId(wordCardId('pets', 'Dog')), slotIndex: 0 },
    { type: 'ASSIGN_WORD', cardId: cardId(wordCardId('pets', 'Cat')), slotIndex: 0 },
    { type: 'ACTIVATE_CATEGORY', cardId: cardId(categoryCardId('colors')), slotIndex: 0 },
    { type: 'ASSIGN_WORD', cardId: cardId(wordCardId('colors', 'Blue')), slotIndex: 0 },
    { type: 'ASSIGN_WORD', cardId: cardId(wordCardId('colors', 'Red')), slotIndex: 0 },
  ];
}

/**
 * Three categories with four words each, five tableau columns (two empty), three foundation
 * slots and six cards in the draw pile: the size of a small hand-made level, for tests that
 * render the whole board. Each category card starts on top of a column with two of its words.
 */
export const BLOOM_SPEC: LevelSpec = {
  name: 'First Bloom',
  moves: 80,
  foundationSlots: 3,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose', 'Daisy', 'Lily'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat', 'Rabbit', 'Parrot'] },
    { id: 'colors', name: 'Colors', words: ['Red', 'Blue', 'Yellow', 'Green'] },
  ],
  tableau: [
    [wordCardId('flowers', 'Tulip'), wordCardId('flowers', 'Rose'), categoryCardId('flowers')],
    [wordCardId('pets', 'Dog'), wordCardId('pets', 'Cat'), categoryCardId('pets')],
    [wordCardId('colors', 'Red'), wordCardId('colors', 'Blue'), categoryCardId('colors')],
    [],
    [],
  ],
  drawPile: [
    wordCardId('colors', 'Yellow'),
    wordCardId('colors', 'Green'),
    wordCardId('pets', 'Parrot'),
    wordCardId('pets', 'Rabbit'),
    wordCardId('flowers', 'Lily'),
    wordCardId('flowers', 'Daisy'),
  ],
};

export function createBloomFixture(): { level: LevelDefinition; state: GameState } {
  return createFixture(BLOOM_SPEC);
}

/**
 * One category with four words. Three words start in the draw pile in the order A, B, C
 * (bottom to next drawable), which makes the recycle order easy to assert.
 */
export const RECYCLE_SPEC: LevelSpec = {
  name: 'Recycle Level',
  moves: 20,
  foundationSlots: 1,
  categories: [{ id: 'letters', name: 'Letters', words: ['Alpha', 'Bravo', 'Charlie', 'Delta'] }],
  tableau: [[wordCardId('letters', 'Delta'), categoryCardId('letters')]],
  drawPile: [
    wordCardId('letters', 'Alpha'),
    wordCardId('letters', 'Bravo'),
    wordCardId('letters', 'Charlie'),
  ],
};

export function createRecycleFixture(): { level: LevelDefinition; state: GameState } {
  return createFixture(RECYCLE_SPEC);
}

export function setCardFaceUp(state: GameState, id: CardId, faceUp: boolean): GameState {
  const card = state.cards[id];
  if (!card) {
    throw new Error(`Test state has no card: ${id}`);
  }
  return { ...state, cards: { ...state.cards, [id]: { ...card, faceUp } } };
}
