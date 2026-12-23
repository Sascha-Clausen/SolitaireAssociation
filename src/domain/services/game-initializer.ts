import { createEmptyFoundationSlot } from '../entities/foundation-slot';
import type { Card } from '../entities/card';
import type { LevelDefinition } from '../models/level-definition';
import type { CardId } from '../value-objects/card-id';
import { GAME_STATUS } from '../value-objects/game-status';
import type { GameState } from '../models/game-state';

/**
 * Builds a fresh runtime state from an immutable, already-validated level definition.
 *
 * Arrays and card objects are copied so later reducer updates cannot mutate the level.
 */
export function initializeGameState(level: LevelDefinition): GameState {
  const cards = Object.create(null) as Record<CardId, Card>;
  for (const card of level.cards) {
    cards[card.id] = { ...card };
  }
  // A lock is face-down until its keys are collected, even when it is dealt as a column top.
  for (const lock of level.locks ?? []) {
    cards[lock.cardId] = { ...cards[lock.cardId], faceUp: false };
  }

  return {
    levelId: level.id,
    status: GAME_STATUS.PLAYING,
    categories: level.categories.map((category) => ({ ...category })),
    cards,
    tableau: level.tableau.map((column) => [...column]),
    drawPile: [...level.drawPile],
    wastePile: [],
    foundation: Array.from({ length: level.foundationSlots }, () => createEmptyFoundationSlot()),
    completedCategoryIds: [],
    removedCardIds: [],
    movesRemaining: level.moves,
    locks: (level.locks ?? []).map((lock) => ({ ...lock, keyCardIds: [...lock.keyCardIds] })),
    collectedKeyIds: [],
    savedWordIds: {},
  };
}
