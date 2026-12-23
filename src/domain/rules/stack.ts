import type { GameState } from '../models/game-state';
import type { CardId } from '../value-objects/card-id';
import {
  findActiveCardLocation,
  getAccessibleCardSource,
  type AccessibleCardSource,
} from './accessibility';
import { isLocked } from './locks';

export type StackRejectionCode =
  | 'CARD_NOT_IN_COLUMN'
  | 'CARD_LOCKED'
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
 * Finds the lowest card of the stack that a selected card belongs to: the lowest face-up card of
 * the same category below it. So a click on any card of a run selects the whole run. A category
 * card can only be the top of a run, because it caps its column (docs/game-rules.md §6.3).
 */
function findStackStart(state: GameState, column: readonly CardId[], cardIndex: number): number {
  const selected = state.cards[column[cardIndex]];
  if (!selected) {
    return cardIndex;
  }

  let start = cardIndex;
  for (let index = cardIndex - 1; index >= 0; index -= 1) {
    const below = state.cards[column[index]];
    if (!below || !below.faceUp || below.categoryId !== selected.categoryId) {
      break;
    }
    start = index;
  }

  return start;
}

/**
 * Builds the stack that a selected card belongs to: its stack start plus every card above it.
 *
 * The selected card and every card above it must be face-up, and every card in the stack must
 * belong to the same category. A top card with no same-category card below it is a one-card
 * stack.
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

  if (isLocked(state, cardId)) {
    return reject('CARD_LOCKED', 'The selected card is locked until all its keys are collected.');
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

  const start = findStackStart(state, column, cardIndex);
  const stack = column.slice(start);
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

  return { ok: true, cardIndex: start, stack };
}

/** Where a card can be moved to the foundation from, and the cards that move with it. */
export type StackSource = {
  readonly source: AccessibleCardSource;
  /** The whole stack, bottom to top. A single card is a one-card list. */
  readonly cards: readonly CardId[];
};

/**
 * Returns the foundation source of a card: a top waste card, or the stack the card belongs to
 * in a tableau column (docs/game-rules.md §5.2, §8.1, §8.2). Returns null for any other position.
 */
export function getStackSource(state: GameState, cardId: CardId): StackSource | null {
  const location = findActiveCardLocation(state, cardId);
  if (location?.kind === 'wastePile') {
    return getAccessibleCardSource(state, cardId)
      ? { source: { kind: 'wastePile' }, cards: [cardId] }
      : null;
  }

  if (location?.kind !== 'tableau') {
    return null;
  }

  const stack = getMovableTableauStack(state, location.columnIndex, cardId);
  if (!stack.ok) {
    return null;
  }

  return {
    source: { kind: 'tableau', columnIndex: location.columnIndex, cardIndex: stack.cardIndex },
    cards: stack.stack,
  };
}
