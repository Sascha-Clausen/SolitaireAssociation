import type { GameState } from '@/domain/models/game-state';
import type { CardId } from '@/domain/value-objects/card-id';
import { setCardFaceUp } from '@tests/support/fixtures/engine';

/** Moves `wordIds` out of the tableau, draw pile and waste pile into `ownerId`'s saved words, face-up. */
export function withSavedWords(
  state: GameState,
  ownerId: CardId,
  wordIds: readonly CardId[],
): GameState {
  const moving = new Set<CardId>(wordIds);
  const faceUp = wordIds.reduce((next, wordId) => setCardFaceUp(next, wordId, true), state);

  return {
    ...faceUp,
    tableau: faceUp.tableau.map((column) => column.filter((id) => !moving.has(id))),
    drawPile: faceUp.drawPile.filter((id) => !moving.has(id)),
    wastePile: faceUp.wastePile.filter((id) => !moving.has(id)),
    savedWordIds: { ...faceUp.savedWordIds, [ownerId]: [...wordIds] },
  };
}
