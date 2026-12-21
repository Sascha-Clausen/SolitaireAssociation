import type { CardSource } from '../models/game-action';
import type { GameState } from '../models/game-state';
import type { CardId } from '../value-objects/card-id';
import type { CardLocation } from '../value-objects/card-location';

/**
 * The two board positions that can feed a single-card operation: activating a category card or
 * assigning a word card. Only the top of a tableau column and the top of the waste pile qualify.
 */
export type AccessibleCardSource = CardSource;

/**
 * Finds the active location of a card. Removed cards have no active location.
 */
export function findActiveCardLocation(state: GameState, cardId: CardId): CardLocation | null {
  if (state.removedCardIds.includes(cardId)) {
    return null;
  }

  for (let columnIndex = 0; columnIndex < state.tableau.length; columnIndex += 1) {
    const cardIndex = state.tableau[columnIndex].indexOf(cardId);
    if (cardIndex !== -1) {
      return { kind: 'tableau', columnIndex, cardIndex };
    }
  }

  const drawIndex = state.drawPile.indexOf(cardId);
  if (drawIndex !== -1) {
    return { kind: 'drawPile', index: drawIndex };
  }

  const wasteIndex = state.wastePile.indexOf(cardId);
  if (wasteIndex !== -1) {
    return { kind: 'wastePile', index: wasteIndex };
  }

  for (let slotIndex = 0; slotIndex < state.foundation.length; slotIndex += 1) {
    const slot = state.foundation[slotIndex];
    if (slot.categoryCardId === cardId) {
      return { kind: 'foundation', slotIndex, role: 'category' };
    }

    const wordIndex = slot.assignedWordIds.indexOf(cardId);
    if (wordIndex !== -1) {
      return { kind: 'foundation', slotIndex, role: 'word', wordIndex };
    }
  }

  for (const [ownerId, wordIds] of Object.entries(state.savedWordIds)) {
    const wordIndex = wordIds.indexOf(cardId);
    if (wordIndex !== -1) {
      return { kind: 'saved', categoryCardId: ownerId as CardId, wordIndex };
    }
  }

  return null;
}

export function getTopTableauCardId(state: GameState, columnIndex: number): CardId | null {
  const column = state.tableau[columnIndex];
  if (!column || column.length === 0) {
    return null;
  }

  return column[column.length - 1];
}

export function getTopWasteCardId(state: GameState): CardId | null {
  if (state.wastePile.length === 0) {
    return null;
  }

  return state.wastePile[state.wastePile.length - 1];
}

/**
 * Returns where an accessible card sits, or null when the card is unknown, covered, removed,
 * in the draw pile, or already in the foundation.
 */
export function getAccessibleCardSource(
  state: GameState,
  cardId: CardId,
): AccessibleCardSource | null {
  const location = findActiveCardLocation(state, cardId);
  if (!location) {
    return null;
  }

  if (location.kind === 'tableau') {
    const column = state.tableau[location.columnIndex];
    if (location.cardIndex !== column.length - 1) {
      return null;
    }

    return {
      kind: 'tableau',
      columnIndex: location.columnIndex,
      cardIndex: location.cardIndex,
    };
  }

  if (location.kind === 'wastePile' && location.index === state.wastePile.length - 1) {
    return { kind: 'wastePile' };
  }

  return null;
}

export function isAccessibleSingleCard(state: GameState, cardId: CardId): boolean {
  return getAccessibleCardSource(state, cardId) !== null;
}

/**
 * Lists every card currently on the board, in a stable order. Removed cards are excluded.
 */
export function collectActiveCardIds(state: GameState): CardId[] {
  const cardIds: CardId[] = [];

  for (const column of state.tableau) {
    cardIds.push(...column);
  }
  cardIds.push(...state.drawPile);
  cardIds.push(...state.wastePile);

  for (const slot of state.foundation) {
    if (slot.categoryCardId !== null) {
      cardIds.push(slot.categoryCardId);
    }
    cardIds.push(...slot.assignedWordIds);
  }

  for (const wordIds of Object.values(state.savedWordIds)) {
    cardIds.push(...wordIds);
  }

  return cardIds;
}
