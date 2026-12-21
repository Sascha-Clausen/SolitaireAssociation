import type { CardId } from '@/domain/value-objects/card-id';
import type { CategoryId } from '@/domain/value-objects/category-id';
import type {
  CardViewModel,
  FoundationSlotViewModel,
  GameViewModel,
  TableauColumnViewModel,
  WasteCardViewModel,
} from '@/presentation/selectors/game-view-model';

/** A face-up word card view model; override any field. */
export function card(id: string, overrides: Partial<CardViewModel> = {}): CardViewModel {
  return {
    id: id as CardId,
    kind: 'word',
    label: id,
    faceUp: true,
    selected: false,
    draggable: false,
    dragStackCardIds: [],
    wordCount: null,
    ...overrides,
  };
}

export function column(
  columnIndex: number,
  cards: readonly CardViewModel[],
): TableauColumnViewModel {
  return {
    columnIndex,
    cards,
    isEmpty: cards.length === 0,
    topCardId: cards.at(-1)?.id ?? null,
    validDestination: false,
    pulseKey: null,
    pulseCardIds: [],
  };
}

export function emptySlot(slotIndex: number): FoundationSlotViewModel {
  return {
    slotIndex,
    isEmpty: true,
    categoryCardId: null,
    categoryId: null,
    categoryName: null,
    assignedCount: 0,
    requiredCount: 0,
    progressLabel: '',
    validDestination: false,
    pulseKey: null,
  };
}

export function activeSlot(
  slotIndex: number,
  cardId: string,
  name: string,
): FoundationSlotViewModel {
  return {
    ...emptySlot(slotIndex),
    isEmpty: false,
    categoryCardId: cardId as CardId,
    categoryId: `cat-${name}` as CategoryId,
    categoryName: name,
    assignedCount: 1,
    requiredCount: 4,
    progressLabel: '1 / 4',
  };
}

export function waste(ids: readonly string[]): readonly WasteCardViewModel[] {
  return ids.map((id, index) => ({ ...card(id), isTop: index === ids.length - 1 }));
}

/**
 * A board with four columns: column 0 holds a face-down card under two face-up words, column 1 a
 * single word, column 2 a category card, column 3 is empty. Two slots, one active.
 */
export function boardViewModel(overrides: Partial<GameViewModel> = {}): GameViewModel {
  const wasteCards = waste(['w1', 'w2', 'w3']);
  return {
    levelId: 'level',
    levelName: 'Level',
    status: 'PLAYING' as GameViewModel['status'],
    movesRemaining: 20,
    isPlaying: true,
    isLevelCompleted: false,
    isOutOfMoves: false,
    completedCategories: 0,
    totalCategories: 2,
    completedCategoryNames: [],
    remainingCategoryNames: ['Fruit', 'Tools'],
    tableauColumns: [
      column(0, [
        card('down', { faceUp: false, label: '' }),
        card('apple'),
        card('pear', { draggable: true, dragStackCardIds: ['pear' as CardId] }),
      ]),
      column(1, [card('hammer')]),
      column(2, [card('fruit', { kind: 'category', label: 'Fruit' })]),
      column(3, []),
    ],
    foundationSlots: [activeSlot(0, 'tools', 'Tools'), emptySlot(1)],
    drawPile: { remainingCount: 7, canDraw: true, canRecycle: false },
    wastePile: { cards: wasteCards, isEmpty: false, topCardId: 'w3' as CardId },
    isStuck: false,
    canSendBack: false,
    ...overrides,
  };
}
