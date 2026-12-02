import type { Card } from '@/domain/entities/card';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import type { CardId } from '@/domain/value-objects/card-id';
import type { CategoryId } from '@/domain/value-objects/category-id';
import { isGameActionValid } from '@/domain/services/move-validator';
import { GAME_STATUS, type GameStatus } from '@/domain/value-objects/game-status';
import { locateSelection, type Selection } from '../models/selection';

export type CardKind = 'word' | 'category';

export type CardViewModel = {
  readonly id: CardId;
  readonly kind: CardKind;
  readonly label: string;
  readonly faceUp: boolean;
  readonly selected: boolean;
};

export type TableauColumnViewModel = {
  readonly columnIndex: number;
  readonly cards: readonly CardViewModel[];
  readonly isEmpty: boolean;
  readonly topCardId: CardId | null;
  /** True when the selected card or stack can legally move onto this column. */
  readonly validDestination: boolean;
};

export type WasteCardViewModel = CardViewModel & {
  readonly isTop: boolean;
};

export type WastePileViewModel = {
  readonly cards: readonly WasteCardViewModel[];
  readonly isEmpty: boolean;
  readonly topCardId: CardId | null;
};

export type FoundationSlotViewModel = {
  readonly slotIndex: number;
  readonly isEmpty: boolean;
  readonly categoryCardId: CardId | null;
  readonly categoryId: CategoryId | null;
  readonly categoryName: string | null;
  readonly words: readonly CardViewModel[];
  readonly assignedCount: number;
  readonly requiredCount: number;
  readonly progress: number;
  readonly progressLabel: string;
  /** True when the selected card can legally go to this slot, including a mismatched word. */
  readonly validDestination: boolean;
};

export type DrawPileViewModel = {
  readonly remainingCount: number;
  readonly canDraw: boolean;
  readonly canRecycle: boolean;
};

export type GameViewModel = {
  readonly levelId: string;
  readonly levelName: string;
  readonly status: GameStatus;
  readonly movesRemaining: number;
  readonly isPlaying: boolean;
  readonly isLevelCompleted: boolean;
  readonly isOutOfMoves: boolean;
  readonly completedCategories: number;
  readonly totalCategories: number;
  readonly completedCategoryNames: readonly string[];
  readonly remainingCategoryNames: readonly string[];
  readonly tableauColumns: readonly TableauColumnViewModel[];
  readonly foundationSlots: readonly FoundationSlotViewModel[];
  readonly drawPile: DrawPileViewModel;
  readonly wastePile: WastePileViewModel;
};

export type SelectGameViewOptions = {
  /** Phase 7 compatibility; prefer `selection`. */
  readonly selectedCardId?: CardId | null;
  readonly selection?: Selection | null;
};

type Destination =
  | { readonly kind: 'tableau'; readonly columnIndex: number }
  | { readonly kind: 'foundation'; readonly slotIndex: number };

function destinationAction(
  state: GameState,
  selection: Selection,
  destination: Destination,
): GameAction | null {
  if (destination.kind === 'tableau') {
    if (selection.kind === 'tableau') {
      if (selection.columnIndex === destination.columnIndex) {
        return null;
      }

      return {
        type: 'MOVE_TABLEAU_STACK',
        fromColumnIndex: selection.columnIndex,
        cardId: selection.cardId,
        toColumnIndex: destination.columnIndex,
      };
    }

    return { type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: destination.columnIndex };
  }

  const card = state.cards[selection.cardId];
  if (!card) {
    return null;
  }

  return card.type === 'category'
    ? { type: 'ACTIVATE_CATEGORY', cardId: selection.cardId, slotIndex: destination.slotIndex }
    : { type: 'ASSIGN_WORD', cardId: selection.cardId, slotIndex: destination.slotIndex };
}

/** Asks the domain validator whether the selection can move to the destination. */
function isValidDestination(
  state: GameState,
  selection: Selection | null,
  destination: Destination,
): boolean {
  if (selection === null) {
    return false;
  }

  const action = destinationAction(state, selection, destination);
  return action !== null && isGameActionValid(state, action);
}

const NO_CARDS: readonly CardViewModel[] = [];

function cardToViewModel(
  card: Card | undefined,
  selectedCardId: CardId | null,
): CardViewModel | null {
  if (!card) {
    return null;
  }

  return {
    id: card.id,
    kind: card.type,
    label: card.type === 'word' ? card.text : card.name,
    faceUp: card.faceUp,
    selected: card.id === selectedCardId,
  };
}

function categoryName(state: GameState, categoryId: CategoryId | null): string | null {
  if (categoryId === null) {
    return null;
  }

  return state.categories.find((category) => category.id === categoryId)?.name ?? null;
}

function selectFoundationSlot(
  state: GameState,
  slotIndex: number,
  selectedCardId: CardId | null,
  selection: Selection | null,
): FoundationSlotViewModel {
  const slot = state.foundation[slotIndex];
  const categoryCard = slot?.categoryCardId ? state.cards[slot.categoryCardId] : undefined;
  const categoryId =
    categoryCard && categoryCard.type === 'category' ? categoryCard.categoryId : null;
  const category = categoryId
    ? state.categories.find((candidate) => candidate.id === categoryId)
    : undefined;
  const requiredCount = category?.requiredCount ?? 0;
  const assignedCount = slot?.assignedWordIds.length ?? 0;

  const words =
    slot?.assignedWordIds
      .map((cardId) => cardToViewModel(state.cards[cardId], selectedCardId))
      .filter((card): card is CardViewModel => card !== null) ?? NO_CARDS;

  return {
    slotIndex,
    isEmpty: categoryCard === undefined,
    categoryCardId: slot?.categoryCardId ?? null,
    categoryId,
    categoryName: category?.name ?? (categoryCard?.type === 'category' ? categoryCard.name : null),
    words,
    assignedCount,
    requiredCount,
    progress: requiredCount > 0 ? Math.min(1, assignedCount / requiredCount) : 0,
    progressLabel: requiredCount > 0 ? `${assignedCount} / ${requiredCount}` : 'Empty',
    validDestination: isValidDestination(state, selection, { kind: 'foundation', slotIndex }),
  };
}

/**
 * Projects the domain game state into display-only data.
 *
 * Components receive this view model and render it. They never read `GameState` directly and
 * never calculate rules; selection is passed in so the selector stays pure.
 */
export function selectGameViewModel(
  state: GameState,
  level: LevelDefinition,
  options: SelectGameViewOptions = {},
): GameViewModel {
  const selection =
    options.selection ??
    (options.selectedCardId ? locateSelection(state, options.selectedCardId) : null);
  const selectedCardId = selection?.cardId ?? options.selectedCardId ?? null;
  const isPlaying = state.status === GAME_STATUS.PLAYING;
  const hasMoves = state.movesRemaining > 0;

  const tableauColumns: TableauColumnViewModel[] = state.tableau.map((column, columnIndex) => {
    const cards = column
      .map((cardId) => cardToViewModel(state.cards[cardId], selectedCardId))
      .filter((card): card is CardViewModel => card !== null);

    return {
      columnIndex,
      cards,
      isEmpty: cards.length === 0,
      topCardId: cards.length > 0 ? cards[cards.length - 1].id : null,
      validDestination: isValidDestination(state, selection, { kind: 'tableau', columnIndex }),
    };
  });

  const wasteCards: WasteCardViewModel[] = state.wastePile
    .map((cardId) => cardToViewModel(state.cards[cardId], selectedCardId))
    .filter((card): card is CardViewModel => card !== null)
    .map((card, index, all) => ({ ...card, isTop: index === all.length - 1 }));

  const completedCategoryNames = state.completedCategoryIds
    .map((categoryId) => categoryName(state, categoryId))
    .filter((name): name is string => name !== null);

  const remainingCategoryNames = state.categories
    .filter((category) => !state.completedCategoryIds.includes(category.id))
    .map((category) => category.name);

  return {
    levelId: state.levelId,
    levelName: level.name,
    status: state.status,
    movesRemaining: state.movesRemaining,
    isPlaying,
    isLevelCompleted: state.status === GAME_STATUS.LEVEL_COMPLETED,
    isOutOfMoves: state.status === GAME_STATUS.OUT_OF_MOVES,
    completedCategories: completedCategoryNames.length,
    totalCategories: state.categories.length,
    completedCategoryNames,
    remainingCategoryNames,
    tableauColumns,
    foundationSlots: state.foundation.map((_, slotIndex) =>
      selectFoundationSlot(state, slotIndex, selectedCardId, selection),
    ),
    drawPile: {
      remainingCount: state.drawPile.length,
      canDraw: isPlaying && hasMoves && state.drawPile.length > 0,
      canRecycle:
        isPlaying && hasMoves && state.drawPile.length === 0 && state.wastePile.length > 0,
    },
    wastePile: {
      cards: wasteCards,
      isEmpty: wasteCards.length === 0,
      topCardId: wasteCards.length > 0 ? wasteCards[wasteCards.length - 1].id : null,
    },
  };
}
