import type { GameState } from '@/domain/models/game-state';
import type { CardId } from '@/domain/value-objects/card-id';

/** Every card on the board, in the piles, foundation and saved words. Removed cards are left out. */
export function collectActiveCardIds(state: GameState): CardId[] {
  return [
    ...state.tableau.flat(),
    ...state.drawPile,
    ...state.wastePile,
    ...state.foundation.flatMap((slot) =>
      slot.categoryCardId === null
        ? slot.assignedWordIds
        : [slot.categoryCardId, ...slot.assignedWordIds],
    ),
    ...Object.values(state.savedWordIds).flat(),
  ];
}
