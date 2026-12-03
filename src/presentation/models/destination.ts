import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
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

  return card.type === 'category'
    ? { type: 'ACTIVATE_CATEGORY', cardId: selection.cardId, slotIndex: destination.slotIndex }
    : { type: 'ASSIGN_WORD', cardId: selection.cardId, slotIndex: destination.slotIndex };
}
