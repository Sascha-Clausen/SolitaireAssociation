import type { Card } from '../entities/card';
import type { Category } from '../entities/category';
import type { GameAction } from '../models/game-action';
import type { CardRegistry, GameState } from '../models/game-state';
import { resolveGameStatus } from '../rules/completion';
import type { CardId } from '../value-objects/card-id';

/**
 * The inverse steps of `docs/generation.md` §3.2. Each step takes
 * a state one forward action back and returns that forward action, so applying the action to the
 * returned state through `validateGameAction` and `gameReducer` gives the input state again.
 */

/** Where a card leaving the foundation goes. */
export type CardTarget =
  | {
      readonly kind: 'column';
      readonly columnIndex: number;
      /** Turn the column's old top face-down; the forward action flips it up again. */
      readonly turnFaceDown: boolean;
    }
  | { readonly kind: 'waste' };

export type InverseStep =
  /** Undoes the `ASSIGN_WORD` that completed the last completed category. */
  | { readonly type: 'UNCOMPLETE'; readonly slotIndex: number; readonly target: CardTarget }
  | { readonly type: 'UNASSIGN'; readonly slotIndex: number; readonly target: CardTarget }
  | { readonly type: 'UNACTIVATE'; readonly slotIndex: number; readonly target: CardTarget }
  /** Takes the top `count` cards of one column onto another. */
  | {
      readonly type: 'UNMOVE_STACK';
      readonly fromColumnIndex: number;
      readonly count: number;
      readonly toColumnIndex: number;
      readonly turnFaceDown: boolean;
    }
  /** Takes the top card of a column onto the waste. */
  | { readonly type: 'UNMOVE_WASTE'; readonly fromColumnIndex: number }
  | { readonly type: 'UNDRAW' }
  | { readonly type: 'UNRECYCLE' };

export type InverseStepRejection =
  | 'SLOT_NOT_FOUND'
  | 'SLOT_NOT_FREE'
  | 'NOTHING_COMPLETED'
  | 'SLOT_HAS_NO_WORDS'
  | 'SLOT_HAS_WORDS'
  | 'SLOT_EMPTY'
  | 'COLUMN_NOT_FOUND'
  | 'CANNOT_TURN_FACE_DOWN'
  | 'SAME_COLUMN'
  | 'COLUMN_EMPTY'
  | 'RUN_INVALID'
  | 'EXPOSED_TOP_INVALID'
  | 'WASTE_EMPTY'
  | 'WASTE_NOT_EMPTY'
  | 'DRAW_PILE_EMPTY';

export type InverseStepResult =
  | { readonly ok: true; readonly state: GameState; readonly action: GameAction }
  | { readonly ok: false; readonly reason: InverseStepRejection };

export type SolvedStateInput = {
  readonly levelId: string;
  readonly categories: readonly Category[];
  /** Each category's card followed by its words, in category order. */
  readonly cards: readonly Card[];
  readonly columns: number;
  readonly foundationSlots: number;
};

/**
 * The end state the construction starts from: every category complete in category order, every
 * card removed and face-up, every pile empty, and no moves left.
 */
export function createSolvedState(input: SolvedStateInput): GameState {
  const cards: Record<string, Card> = {};
  for (const card of input.cards) {
    cards[card.id] = { ...card, faceUp: true };
  }

  return withResolvedStatus({
    levelId: input.levelId,
    status: 'PLAYING',
    categories: input.categories,
    cards: cards as CardRegistry,
    tableau: Array.from({ length: input.columns }, () => []),
    drawPile: [],
    wastePile: [],
    foundation: Array.from({ length: input.foundationSlots }, () => ({
      categoryCardId: null,
      assignedWordIds: [],
    })),
    completedCategoryIds: input.categories.map((category) => category.id),
    removedCardIds: input.categories.flatMap((category) =>
      input.cards.filter((card) => card.categoryId === category.id).map((card) => card.id),
    ),
    movesRemaining: 0,
    locks: [],
    collectedKeyIds: [],
    savedWordIds: {},
  });
}

export function applyInverseStep(state: GameState, step: InverseStep): InverseStepResult {
  switch (step.type) {
    case 'UNCOMPLETE':
      return uncomplete(state, step.slotIndex, step.target);
    case 'UNASSIGN':
      return unassign(state, step.slotIndex, step.target);
    case 'UNACTIVATE':
      return unactivate(state, step.slotIndex, step.target);
    case 'UNMOVE_STACK':
      return unmoveStack(state, step);
    case 'UNMOVE_WASTE':
      return unmoveWaste(state, step.fromColumnIndex);
    case 'UNDRAW':
      return undraw(state);
    case 'UNRECYCLE':
      return unrecycle(state);
  }
}

function unassign(state: GameState, slotIndex: number, target: CardTarget): InverseStepResult {
  const slot = state.foundation[slotIndex];
  if (!slot) {
    return reject('SLOT_NOT_FOUND');
  }

  const cardId = slot.assignedWordIds.at(-1);
  if (cardId === undefined) {
    return reject('SLOT_HAS_NO_WORDS');
  }

  const foundation = replaceAt(state.foundation, slotIndex, {
    categoryCardId: slot.categoryCardId,
    assignedWordIds: slot.assignedWordIds.slice(0, -1),
  });

  return place({ ...state, foundation }, [cardId], target, {
    type: 'ASSIGN_WORD',
    cardId,
    slotIndex,
  });
}

function unactivate(state: GameState, slotIndex: number, target: CardTarget): InverseStepResult {
  const slot = state.foundation[slotIndex];
  if (!slot) {
    return reject('SLOT_NOT_FOUND');
  }

  const cardId = slot.categoryCardId;
  if (cardId === null) {
    return reject('SLOT_EMPTY');
  }
  if (slot.assignedWordIds.length > 0) {
    return reject('SLOT_HAS_WORDS');
  }

  const foundation = replaceAt(state.foundation, slotIndex, {
    categoryCardId: null,
    assignedWordIds: [],
  });

  return place({ ...state, foundation }, [cardId], target, {
    type: 'ACTIVATE_CATEGORY',
    cardId,
    slotIndex,
  });
}

function uncomplete(state: GameState, slotIndex: number, target: CardTarget): InverseStepResult {
  const slot = state.foundation[slotIndex];
  if (!slot) {
    return reject('SLOT_NOT_FOUND');
  }
  if (slot.categoryCardId !== null || slot.assignedWordIds.length > 0) {
    return reject('SLOT_NOT_FREE');
  }

  const categoryId = state.completedCategoryIds.at(-1);
  if (categoryId === undefined) {
    return reject('NOTHING_COMPLETED');
  }

  const returning = state.removedCardIds.filter(
    (cardId) => state.cards[cardId].categoryId === categoryId,
  );
  const [categoryCardId, ...words] = returning;
  const completingWord = words[words.length - 1];

  const restored: GameState = {
    ...state,
    foundation: replaceAt(state.foundation, slotIndex, {
      categoryCardId,
      assignedWordIds: words.slice(0, -1),
    }),
    completedCategoryIds: state.completedCategoryIds.slice(0, -1),
    removedCardIds: state.removedCardIds.filter((cardId) => !returning.includes(cardId)),
  };

  return place(restored, [completingWord], target, {
    type: 'ASSIGN_WORD',
    cardId: completingWord,
    slotIndex,
  });
}

function unmoveStack(
  state: GameState,
  step: Extract<InverseStep, { type: 'UNMOVE_STACK' }>,
): InverseStepResult {
  const { fromColumnIndex, count, toColumnIndex } = step;
  const from = state.tableau[fromColumnIndex];
  if (!from || !state.tableau[toColumnIndex]) {
    return reject('COLUMN_NOT_FOUND');
  }
  if (fromColumnIndex === toColumnIndex) {
    return reject('SAME_COLUMN');
  }

  const run = from.slice(from.length - count);
  const categoryId = state.cards[from[from.length - 1]]?.categoryId;
  const isRun =
    count >= 1 &&
    count <= from.length &&
    run.every(
      (cardId, index) =>
        state.cards[cardId].faceUp &&
        state.cards[cardId].categoryId === categoryId &&
        (state.cards[cardId].type === 'word' || index === run.length - 1),
    );
  if (!isRun) {
    return reject('RUN_INVALID');
  }

  const remaining = from.slice(0, from.length - count);
  if (!canTakeFrom(state, remaining, run[0])) {
    return reject('EXPOSED_TOP_INVALID');
  }

  const taken = { ...state, tableau: replaceAt(state.tableau, fromColumnIndex, remaining) };
  return place(
    taken,
    run,
    { kind: 'column', columnIndex: toColumnIndex, turnFaceDown: step.turnFaceDown },
    {
      type: 'MOVE_TABLEAU_STACK',
      fromColumnIndex: toColumnIndex,
      cardId: run[0],
      toColumnIndex: fromColumnIndex,
    },
  );
}

function unmoveWaste(state: GameState, fromColumnIndex: number): InverseStepResult {
  const from = state.tableau[fromColumnIndex];
  if (!from) {
    return reject('COLUMN_NOT_FOUND');
  }

  const cardId = from.at(-1);
  if (cardId === undefined) {
    return reject('COLUMN_EMPTY');
  }

  const remaining = from.slice(0, -1);
  if (!canTakeFrom(state, remaining, cardId)) {
    return reject('EXPOSED_TOP_INVALID');
  }

  return place(
    { ...state, tableau: replaceAt(state.tableau, fromColumnIndex, remaining) },
    [cardId],
    { kind: 'waste' },
    { type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: fromColumnIndex },
  );
}

function undraw(state: GameState): InverseStepResult {
  const cardId = state.wastePile.at(-1);
  if (cardId === undefined) {
    return reject('WASTE_EMPTY');
  }

  return done(
    {
      ...state,
      cards: withFaceUp(state.cards, cardId, false),
      wastePile: state.wastePile.slice(0, -1),
      drawPile: [...state.drawPile, cardId],
    },
    { type: 'DRAW_CARD' },
  );
}

function unrecycle(state: GameState): InverseStepResult {
  if (state.wastePile.length > 0) {
    return reject('WASTE_NOT_EMPTY');
  }
  if (state.drawPile.length === 0) {
    return reject('DRAW_PILE_EMPTY');
  }

  let cards = state.cards;
  for (const cardId of state.drawPile) {
    cards = withFaceUp(cards, cardId, true);
  }

  return done(
    { ...state, cards, drawPile: [], wastePile: [...state.drawPile].reverse() },
    { type: 'RECYCLE_WASTE' },
  );
}

/**
 * The forward move puts `cardId` back on `remaining`, so `remaining` must be empty or topped by a
 * face-up card of the same category.
 */
function canTakeFrom(state: GameState, remaining: readonly CardId[], cardId: CardId): boolean {
  const top = remaining.at(-1);
  if (top === undefined) {
    return true;
  }

  // A category card caps its column, so the forward move can only have landed on a word.
  return (
    state.cards[top].faceUp &&
    state.cards[top].type === 'word' &&
    state.cards[top].categoryId === state.cards[cardId].categoryId
  );
}

/** Puts face-up cards on the target and finishes the step. */
function place(
  state: GameState,
  cardIds: readonly CardId[],
  target: CardTarget,
  action: GameAction,
): InverseStepResult {
  if (target.kind === 'waste') {
    return done({ ...state, wastePile: [...state.wastePile, ...cardIds] }, action);
  }

  const column = state.tableau[target.columnIndex];
  if (!column) {
    return reject('COLUMN_NOT_FOUND');
  }

  let cards = state.cards;
  if (target.turnFaceDown) {
    if (!canTurnTopFaceDown(state, target.columnIndex)) {
      return reject('CANNOT_TURN_FACE_DOWN');
    }
    cards = withFaceUp(cards, column[column.length - 1], false);
  }

  return done(
    {
      ...state,
      cards,
      tableau: replaceAt(state.tableau, target.columnIndex, [...column, ...cardIds]),
    },
    action,
  );
}

/**
 * True when the column's top is face-up and every card below it is face-down, so the top can be
 * turned face-down under a new card without a face-up card ending up below a face-down one.
 */
export function canTurnTopFaceDown(state: GameState, columnIndex: number): boolean {
  const column = state.tableau[columnIndex];
  if (!column || column.length === 0) {
    return false;
  }

  return column.every(
    (cardId, index) => state.cards[cardId].faceUp === (index === column.length - 1),
  );
}

/** Every step undoes a forward action, which costs one move. */
function done(state: GameState, action: GameAction): InverseStepResult {
  return {
    ok: true,
    state: withResolvedStatus({ ...state, movesRemaining: state.movesRemaining + 1 }),
    action,
  };
}

function reject(reason: InverseStepRejection): InverseStepResult {
  return { ok: false, reason };
}

function withResolvedStatus(state: GameState): GameState {
  return { ...state, status: resolveGameStatus(state) };
}

function withFaceUp(cards: CardRegistry, cardId: CardId, faceUp: boolean): CardRegistry {
  return { ...cards, [cardId]: { ...cards[cardId], faceUp } } as CardRegistry;
}

function replaceAt<T>(items: readonly T[], index: number, item: T): T[] {
  return items.map((existing, existingIndex) => (existingIndex === index ? item : existing));
}
