/* istanbul ignore file -- runtime-free type model */

import type { CardId } from '../value-objects/card-id';
import type { CategoryId } from '../value-objects/category-id';

/**
 * A player intent, before the engine has validated it.
 *
 * Selection is presentation state and never becomes a game action.
 */
export type GameAction =
  | {
      readonly type: 'MOVE_TABLEAU_STACK';
      readonly fromColumnIndex: number;
      readonly cardId: CardId;
      readonly toColumnIndex: number;
    }
  | { readonly type: 'MOVE_WASTE_TO_TABLEAU'; readonly toColumnIndex: number }
  | { readonly type: 'DRAW_CARD' }
  | { readonly type: 'RECYCLE_WASTE' }
  | { readonly type: 'ACTIVATE_CATEGORY'; readonly cardId: CardId; readonly slotIndex: number }
  | { readonly type: 'ASSIGN_WORD'; readonly cardId: CardId; readonly slotIndex: number }
  | { readonly type: 'GRANT_MOVES'; readonly amount: number };

/**
 * Where a card came from for a single-card operation.
 */
export type CardSource =
  | {
      readonly kind: 'tableau';
      readonly columnIndex: number;
      readonly cardIndex: number;
    }
  | { readonly kind: 'wastePile' };

/**
 * An action that passed validation and carries the data the reducer needs.
 */
export type ValidatedGameAction =
  | {
      readonly type: 'MOVE_TABLEAU_STACK';
      readonly fromColumnIndex: number;
      readonly cardIndex: number;
      readonly stack: readonly CardId[];
      readonly toColumnIndex: number;
    }
  | {
      readonly type: 'MOVE_WASTE_TO_TABLEAU';
      readonly cardId: CardId;
      readonly toColumnIndex: number;
    }
  | { readonly type: 'DRAW_CARD'; readonly cardId: CardId }
  | { readonly type: 'RECYCLE_WASTE'; readonly cardIds: readonly CardId[] }
  | {
      readonly type: 'ACTIVATE_CATEGORY';
      readonly cardId: CardId;
      readonly categoryId: CategoryId;
      readonly slotIndex: number;
      readonly source: CardSource;
      readonly stackWordIds?: readonly CardId[];
    }
  | {
      readonly type: 'ASSIGN_WORD';
      readonly cardId: CardId;
      readonly categoryId: CategoryId;
      readonly slotCategoryId: CategoryId;
      readonly slotIndex: number;
      readonly source: CardSource;
      readonly matchesCategory: boolean;
      readonly stackWordIds?: readonly CardId[];
    }
  | { readonly type: 'GRANT_MOVES'; readonly amount: number };

export type ActionRejectionCode =
  | 'LEVEL_COMPLETED'
  | 'OUT_OF_MOVES'
  | 'NO_MOVES_REMAINING'
  | 'INVALID_MOVE_AMOUNT'
  | 'COLUMN_NOT_FOUND'
  | 'CARD_UNKNOWN'
  | 'CARD_NOT_IN_COLUMN'
  | 'CARD_NOT_FACE_UP'
  | 'STACK_HAS_FACE_DOWN_CARD'
  | 'STACK_MIXED_CATEGORIES'
  | 'SAME_COLUMN'
  | 'DESTINATION_TOP_FACE_DOWN'
  | 'DESTINATION_CATEGORY_MISMATCH'
  | 'DESTINATION_TOP_IS_CATEGORY'
  | 'DRAW_PILE_EMPTY'
  | 'DRAW_PILE_NOT_EMPTY'
  | 'WASTE_PILE_EMPTY'
  | 'CARD_NOT_ACCESSIBLE'
  | 'CARD_NOT_CATEGORY'
  | 'CARD_NOT_WORD'
  | 'SLOT_NOT_FOUND'
  | 'SLOT_OCCUPIED'
  | 'SLOT_EMPTY'
  | 'CATEGORY_ALREADY_COMPLETED'
  | 'CATEGORY_ALREADY_FULL';

export type ActionRejection = {
  readonly code: ActionRejectionCode;
  readonly message: string;
};

export type ActionValidationResult =
  | { readonly ok: true; readonly action: ValidatedGameAction }
  | { readonly ok: false; readonly rejection: ActionRejection };

/**
 * What the UI should tell the player after an applied action.
 */
export type GameActionOutcome =
  | { readonly kind: 'APPLIED' }
  | {
      readonly kind: 'INCORRECT_ASSOCIATION';
      readonly cardId: CardId;
      readonly wordCategoryId: CategoryId;
      readonly slotCategoryId: CategoryId;
    }
  | {
      readonly kind: 'CATEGORY_COMPLETED';
      readonly categoryId: CategoryId;
      readonly levelCompleted: boolean;
    }
  | { readonly kind: 'MOVES_GRANTED'; readonly amount: number };
