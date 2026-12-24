import type { Card } from '@/domain/entities/card';
import type { LockColor } from '@/domain/entities/lock';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import type { CardId } from '@/domain/value-objects/card-id';
import type { CategoryId } from '@/domain/value-objects/category-id';
import { findLock, findLockOfKey, isLocked } from '@/domain/rules/locks';
import { getMovableTableauStack } from '@/domain/rules/stack';
import { canSendBack, isStuck } from '@/domain/rules/stuck';
import { isGameActionValid } from '@/domain/services/move-validator';
import { GAME_STATUS, type GameStatus } from '@/domain/value-objects/game-status';
import { destinationAction, type Destination } from '../models/destination';
import type { CountUp } from '../hooks/use-count-up';
import { completionStepMs } from '../layout/card-motion-pose';
import type { Selection } from '../models/selection';
import { levelDisplayName } from '../i18n/level-name';
import { en } from '../i18n/strings-en';
import type { Strings } from '../i18n/types';

export type CardKind = 'word' | 'category';

/** Words of a category shown on its card: `current / total` (docs/game-rules.md §8.5). */
export type WordCount = {
  readonly current: number;
  readonly total: number;
};

/**
 * The lock or key icon on a face-down card (`docs/game-rules.md` §13): a locked lock, or a key
 * that is not collected yet. Never set on a face-up card.
 */
export type LockMark = {
  readonly role: 'lock' | 'key';
  readonly color: LockColor;
};

export type CardViewModel = {
  readonly id: CardId;
  readonly kind: CardKind;
  readonly label: string;
  readonly faceUp: boolean;
  readonly selected: boolean;
  readonly draggable: boolean;
  /** Cards that move together when this card is dragged; empty when not draggable. */
  readonly dragStackCardIds: readonly CardId[];
  /** Set on a face-up category card; null on word cards and face-down cards. */
  readonly wordCount?: WordCount | null;
  /** The icon a face-down card shows in its strip; `null` for an ordinary card. */
  readonly lockMark?: LockMark | null;
  /**
   * True for a locked lock on top of its column: it is pressable (for the hint) but never
   * draggable, and the board draws it as a locked card instead of a card back.
   */
  readonly locked?: boolean;
  /** The keys of a locked top lock: collected and total, for its pill. */
  readonly keyCount?: WordCount | null;
  /** A face-up category card with saved words shows a thin card edge behind it (docs/game-rules.md §8.5). */
  readonly stackMark?: boolean;
};

export type TableauColumnViewModel = {
  readonly columnIndex: number;
  readonly cards: readonly CardViewModel[];
  readonly isEmpty: boolean;
  readonly topCardId: CardId | null;
  /** True when the selected card or stack can legally move onto this column. */
  readonly validDestination: boolean;
  /** The id of the pulse of the cards that just landed here, or `null` (`docs/game-rules.md` §6). */
  readonly pulseKey: number | null;
  /** How long the pulse waits for the landing of a flight. */
  readonly pulseDelayMs?: number;
  /** The cards that landed with that pulse, bottom to top; empty when there is none. */
  readonly pulseCardIds: readonly CardId[];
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
  readonly assignedCount: number;
  readonly requiredCount: number;
  readonly progressLabel: string;
  /** True when the selected card can legally go to this slot, including a mismatched word. */
  readonly validDestination: boolean;
  /** The id of this slot's Word joins category pulse, or `null` (`docs/game-rules.md` §8.2). */
  readonly pulseKey: number | null;
  /** How long the pulse waits for the landing of a flight. */
  readonly pulseDelayMs?: number;
  /** Set for a category card that was just placed here: it settles into the slot. */
  readonly settle?: { readonly key: number; readonly delayMs?: number };
  /** The word count of the card counts up. */
  readonly countUp?: CountUp;
  /**
   * The category that just completed here, still shown while its completion animation plays
   * (`docs/game-rules.md` §8.3), or `null`. The slot is otherwise the empty slot it really is.
   */
  readonly completing?: SlotCompletingViewModel | null;
  /** True while Send back picks and this slot can be sent back (`docs/game-rules.md` §12.2). */
  readonly sendBackTarget?: boolean;
};

export type SlotCompletingViewModel = {
  /** The completion id; a new one plays the animation again. */
  readonly key: number;
  readonly categoryName: string;
  readonly requiredCount: number;
  /** How long the animation waits for the landing of a flight. */
  readonly delayMs?: number;
  readonly countUp?: CountUp;
};

/** A category just completed in this slot; the card stays visible until its animation ends. */
export type SlotCompletion = {
  readonly id: number;
  readonly slotIndex: number;
  readonly categoryId: CategoryId;
  readonly delayMs?: number;
  /** The words the slot showed before. */
  readonly fromCount?: number;
};

/** A word just joined the category in this slot; a new id plays the animation again. */
export type SlotPulse = {
  readonly id: number;
  readonly slotIndex: number;
  readonly delayMs?: number;
  /** The words the slot showed before. */
  readonly fromCount?: number;
};

/** A category card was just placed in this slot. */
export type SlotActivation = {
  readonly id: number;
  readonly slotIndex: number;
  readonly delayMs?: number;
};

/** Cards just landed on a tableau column; a new id plays the small pulse again. */
export type ColumnPulse = {
  readonly id: number;
  readonly columnIndex: number;
  readonly cardIds: readonly CardId[];
  readonly delayMs?: number;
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
  /** No useful move is left (`docs/game-rules.md` §8.6). */
  readonly isStuck: boolean;
  /** Stuck, with a slot that Send back can empty. */
  readonly canSendBack: boolean;
};

export type SelectGameViewOptions = {
  readonly selection?: Selection | null;
  readonly pulse?: SlotPulse | null;
  readonly completing?: SlotCompletion | null;
  readonly columnPulse?: ColumnPulse | null;
  readonly activation?: SlotActivation | null;
  /** True while the Send back pick is on. */
  readonly sendBackPicking?: boolean;
  /** The text of the player's language; English when omitted. */
  readonly strings?: Strings;
};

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

const NO_IDS: readonly CardId[] = [];

/** The waste pile shows only its newest cards; older ones stay hidden. */
export const WASTE_VISIBLE_CARDS = 3;

/**
 * The count on a face-up category card: `current` is its saved words plus the words of its own
 * category directly below it in a tableau column. Word cards and face-down cards get none.
 */
function wordCountOf(state: GameState, card: Card, current: number): WordCount | null {
  if (card.type !== 'category' || !card.faceUp) {
    return null;
  }

  const total =
    state.categories.find((category) => category.id === card.categoryId)?.requiredCount ?? 0;
  return { current, total };
}

/** Face-up words of the card's own category directly below it in its column. */
function wordsBelow(state: GameState, column: readonly CardId[], cardIndex: number): number {
  const card = state.cards[column[cardIndex]];
  let count = 0;
  for (let index = cardIndex - 1; index >= 0; index -= 1) {
    const below = state.cards[column[index]];
    if (!below || !below.faceUp || below.type !== 'word' || below.categoryId !== card?.categoryId) {
      break;
    }
    count += 1;
  }

  return count;
}

/** The lock facts of a card: its mark, and for a locked column top the lock look and key count. */
function lockInfoOf(
  state: GameState,
  card: Card,
  isColumnTop: boolean,
): Pick<CardViewModel, 'lockMark' | 'locked' | 'keyCount'> {
  if (card.faceUp) {
    return { lockMark: null };
  }

  const lock = findLock(state, card.id);
  if (lock !== undefined && isLocked(state, card.id)) {
    const collected = lock.keyCardIds.filter((keyId) => state.collectedKeyIds.includes(keyId));
    return {
      lockMark: { role: 'lock', color: lock.color },
      ...(isColumnTop
        ? { locked: true, keyCount: { current: collected.length, total: lock.keyCardIds.length } }
        : {}),
    };
  }

  const keyOf = findLockOfKey(state, card.id);
  if (keyOf !== undefined && !state.collectedKeyIds.includes(card.id)) {
    return { lockMark: { role: 'key', color: keyOf.color } };
  }

  return { lockMark: null };
}

function cardToViewModel(
  state: GameState,
  card: Card | undefined,
  selectedCardId: CardId | null,
  dragStackCardIds: readonly CardId[] = [],
  wordsUnder = 0,
  isColumnTop = false,
): CardViewModel | null {
  if (!card) {
    return null;
  }

  const saved = state.savedWordIds[card.id]?.length ?? 0;

  return {
    ...lockInfoOf(state, card, isColumnTop),
    id: card.id,
    kind: card.type,
    label: card.type === 'word' ? card.text : card.name,
    faceUp: card.faceUp,
    selected: card.id === selectedCardId,
    draggable: dragStackCardIds.length > 0,
    dragStackCardIds,
    wordCount: wordCountOf(state, card, saved + wordsUnder),
    stackMark: card.faceUp && saved > 0,
  };
}

/**
 * The face of a card that flies across the board, whether or not it is on a pile the board shows.
 * A category card keeps the word count it has in its column or slot.
 */
export function selectTravelCard(state: GameState, cardId: CardId): CardViewModel | null {
  const column = state.tableau.find((candidate) => candidate.includes(cardId));
  const slot = state.foundation.find((candidate) => candidate.categoryCardId === cardId);
  const under =
    column === undefined
      ? (slot?.assignedWordIds.length ?? 0)
      : wordsBelow(state, column, column.indexOf(cardId));
  const card = state.cards[cardId];
  return card ? cardToViewModel(state, { ...card, faceUp: true }, null, NO_IDS, under) : null;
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
  selection: Selection | null,
  pulse: SlotPulse | null,
  completing: SlotCompletion | null,
  strings: Strings,
  sendBackTargets: boolean,
  activation: SlotActivation | null,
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

  const activated = activation?.slotIndex === slotIndex ? activation : null;
  const delay = (ms: number | undefined) => (ms ? { delayMs: ms } : {});
  // A new category counts from nothing; a joining word from what the slot showed before.
  const countUp = activated
    ? { key: activated.id, from: 0, ...delay(activated.delayMs) }
    : pulse?.slotIndex === slotIndex && pulse.fromCount !== undefined
      ? { key: pulse.id, from: pulse.fromCount, ...delay(pulse.delayMs) }
      : undefined;

  return {
    ...(activated ? { settle: { key: activated.id, ...delay(activated.delayMs) } } : {}),
    ...(countUp ? { countUp } : {}),
    slotIndex,
    isEmpty: categoryCard === undefined,
    categoryCardId: slot?.categoryCardId ?? null,
    categoryId,
    categoryName: category?.name ?? (categoryCard?.type === 'category' ? categoryCard.name : null),
    assignedCount,
    requiredCount,
    progressLabel:
      requiredCount > 0
        ? strings.game.wordCount(assignedCount, requiredCount)
        : strings.game.emptySlot,
    validDestination: isValidDestination(state, selection, { kind: 'foundation', slotIndex }),
    pulseKey: pulse?.slotIndex === slotIndex ? pulse.id : null,
    ...(pulse?.slotIndex === slotIndex && pulse.delayMs ? { pulseDelayMs: pulse.delayMs } : {}),
    completing:
      categoryCard === undefined && completing?.slotIndex === slotIndex
        ? selectCompleting(state, completing)
        : null,
    sendBackTarget: sendBackTargets && categoryCard !== undefined,
  };
}

function selectCompleting(
  state: GameState,
  completing: SlotCompletion,
): SlotCompletingViewModel | null {
  const category = state.categories.find((candidate) => candidate.id === completing.categoryId);
  return category
    ? {
        key: completing.id,
        categoryName: category.name,
        requiredCount: category.requiredCount,
        ...(completing.delayMs ? { delayMs: completing.delayMs } : {}),
        ...(completing.fromCount === undefined
          ? {}
          : {
              countUp: {
                key: completing.id,
                from: completing.fromCount,
                stepMs: completionStepMs(category.requiredCount - completing.fromCount),
                ...(completing.delayMs ? { delayMs: completing.delayMs } : {}),
              },
            }),
      }
    : null;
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
  const selection = options.selection ?? null;
  const selectedCardId = selection?.cardId ?? null;
  const columnPulse = options.columnPulse ?? null;
  const strings = options.strings ?? en;
  const isPlaying = state.status === GAME_STATUS.PLAYING;
  const hasMoves = state.movesRemaining > 0;
  const sendBackPossible = canSendBack(state);
  const sendBackTargets = (options.sendBackPicking ?? false) && sendBackPossible;

  const tableauColumns: TableauColumnViewModel[] = state.tableau.map((column, columnIndex) => {
    const cards = column
      .map((cardId, cardIndex) => {
        const stack = isPlaying ? getMovableTableauStack(state, columnIndex, cardId) : null;
        return cardToViewModel(
          state,
          state.cards[cardId],
          selectedCardId,
          stack?.ok ? stack.stack : NO_IDS,
          wordsBelow(state, column, cardIndex),
          cardIndex === column.length - 1,
        );
      })
      .filter((card): card is CardViewModel => card !== null);

    return {
      columnIndex,
      cards,
      isEmpty: cards.length === 0,
      topCardId: cards.length > 0 ? cards[cards.length - 1].id : null,
      validDestination: isValidDestination(state, selection, { kind: 'tableau', columnIndex }),
      pulseKey: columnPulse?.columnIndex === columnIndex ? columnPulse.id : null,
      ...(columnPulse?.columnIndex === columnIndex && columnPulse.delayMs
        ? { pulseDelayMs: columnPulse.delayMs }
        : {}),
      pulseCardIds: columnPulse?.columnIndex === columnIndex ? columnPulse.cardIds : NO_IDS,
    };
  });

  const visibleWaste = state.wastePile.slice(-WASTE_VISIBLE_CARDS);
  const wasteCards: WasteCardViewModel[] = visibleWaste
    .map((cardId, index, visible) => {
      // The last visible card is the newest card of the whole pile.
      const isTop = index === visible.length - 1;
      const card = cardToViewModel(
        state,
        state.cards[cardId],
        selectedCardId,
        isPlaying && isTop && state.cards[cardId]?.faceUp ? [cardId] : NO_IDS,
      );
      return card ? { ...card, isTop } : null;
    })
    .filter((card): card is WasteCardViewModel => card !== null);

  const completedCategoryNames = state.completedCategoryIds
    .map((categoryId) => categoryName(state, categoryId))
    .filter((name): name is string => name !== null);

  const remainingCategoryNames = state.categories
    .filter((category) => !state.completedCategoryIds.includes(category.id))
    .map((category) => category.name);

  return {
    levelId: state.levelId,
    levelName: levelDisplayName(level.id, level.name, strings),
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
      selectFoundationSlot(
        state,
        slotIndex,
        selection,
        options.pulse ?? null,
        options.completing ?? null,
        strings,
        sendBackTargets,
        options.activation ?? null,
      ),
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
    isStuck: isStuck(state),
    canSendBack: sendBackPossible,
  };
}
