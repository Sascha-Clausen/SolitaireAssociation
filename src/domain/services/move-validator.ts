import type {
  ActionRejection,
  ActionValidationResult,
  GameAction,
  ValidatedGameAction,
} from '../models/game-action';
import type { GameState } from '../models/game-state';
import { getTopWasteCardId } from '../rules/accessibility';
import { isCategoryComplete } from '../rules/completion';
import { getActiveCategoryId, isFoundationSlotEmpty } from '../rules/foundation';
import { getMovableTableauStack, getStackSource } from '../rules/stack';
import { isStuck } from '../rules/stuck';
import { validateTableauDestination } from '../rules/tableau';
import type { CardId } from '../value-objects/card-id';
import { GAME_STATUS } from '../value-objects/game-status';

function reject(
  code: ActionRejection['code'],
  message: string,
  lockedCardId?: CardId,
): ActionValidationResult {
  return {
    ok: false,
    rejection: lockedCardId === undefined ? { code, message } : { code, message, lockedCardId },
  };
}

/** The card a locked-destination rejection names: the top of the destination column. */
function topOf(state: GameState, columnIndex: number): CardId | undefined {
  const column = state.tableau[columnIndex];
  return column?.[column.length - 1];
}

function accept(action: ValidatedGameAction): ActionValidationResult {
  return { ok: true, action };
}

/**
 * Applies the shared guards for every gameplay action: the level must be in progress and at
 * least one move must remain. Granting moves bypasses this because it is the recovery path.
 */
function validatePlayable(state: GameState): ActionRejection | null {
  if (state.status === GAME_STATUS.LEVEL_COMPLETED) {
    return { code: 'LEVEL_COMPLETED', message: 'The level is already complete.' };
  }

  if (state.status === GAME_STATUS.OUT_OF_MOVES) {
    return {
      code: 'OUT_OF_MOVES',
      message: 'No moves remain. Grant additional moves to continue.',
    };
  }

  if (state.movesRemaining <= 0) {
    return { code: 'NO_MOVES_REMAINING', message: 'No moves remain.' };
  }

  return null;
}

function validateMoveTableauStack(
  state: GameState,
  action: Extract<GameAction, { type: 'MOVE_TABLEAU_STACK' }>,
): ActionValidationResult {
  const guard = validatePlayable(state);
  if (guard) {
    return { ok: false, rejection: guard };
  }

  if (!state.tableau[action.fromColumnIndex]) {
    return reject('COLUMN_NOT_FOUND', 'The source column does not exist.');
  }

  const card = state.cards[action.cardId];
  if (!card) {
    return reject('CARD_UNKNOWN', 'The selected card is not in the card registry.');
  }

  const stack = getMovableTableauStack(state, action.fromColumnIndex, action.cardId);
  if (!stack.ok) {
    return reject(
      stack.code,
      stack.message,
      stack.code === 'CARD_LOCKED' ? action.cardId : undefined,
    );
  }

  const destination = validateTableauDestination(
    state,
    action.toColumnIndex,
    card.categoryId,
    action.fromColumnIndex,
  );
  if (!destination.ok) {
    return reject(
      destination.code,
      destination.message,
      destination.code === 'DESTINATION_LOCKED' ? topOf(state, action.toColumnIndex) : undefined,
    );
  }

  return accept({
    type: 'MOVE_TABLEAU_STACK',
    fromColumnIndex: action.fromColumnIndex,
    cardIndex: stack.cardIndex,
    stack: stack.stack,
    toColumnIndex: action.toColumnIndex,
  });
}

function validateMoveWasteToTableau(
  state: GameState,
  action: Extract<GameAction, { type: 'MOVE_WASTE_TO_TABLEAU' }>,
): ActionValidationResult {
  const guard = validatePlayable(state);
  if (guard) {
    return { ok: false, rejection: guard };
  }

  const topCardId = getTopWasteCardId(state);
  if (topCardId === null) {
    return reject('WASTE_PILE_EMPTY', 'The waste pile is empty.');
  }

  const topCard = state.cards[topCardId];
  if (!topCard) {
    return reject('CARD_UNKNOWN', 'The top waste card is not in the card registry.');
  }

  const destination = validateTableauDestination(
    state,
    action.toColumnIndex,
    topCard.categoryId,
    null,
  );
  if (!destination.ok) {
    return reject(
      destination.code,
      destination.message,
      destination.code === 'DESTINATION_LOCKED' ? topOf(state, action.toColumnIndex) : undefined,
    );
  }

  return accept({
    type: 'MOVE_WASTE_TO_TABLEAU',
    cardId: topCardId,
    toColumnIndex: action.toColumnIndex,
  });
}

function validateDrawCard(state: GameState): ActionValidationResult {
  const guard = validatePlayable(state);
  if (guard) {
    return { ok: false, rejection: guard };
  }

  if (state.drawPile.length === 0) {
    return reject('DRAW_PILE_EMPTY', 'The draw pile is empty.');
  }

  const cardId = state.drawPile[state.drawPile.length - 1];
  if (!state.cards[cardId]) {
    return reject('CARD_UNKNOWN', 'The next draw-pile card is not in the card registry.');
  }

  return accept({ type: 'DRAW_CARD', cardId });
}

function validateRecycleWaste(state: GameState): ActionValidationResult {
  const guard = validatePlayable(state);
  if (guard) {
    return { ok: false, rejection: guard };
  }

  if (state.drawPile.length > 0) {
    return reject(
      'DRAW_PILE_NOT_EMPTY',
      'The draw pile must be empty before the waste pile can be recycled.',
    );
  }

  if (state.wastePile.length === 0) {
    return reject('WASTE_PILE_EMPTY', 'The waste pile is empty.');
  }

  return accept({ type: 'RECYCLE_WASTE', cardIds: [...state.wastePile] });
}

function validateActivateCategory(
  state: GameState,
  action: Extract<GameAction, { type: 'ACTIVATE_CATEGORY' }>,
): ActionValidationResult {
  const guard = validatePlayable(state);
  if (guard) {
    return { ok: false, rejection: guard };
  }

  const card = state.cards[action.cardId];
  if (!card) {
    return reject('CARD_UNKNOWN', 'The selected card is not in the card registry.');
  }

  if (card.type !== 'category') {
    return reject('CARD_NOT_CATEGORY', 'Only a category card can be activated.');
  }

  const activation = getStackSource(state, action.cardId);
  if (!activation) {
    return reject(
      'CARD_NOT_ACCESSIBLE',
      'The card must be the top card of a tableau column or the waste pile, or part of a category stack.',
    );
  }
  const { source } = activation;
  const stackWordIds = activation.cards.filter((stackCardId) => stackCardId !== action.cardId);

  const slot = state.foundation[action.slotIndex];
  if (!slot) {
    return reject('SLOT_NOT_FOUND', 'The foundation slot does not exist.');
  }

  if (!isFoundationSlotEmpty(slot)) {
    return reject('SLOT_OCCUPIED', 'The foundation slot is already occupied.');
  }

  if (isCategoryComplete(state, card.categoryId)) {
    return reject('CATEGORY_ALREADY_COMPLETED', 'That category is already complete.');
  }

  const savedWordIds = state.savedWordIds[action.cardId] ?? [];

  return accept({
    type: 'ACTIVATE_CATEGORY',
    cardId: action.cardId,
    categoryId: card.categoryId,
    slotIndex: action.slotIndex,
    source,
    ...(stackWordIds.length > 0 ? { stackWordIds } : {}),
    ...(savedWordIds.length > 0 ? { savedWordIds } : {}),
  });
}

function validateSendBackCategory(
  state: GameState,
  action: Extract<GameAction, { type: 'SEND_BACK_CATEGORY' }>,
): ActionValidationResult {
  const guard = validatePlayable(state);
  if (guard) {
    return { ok: false, rejection: guard };
  }

  if (!isStuck(state)) {
    return reject('NOT_STUCK', 'Send back is possible only when no useful move is left.');
  }

  const slot = state.foundation[action.slotIndex];
  if (!slot) {
    return reject('SLOT_NOT_FOUND', 'The foundation slot does not exist.');
  }

  if (slot.categoryCardId === null) {
    return reject('SLOT_EMPTY', 'The foundation slot has no category to send back.');
  }

  return accept({
    type: 'SEND_BACK_CATEGORY',
    slotIndex: action.slotIndex,
    cardId: slot.categoryCardId,
    wordIds: [...slot.assignedWordIds],
  });
}

function validateAssignWord(
  state: GameState,
  action: Extract<GameAction, { type: 'ASSIGN_WORD' }>,
): ActionValidationResult {
  const guard = validatePlayable(state);
  if (guard) {
    return { ok: false, rejection: guard };
  }

  const card = state.cards[action.cardId];
  if (!card) {
    return reject('CARD_UNKNOWN', 'The selected card is not in the card registry.');
  }

  if (card.type !== 'word') {
    return reject('CARD_NOT_WORD', 'Only a word card can be assigned to a category.');
  }

  const activation = getStackSource(state, action.cardId);
  if (!activation) {
    return reject(
      'CARD_NOT_ACCESSIBLE',
      'The card must be the top card of a tableau column or the waste pile, or the bottom of a word stack.',
    );
  }
  const { source, cards } = activation;
  if (cards.some((stackCardId) => state.cards[stackCardId]?.type === 'category')) {
    return reject(
      'CARD_NOT_WORD',
      'A stack with a category card can only move to an empty slot, to activate that category.',
    );
  }

  const slot = state.foundation[action.slotIndex];
  if (!slot) {
    return reject('SLOT_NOT_FOUND', 'The foundation slot does not exist.');
  }

  const slotCategoryId = getActiveCategoryId(state, action.slotIndex);
  if (slotCategoryId === null) {
    return reject('SLOT_EMPTY', 'The foundation slot has no active category.');
  }

  if (isCategoryComplete(state, slotCategoryId)) {
    return reject('CATEGORY_ALREADY_COMPLETED', 'That category is already complete.');
  }

  const category = state.categories.find((candidate) => candidate.id === slotCategoryId);
  if (category && slot.assignedWordIds.length >= category.requiredCount) {
    return reject('CATEGORY_ALREADY_FULL', 'That category already has every required word.');
  }

  return accept({
    type: 'ASSIGN_WORD',
    cardId: action.cardId,
    categoryId: card.categoryId,
    slotCategoryId,
    slotIndex: action.slotIndex,
    source,
    matchesCategory: card.categoryId === slotCategoryId,
    ...(cards.length > 1 ? { stackWordIds: cards } : {}),
  });
}

function validateGrantMoves(
  state: GameState,
  action: Extract<GameAction, { type: 'GRANT_MOVES' }>,
): ActionValidationResult {
  if (!Number.isInteger(action.amount) || action.amount <= 0) {
    return reject('INVALID_MOVE_AMOUNT', 'Additional moves must be a positive integer.');
  }

  if (state.status === GAME_STATUS.LEVEL_COMPLETED) {
    return reject('LEVEL_COMPLETED', 'The level is already complete.');
  }

  return accept({ type: 'GRANT_MOVES', amount: action.amount });
}

/**
 * Validates a player action against the current state and returns either the data the reducer
 * needs or a structured rejection. Validation never mutates the state.
 */
export function validateGameAction(state: GameState, action: GameAction): ActionValidationResult {
  switch (action.type) {
    case 'MOVE_TABLEAU_STACK':
      return validateMoveTableauStack(state, action);
    case 'MOVE_WASTE_TO_TABLEAU':
      return validateMoveWasteToTableau(state, action);
    case 'DRAW_CARD':
      return validateDrawCard(state);
    case 'RECYCLE_WASTE':
      return validateRecycleWaste(state);
    case 'ACTIVATE_CATEGORY':
      return validateActivateCategory(state, action);
    case 'ASSIGN_WORD':
      return validateAssignWord(state, action);
    case 'SEND_BACK_CATEGORY':
      return validateSendBackCategory(state, action);
    case 'GRANT_MOVES':
      return validateGrantMoves(state, action);
  }
}

export function isGameActionValid(state: GameState, action: GameAction): boolean {
  return validateGameAction(state, action).ok;
}
