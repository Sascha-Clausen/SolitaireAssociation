import type { GameState } from '../models/game-state';
import type { CardId } from '../value-objects/card-id';
import { GAME_STATUS } from '../value-objects/game-status';
import { getActiveCategoryId, isFoundationSlotEmpty } from './foundation';
import { isLocked } from './locks';
import { getMovableTableauStack } from './stack';
import { validateTableauDestination } from './tableau';

/**
 * The stuck rule (`docs/game-rules.md` §8.6): a fast heuristic on the state alone, not a search.
 * When in doubt it says stuck. Everything here is pure.
 */

/** Whether the card could be activated or assigned, were it free. */
function canGoToFoundation(state: GameState, cardId: CardId): boolean {
  const card = state.cards[cardId];
  if (!card) {
    return false;
  }

  if (card.type === 'category') {
    return state.foundation.some(isFoundationSlotEmpty);
  }

  const category = state.categories.find((candidate) => candidate.id === card.categoryId);
  return state.foundation.some(
    (slot, slotIndex) =>
      category !== undefined &&
      getActiveCategoryId(state, slotIndex) === category.id &&
      slot.assignedWordIds.length < category.requiredCount,
  );
}

/** Column tops, then every waste and draw pile card: the draw pile can be cycled. */
function freeCardIds(state: GameState): CardId[] {
  const tops = state.tableau.flatMap((column) => {
    const top = column[column.length - 1];
    return top !== undefined && state.cards[top]?.faceUp && !isLocked(state, top) ? [top] : [];
  });

  return [...tops, ...state.wastePile, ...state.drawPile];
}

/**
 * Whether a tableau move exposes a face-down card, empties a column, or uncovers a card that can
 * then go to the foundation.
 */
function hasUsefulTableauMove(state: GameState): boolean {
  return state.tableau.some((column, from) => {
    const top = column[column.length - 1];
    if (top === undefined) {
      return false;
    }

    const stack = getMovableTableauStack(state, from, top);
    if (!stack.ok) {
      return false;
    }

    const { categoryId } = state.cards[top];
    const below = column[stack.cardIndex - 1];

    return state.tableau.some((destination, to) => {
      if (!validateTableauDestination(state, to, categoryId, from).ok) {
        return false;
      }
      if (below === undefined) {
        // A whole column only changes something when it joins another column.
        return destination.length > 0;
      }
      if (!state.cards[below].faceUp) {
        return !isLocked(state, below);
      }
      return canGoToFoundation(state, below);
    });
  });
}

function pileCardFitsTableau(state: GameState): boolean {
  return [...state.wastePile, ...state.drawPile].some((cardId) =>
    state.tableau.some(
      (_column, columnIndex) =>
        validateTableauDestination(state, columnIndex, state.cards[cardId].categoryId, null).ok,
    ),
  );
}

/** True when no useful move is left. False for any game that is not `PLAYING`. */
export function isStuck(state: GameState): boolean {
  return (
    state.status === GAME_STATUS.PLAYING &&
    !freeCardIds(state).some((cardId) => canGoToFoundation(state, cardId)) &&
    !hasUsefulTableauMove(state) &&
    !pileCardFitsTableau(state)
  );
}

/** Stuck, and at least one slot holds a category card: Send back has a target. */
export function canSendBack(state: GameState): boolean {
  return isStuck(state) && state.foundation.some((slot) => slot.categoryCardId !== null);
}
