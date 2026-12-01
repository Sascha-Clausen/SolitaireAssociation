import type { GameState } from '../models/game-state';
import type { CategoryId } from '../value-objects/category-id';
import { GAME_STATUS, type GameStatus } from '../value-objects/game-status';

export function isCategoryComplete(state: GameState, categoryId: CategoryId): boolean {
  return state.completedCategoryIds.includes(categoryId);
}

export function isLevelComplete(state: GameState): boolean {
  return state.categories.every((category) => state.completedCategoryIds.includes(category.id));
}

/**
 * Applies the status precedence from `docs/game-rules.md` section 10.2:
 * `LEVEL_COMPLETED` > `OUT_OF_MOVES` > `PLAYING`.
 */
export function resolveGameStatus(state: GameState): GameStatus {
  if (isLevelComplete(state)) {
    return GAME_STATUS.LEVEL_COMPLETED;
  }

  if (state.movesRemaining === 0) {
    return GAME_STATUS.OUT_OF_MOVES;
  }

  return GAME_STATUS.PLAYING;
}

/**
 * True when the slot holds an active category and every required word has been assigned.
 */
export function isSlotReadyToComplete(state: GameState, slotIndex: number): boolean {
  const slot = state.foundation[slotIndex];
  if (!slot || slot.categoryCardId === null) {
    return false;
  }

  const categoryCard = state.cards[slot.categoryCardId];
  if (!categoryCard || categoryCard.type !== 'category') {
    return false;
  }

  const category = state.categories.find((candidate) => candidate.id === categoryCard.categoryId);
  if (!category) {
    return false;
  }

  return slot.assignedWordIds.length >= category.requiredCount;
}
