import type { LevelDefinition } from '@/domain/models/level-definition';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { createValidLevel } from '@tests/support/fixtures/levels';

export type RawStateCard = {
  id: unknown;
  type: unknown;
  categoryId: unknown;
  text?: unknown;
  name?: unknown;
  faceUp: unknown;
};

export type RawFoundationSlot = {
  categoryCardId: unknown;
  assignedWordIds: unknown[];
};

export type RawGameState = {
  levelId: unknown;
  status: unknown;
  categories: Array<{ id: unknown; name: unknown; requiredCount: unknown }>;
  cards: Record<string, RawStateCard>;
  tableau: unknown[][];
  drawPile: unknown[];
  wastePile: unknown[];
  foundation: RawFoundationSlot[];
  completedCategoryIds: unknown[];
  removedCardIds: unknown[];
  movesRemaining: unknown;
  locks: unknown[];
  collectedKeyIds: unknown[];
  savedWordIds: Record<string, unknown[]>;
};

/**
 * A mutable, structurally-typed copy of a fresh game state for negative validator tests.
 *
 * It is built independently of `initializeGameState` so a bug in the initializer cannot hide
 * a bug in the state validator.
 */
export function createRawGameState(level: LevelDefinition = createValidLevel()): RawGameState {
  const cards: Record<string, RawStateCard> = {};
  for (const card of level.cards) {
    cards[card.id] = { ...card } as RawStateCard;
  }

  return {
    levelId: level.id,
    status: GAME_STATUS.PLAYING,
    categories: level.categories.map((category) => ({ ...category })),
    cards,
    tableau: level.tableau.map((column) => [...column]),
    drawPile: [...level.drawPile],
    wastePile: [],
    foundation: Array.from({ length: level.foundationSlots }, () => ({
      categoryCardId: null,
      assignedWordIds: [],
    })),
    completedCategoryIds: [],
    removedCardIds: [],
    movesRemaining: level.moves,
    locks: (level.locks ?? []).map((lock) => ({ ...lock, keyCardIds: [...lock.keyCardIds] })),
    collectedKeyIds: [],
    savedWordIds: {},
  };
}

export function findStateCard(state: RawGameState, cardId: string): RawStateCard {
  const card = state.cards[cardId];
  if (!card) {
    throw new Error(`Test fixture state card not found: ${cardId}`);
  }
  return card;
}

export function findFoundationSlot(state: RawGameState, slotIndex: number): RawFoundationSlot {
  const slot = state.foundation[slotIndex];
  if (!slot) {
    throw new Error(`Test fixture foundation slot not found: ${slotIndex}`);
  }
  return slot;
}

export function removeCardFromTableau(state: RawGameState, cardId: string): void {
  state.tableau = state.tableau.map((column) => column.filter((id) => id !== cardId));
}

export function removeCardFromPiles(state: RawGameState, cardId: string): void {
  state.drawPile = state.drawPile.filter((id) => id !== cardId);
  state.wastePile = state.wastePile.filter((id) => id !== cardId);
}
