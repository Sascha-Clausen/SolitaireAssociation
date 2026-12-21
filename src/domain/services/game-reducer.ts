import { createEmptyFoundationSlot, type FoundationSlot } from '../entities/foundation-slot';
import type { CardSource, GameActionOutcome, ValidatedGameAction } from '../models/game-action';
import type { CardRegistry, GameState, SavedWordIds } from '../models/game-state';
import { DEFAULT_MOVE_RULES, type MoveRules } from '../models/move-rules';
import { resolveGameStatus } from '../rules/completion';
import { isLocked, settleLocks } from '../rules/locks';
import { GAME_STATUS } from '../value-objects/game-status';
import type { CardId } from '../value-objects/card-id';
import type { CategoryId } from '../value-objects/category-id';

export type GameReducerResult = {
  readonly state: GameState;
  readonly outcome: GameActionOutcome;
};

function setCardFaceUp(cards: CardRegistry, cardId: CardId, faceUp: boolean): CardRegistry {
  const card = cards[cardId];
  if (!card || card.faceUp === faceUp) {
    return cards;
  }

  return { ...cards, [cardId]: { ...card, faceUp } } as CardRegistry;
}

/**
 * Flips a newly exposed tableau top card face-up. This is free and happens after cards leave a
 * column, before the game status is resolved. A lock that still misses a key stays face-down.
 */
function flipExposedTopCard(
  state: GameState,
  cards: CardRegistry,
  column: readonly CardId[],
): CardRegistry {
  if (column.length === 0) {
    return cards;
  }

  const topId = column[column.length - 1];
  return isLocked(state, topId) ? cards : setCardFaceUp(cards, topId, true);
}

function withoutSavedWords(savedWordIds: SavedWordIds, ownerId: CardId): SavedWordIds {
  const rest = { ...savedWordIds };
  delete rest[ownerId];
  return rest;
}

/** Settles the free lock consequences (docs/game-rules.md §13), then resolves the status. */
function withResolvedStatus(settling: GameState): GameState {
  const state = settleLocks(settling);
  const status = resolveGameStatus(state);
  return status === state.status ? state : { ...state, status };
}

function removeCardsFromBoard(
  state: GameState,
  cardIds: readonly CardId[],
): Pick<GameState, 'tableau' | 'drawPile' | 'wastePile' | 'foundation' | 'removedCardIds'> {
  const removing = new Set<string>(cardIds);

  const tableau = state.tableau.map((column) => column.filter((cardId) => !removing.has(cardId)));
  const drawPile = state.drawPile.filter((cardId) => !removing.has(cardId));
  const wastePile = state.wastePile.filter((cardId) => !removing.has(cardId));
  const foundation: FoundationSlot[] = state.foundation.map((slot) => ({
    categoryCardId:
      slot.categoryCardId !== null && removing.has(slot.categoryCardId)
        ? null
        : slot.categoryCardId,
    assignedWordIds: slot.assignedWordIds.filter((cardId) => !removing.has(cardId)),
  }));

  const removedCardIds = [...state.removedCardIds];
  for (const cardId of cardIds) {
    if (!removedCardIds.includes(cardId)) {
      removedCardIds.push(cardId);
    }
  }

  return { tableau, drawPile, wastePile, foundation, removedCardIds };
}

type SourceRemoval = {
  readonly tableau: readonly (readonly CardId[])[];
  readonly wastePile: readonly CardId[];
  readonly cards: CardRegistry;
};

function removeFromSource(state: GameState, source: CardSource): SourceRemoval {
  if (source.kind === 'wastePile') {
    return {
      tableau: state.tableau,
      wastePile: state.wastePile.slice(0, -1),
      cards: state.cards,
    };
  }

  const column = state.tableau[source.columnIndex];
  const remaining = column.slice(0, source.cardIndex);
  const tableau = state.tableau.map((candidate, index) =>
    index === source.columnIndex ? remaining : candidate,
  );

  return {
    tableau,
    wastePile: state.wastePile,
    cards: flipExposedTopCard(state, state.cards, remaining),
  };
}

/**
 * Moves a card from its source onto a foundation slot, spending one move. Returns the state
 * before any category completion is checked.
 */
function moveOntoFoundation(
  state: GameState,
  source: CardSource,
  cardId: CardId,
  slotIndex: number,
  toSlot: (slot: FoundationSlot) => FoundationSlot,
): GameState {
  const removed = removeFromSource(state, source);
  const foundation = state.foundation.map((slot, index) =>
    index === slotIndex ? toSlot(slot) : slot,
  );

  return {
    ...state,
    cards: setCardFaceUp(removed.cards, cardId, true),
    tableau: removed.tableau,
    wastePile: removed.wastePile,
    foundation,
    movesRemaining: state.movesRemaining - 1,
  };
}

/**
 * Completes the category in the same move when its foundation slot holds all required words;
 * otherwise the move simply applies.
 */
function completeCategoryIfFull(
  moved: GameState,
  slotIndex: number,
  categoryId: CategoryId,
): GameReducerResult {
  const category = moved.categories.find((candidate) => candidate.id === categoryId);
  const slot = moved.foundation[slotIndex];
  const completed = category !== undefined && slot.assignedWordIds.length >= category.requiredCount;

  if (!completed) {
    return { state: withResolvedStatus(moved), outcome: { kind: 'APPLIED' } };
  }

  const cardsToRemove = [slot.categoryCardId, ...slot.assignedWordIds].filter(
    (cardId): cardId is CardId => cardId !== null,
  );
  const next = withResolvedStatus({
    ...moved,
    ...removeCardsFromBoard(moved, cardsToRemove),
    completedCategoryIds: [...moved.completedCategoryIds, categoryId],
  });

  return {
    state: next,
    outcome: {
      kind: 'CATEGORY_COMPLETED',
      categoryId,
      levelCompleted: next.status === GAME_STATUS.LEVEL_COMPLETED,
    },
  };
}

/**
 * Executes a validated action immutably and resolves the game status.
 *
 * The reducer never re-validates: `validateGameAction` must be called first. It also never
 * mutates the input state, so it is safe to freeze states in tests.
 */
export function gameReducer(
  state: GameState,
  action: ValidatedGameAction,
  rules: MoveRules = DEFAULT_MOVE_RULES,
): GameReducerResult {
  switch (action.type) {
    case 'DRAW_CARD': {
      const cards = setCardFaceUp(state.cards, action.cardId, true);
      const drawPile = state.drawPile.slice(0, -1);
      const wastePile = [...state.wastePile, action.cardId];
      const next = withResolvedStatus({
        ...state,
        cards,
        drawPile,
        wastePile,
        movesRemaining: state.movesRemaining - 1,
      });

      return { state: next, outcome: { kind: 'APPLIED' } };
    }

    case 'RECYCLE_WASTE': {
      let cards = state.cards;
      for (const cardId of action.cardIds) {
        cards = setCardFaceUp(cards, cardId, false);
      }

      const next = withResolvedStatus({
        ...state,
        cards,
        drawPile: [...action.cardIds].reverse(),
        wastePile: [],
        movesRemaining: state.movesRemaining - 1,
      });

      return { state: next, outcome: { kind: 'APPLIED' } };
    }

    case 'MOVE_TABLEAU_STACK': {
      const sourceColumn = state.tableau[action.fromColumnIndex];
      const remaining = sourceColumn.slice(0, action.cardIndex);
      const destinationColumn = [...state.tableau[action.toColumnIndex], ...action.stack];
      const tableau = state.tableau.map((column, index) => {
        if (index === action.fromColumnIndex) {
          return remaining;
        }
        if (index === action.toColumnIndex) {
          return destinationColumn;
        }
        return column;
      });
      const cards = flipExposedTopCard(state, state.cards, remaining);
      const next = withResolvedStatus({
        ...state,
        cards,
        tableau,
        movesRemaining: state.movesRemaining - 1,
      });

      return { state: next, outcome: { kind: 'APPLIED' } };
    }

    case 'MOVE_WASTE_TO_TABLEAU': {
      const destinationColumn = [...state.tableau[action.toColumnIndex], action.cardId];
      const tableau = state.tableau.map((column, index) =>
        index === action.toColumnIndex ? destinationColumn : column,
      );
      const next = withResolvedStatus({
        ...state,
        tableau,
        wastePile: state.wastePile.slice(0, -1),
        movesRemaining: state.movesRemaining - 1,
      });

      return { state: next, outcome: { kind: 'APPLIED' } };
    }

    case 'ACTIVATE_CATEGORY': {
      const moved = moveOntoFoundation(
        state,
        action.source,
        action.cardId,
        action.slotIndex,
        () => ({
          categoryCardId: action.cardId,
          assignedWordIds: [...(action.savedWordIds ?? []), ...(action.stackWordIds ?? [])],
        }),
      );
      const activated = action.savedWordIds
        ? { ...moved, savedWordIds: withoutSavedWords(moved.savedWordIds, action.cardId) }
        : moved;

      return completeCategoryIfFull(activated, action.slotIndex, action.categoryId);
    }

    case 'ASSIGN_WORD': {
      if (!action.matchesCategory) {
        const next =
          rules.incorrectAssociationCost === 0
            ? state
            : withResolvedStatus({
                ...state,
                movesRemaining: state.movesRemaining - rules.incorrectAssociationCost,
              });

        return {
          state: next,
          outcome: {
            kind: 'INCORRECT_ASSOCIATION',
            cardId: action.cardId,
            wordCategoryId: action.categoryId,
            slotCategoryId: action.slotCategoryId,
          },
        };
      }

      const moved = moveOntoFoundation(
        state,
        action.source,
        action.cardId,
        action.slotIndex,
        (slot) => ({
          categoryCardId: slot.categoryCardId,
          assignedWordIds: [...slot.assignedWordIds, ...(action.stackWordIds ?? [action.cardId])],
        }),
      );

      return completeCategoryIfFull(moved, action.slotIndex, action.slotCategoryId);
    }

    case 'SEND_BACK_CATEGORY': {
      const foundation = state.foundation.map((slot, index) =>
        index === action.slotIndex ? createEmptyFoundationSlot() : slot,
      );
      const savedWordIds =
        action.wordIds.length > 0
          ? { ...state.savedWordIds, [action.cardId]: [...action.wordIds] }
          : state.savedWordIds;
      const next = withResolvedStatus({
        ...state,
        cards: setCardFaceUp(state.cards, action.cardId, false),
        foundation,
        drawPile: [action.cardId, ...state.drawPile],
        savedWordIds,
        movesRemaining: state.movesRemaining - 1,
      });

      return { state: next, outcome: { kind: 'APPLIED' } };
    }

    case 'GRANT_MOVES': {
      const next = withResolvedStatus({
        ...state,
        movesRemaining: state.movesRemaining + action.amount,
      });

      return { state: next, outcome: { kind: 'MOVES_GRANTED', amount: action.amount } };
    }
  }
}
