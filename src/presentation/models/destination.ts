import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { getMovableTableauStack } from '@/domain/rules/stack';
import type { CardId } from '@/domain/value-objects/card-id';
import type { Selection } from './selection';

export type Destination =
  | { readonly kind: 'tableau'; readonly columnIndex: number }
  | { readonly kind: 'foundation'; readonly slotIndex: number };

/**
 * Maps a selection and a tapped destination to the engine action it requests.
 * Returns `null` when no action applies (same column, or the selected card is unknown).
 * The engine still decides whether the action is legal.
 */
export function destinationAction(
  state: GameState,
  selection: Selection,
  destination: Destination,
): GameAction | null {
  if (destination.kind === 'tableau') {
    if (selection.kind === 'tableau') {
      if (selection.columnIndex === destination.columnIndex) {
        return null;
      }

      return {
        type: 'MOVE_TABLEAU_STACK',
        fromColumnIndex: selection.columnIndex,
        cardId: selection.cardId,
        toColumnIndex: destination.columnIndex,
      };
    }

    return { type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: destination.columnIndex };
  }

  const card = state.cards[selection.cardId];
  if (!card) {
    return null;
  }

  if (card.type === 'category') {
    return {
      type: 'ACTIVATE_CATEGORY',
      cardId: selection.cardId,
      slotIndex: destination.slotIndex,
    };
  }

  // A word inside a category stack selects the whole stack, so it activates the category card.
  const categoryCardId =
    selection.kind === 'tableau' ? stackCategoryCardId(state, selection) : null;
  if (categoryCardId !== null) {
    return { type: 'ACTIVATE_CATEGORY', cardId: categoryCardId, slotIndex: destination.slotIndex };
  }

  return { type: 'ASSIGN_WORD', cardId: selection.cardId, slotIndex: destination.slotIndex };
}

/** The category card of the stack a tableau selection moves, or null when it holds none. */
function stackCategoryCardId(
  state: GameState,
  selection: Extract<Selection, { kind: 'tableau' }>,
): CardId | null {
  const stack = getMovableTableauStack(state, selection.columnIndex, selection.cardId);
  if (!stack.ok) {
    return null;
  }
  return stack.stack.find((stackCardId) => state.cards[stackCardId]?.type === 'category') ?? null;
}
