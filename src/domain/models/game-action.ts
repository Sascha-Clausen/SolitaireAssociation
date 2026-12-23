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
  | { readonly type: 'SEND_BACK_CATEGORY'; readonly slotIndex: number }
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
      /** Words the card kept when it was sent back; they join the slot first. */
      readonly savedWordIds?: readonly CardId[];
    }
  | {
      readonly type: 'SEND_BACK_CATEGORY';
      readonly slotIndex: number;
      /** The slot's category card. */
      readonly cardId: CardId;
      /** The slot's words, which the card keeps as saved words. */
      readonly wordIds: readonly CardId[];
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
  | 'CARD_LOCKED'
  | 'CARD_NOT_FACE_UP'
  | 'STACK_HAS_FACE_DOWN_CARD'
  | 'STACK_MIXED_CATEGORIES'
  | 'SAME_COLUMN'
  | 'DESTINATION_LOCKED'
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
  | 'CATEGORY_ALREADY_FULL'
  | 'NOT_STUCK';

/**
 * Whether a rejection is a move or rule rejection the player should be told about
 * (feedback banner, haptic, sound). Status and amount rejections are explained by
 * overlays and stay silent. The switch has no default: a new code fails to compile
 * until its category is chosen.
 */
export function isMoveRejection(code: ActionRejectionCode): boolean {
  switch (code) {
    case 'LEVEL_COMPLETED':
    case 'OUT_OF_MOVES':
    case 'NO_MOVES_REMAINING':
    case 'INVALID_MOVE_AMOUNT':
      return false;
    case 'COLUMN_NOT_FOUND':
    case 'CARD_UNKNOWN':
    case 'CARD_NOT_IN_COLUMN':
    case 'CARD_LOCKED':
    case 'CARD_NOT_FACE_UP':
    case 'STACK_HAS_FACE_DOWN_CARD':
    case 'STACK_MIXED_CATEGORIES':
    case 'SAME_COLUMN':
    case 'DESTINATION_LOCKED':
    case 'DESTINATION_TOP_FACE_DOWN':
    case 'DESTINATION_CATEGORY_MISMATCH':
    case 'DESTINATION_TOP_IS_CATEGORY':
    case 'DRAW_PILE_EMPTY':
    case 'DRAW_PILE_NOT_EMPTY':
    case 'WASTE_PILE_EMPTY':
    case 'CARD_NOT_ACCESSIBLE':
    case 'CARD_NOT_CATEGORY':
    case 'CARD_NOT_WORD':
    case 'SLOT_NOT_FOUND':
    case 'SLOT_OCCUPIED':
    case 'SLOT_EMPTY':
    case 'CATEGORY_ALREADY_COMPLETED':
    case 'CATEGORY_ALREADY_FULL':
    case 'NOT_STUCK':
      return true;
  }
}

export type ActionRejection = {
  readonly code: ActionRejectionCode;
  readonly message: string;
  /** The lock behind `CARD_LOCKED` and `DESTINATION_LOCKED`, so the hint can count its keys. */
  readonly lockedCardId?: CardId;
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
