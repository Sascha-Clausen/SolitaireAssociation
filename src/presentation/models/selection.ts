import type { GameState } from '@/domain/models/game-state';
import type { CardId } from '@/domain/value-objects/card-id';

/** The card the player has selected and where it sits. Presentation state only. */
export type Selection =
  | { readonly kind: 'tableau'; readonly cardId: CardId; readonly columnIndex: number }
  | { readonly kind: 'waste'; readonly cardId: CardId };

/**
 * Finds a selectable card: the top of the waste pile or any card in a tableau column. Cards in
 * the foundation, the draw pile, or deeper in the waste pile cannot be selected.
 */
export function locateSelection(state: GameState, cardId: CardId): Selection | null {
  const topWaste = state.wastePile[state.wastePile.length - 1];
  if (topWaste === cardId) {
    return { kind: 'waste', cardId };
  }

  for (let columnIndex = 0; columnIndex < state.tableau.length; columnIndex += 1) {
    if (state.tableau[columnIndex].includes(cardId)) {
      return { kind: 'tableau', cardId, columnIndex };
    }
  }

  return null;
}
