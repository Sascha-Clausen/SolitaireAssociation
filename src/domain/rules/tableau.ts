import type { GameState } from '../models/game-state';
import type { CategoryId } from '../value-objects/category-id';
import { isLocked } from './locks';

export type TableauDestinationRejectionCode =
  | 'COLUMN_NOT_FOUND'
  | 'SAME_COLUMN'
  | 'DESTINATION_LOCKED'
  | 'DESTINATION_TOP_FACE_DOWN'
  | 'DESTINATION_CATEGORY_MISMATCH'
  | 'DESTINATION_TOP_IS_CATEGORY'
  | 'CARD_UNKNOWN';

export type TableauDestinationResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly code: TableauDestinationRejectionCode;
      readonly message: string;
    };

function reject(code: TableauDestinationRejectionCode, message: string): TableauDestinationResult {
  return { ok: false, code, message };
}

/**
 * Validates a tableau destination for a stack or waste card of `categoryId`.
 *
 * The destination must exist, differ from the source column, and be either empty or topped by a
 * face-up word of the same category. A face-up category card caps its column: nothing can be
 * placed on it (docs/game-rules.md §6.3).
 */
export function validateTableauDestination(
  state: GameState,
  destinationColumnIndex: number,
  categoryId: CategoryId,
  sourceColumnIndex: number | null,
): TableauDestinationResult {
  const column = state.tableau[destinationColumnIndex];
  if (!column) {
    return reject('COLUMN_NOT_FOUND', 'The destination column does not exist.');
  }

  if (sourceColumnIndex !== null && destinationColumnIndex === sourceColumnIndex) {
    return reject('SAME_COLUMN', 'A stack cannot be moved to its own column.');
  }

  if (column.length === 0) {
    return { ok: true };
  }

  const topCardId = column[column.length - 1];
  const topCard = state.cards[topCardId];
  if (!topCard) {
    return reject('CARD_UNKNOWN', 'The destination top card is not in the card registry.');
  }

  if (isLocked(state, topCardId)) {
    return reject(
      'DESTINATION_LOCKED',
      'The destination top card is locked until all its keys are collected.',
    );
  }

  if (!topCard.faceUp) {
    return reject('DESTINATION_TOP_FACE_DOWN', 'The destination top card is face-down.');
  }

  if (topCard.categoryId !== categoryId) {
    return reject(
      'DESTINATION_CATEGORY_MISMATCH',
      'The destination top card belongs to a different category.',
    );
  }

  if (topCard.type === 'category') {
    return reject(
      'DESTINATION_TOP_IS_CATEGORY',
      'Words join a category only in a foundation slot.',
    );
  }

  return { ok: true };
}
