import type { GameState } from '../models/game-state';
import type { CardId } from '../value-objects/card-id';
import {
  findActiveCardLocation,
  getAccessibleCardSource,
  type AccessibleCardSource,
} from './accessibility';

export type StackRejectionCode =
  | 'CARD_NOT_IN_COLUMN'
  | 'CARD_NOT_FACE_UP'
  | 'STACK_HAS_FACE_DOWN_CARD'
  | 'STACK_MIXED_CATEGORIES'
  | 'CARD_UNKNOWN';

export type MovableStackResult =
  | {
      readonly ok: true;
      readonly cardIndex: number;
      readonly stack: readonly CardId[];
    }
  | {
      readonly ok: false;
      readonly code: StackRejectionCode;
      readonly message: string;
    };

function reject(code: StackRejectionCode, message: string): MovableStackResult {
  return { ok: false, code, message };
}

/**
 * Builds the stack that starts at `cardId`: the selected card plus every card above it.
 *
 * The selected card and every card above it must be face-up, and every card in the stack must
 * belong to the same category. A top card is a one-card stack.
 */
export function getMovableTableauStack(
  state: GameState,
  columnIndex: number,
  cardId: CardId,
): MovableStackResult {
  const column = state.tableau[columnIndex];
  const selected = state.cards[cardId];
  if (!selected) {
    return reject('CARD_UNKNOWN', 'The selected card is not in the card registry.');
  }

  if (!column) {
    return reject('CARD_NOT_IN_COLUMN', 'The selected card is not in that column.');
  }

  const cardIndex = column.indexOf(cardId);
  if (cardIndex === -1) {
    return reject('CARD_NOT_IN_COLUMN', 'The selected card is not in that column.');
  }

  if (!selected.faceUp) {
    return reject('CARD_NOT_FACE_UP', 'The selected card is face-down.');
  }

  for (let index = cardIndex + 1; index < column.length; index += 1) {
    const above = state.cards[column[index]];
    if (!above) {
      return reject('CARD_UNKNOWN', 'The selected card is not in the card registry.');
    }
    if (!above.faceUp) {
      return reject(
        'STACK_HAS_FACE_DOWN_CARD',
        'Every card above the selected card must be face-up.',
      );
    }
  }

  const stack = column.slice(cardIndex);
  for (const stackCardId of stack) {
    const stackCard = state.cards[stackCardId];
    if (!stackCard) {
      return reject('CARD_UNKNOWN', 'The selected card is not in the card registry.');
    }
    if (stackCard.categoryId !== selected.categoryId) {
      return reject(
        'STACK_MIXED_CATEGORIES',
        'Every card in a stack must belong to the same category.',
      );
    }
  }

  return { ok: true, cardIndex, stack };
}

/** Where a category card can be activated from, plus the words that travel with it. */
export type CategoryActivationSource = {
  readonly source: AccessibleCardSource;
  readonly stackWordIds: readonly CardId[];
};

/**
 * Returns the activation source of a category card: a top tableau or waste card on its own, or
 * the bottom card of a category stack with the words above it, bottom to top
 * (docs/game-rules.md §8.1). Returns null for any other position.
 */
export function getCategoryActivationSource(
  state: GameState,
  cardId: CardId,
): CategoryActivationSource | null {
  const source = getAccessibleCardSource(state, cardId);
  if (source) {
    return { source, stackWordIds: [] };
  }

  const location = findActiveCardLocation(state, cardId);
  if (location?.kind !== 'tableau') {
    return null;
  }

  const stack = getMovableTableauStack(state, location.columnIndex, cardId);
  if (!stack.ok) {
    return null;
  }

  return {
    source: { kind: 'tableau', columnIndex: location.columnIndex, cardIndex: location.cardIndex },
    stackWordIds: stack.stack.slice(1),
  };
}
