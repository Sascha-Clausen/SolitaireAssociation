import type { Rect } from '../drag/drop-zones';
import {
  calculateCardSize,
  calculateFoundationSpacing,
  cardLayout,
  stackCardStep,
  wasteStripWidth,
  type CardSize,
} from '../layout/card-layout';
import type {
  CardViewModel,
  FoundationSlotViewModel,
  GameViewModel,
} from '../selectors/game-view-model';
import { spacing } from '../theme';

/**
 * Where a card's word shows (`docs/game-rules.md` §12.6): centred on a whole face, on one line in
 * the top strip of a covered tableau card, along the right strip of a covered waste card, or not
 * at all on a face-down card.
 */
export type CardFace = 'centre' | 'topStrip' | 'sideStrip' | 'none';

export type CardPlacement = {
  readonly card: CardViewModel;
  /** The whole card, in board points. */
  readonly rect: Rect;
  /** The part of the card that shows and can be touched. */
  readonly hit: Rect;
  readonly face: CardFace;
  /** Drawing order: a higher layer lies on top. */
  readonly layer: number;
  readonly pile: 'tableau' | 'waste' | 'foundation';
};

export type ColumnPlacement = {
  readonly columnIndex: number;
  readonly rect: Rect;
  /** True when the dragged cards may legally move onto this column. */
  readonly legal: boolean;
};

export type SlotPlacement = {
  readonly slotIndex: number;
  readonly rect: Rect;
  readonly assignedCount: number;
  /** True when the dragged card may go here, a wrong category included. */
  readonly legal: boolean;
};

export type DrawPilePlacement = {
  readonly rect: Rect;
  readonly remainingCount: number;
  readonly canDraw: boolean;
  readonly canRecycle: boolean;
};

/** The board laid out flat in board points: the classic layout of `docs/ui.md` §7, unscrolled. */
export type BoardLayout = {
  readonly width: number;
  readonly height: number;
  readonly cardSize: CardSize;
  readonly cards: readonly CardPlacement[];
  readonly columns: readonly ColumnPlacement[];
  readonly slots: readonly SlotPlacement[];
  readonly drawPile: DrawPilePlacement;
};

const PILE_ROW_TOP = spacing.sm;
const ROW_GAP = spacing.md;

const rectAt = (x: number, y: number, size: CardSize): Rect => ({
  x,
  y,
  width: size.width,
  height: size.height,
});

/** A slot's category card as a card view model, so both piles draw it the same way. */
function slotCard(slot: FoundationSlotViewModel): CardViewModel | null {
  if (slot.categoryCardId === null) {
    return null;
  }
  return {
    id: slot.categoryCardId,
    kind: 'category',
    label: slot.categoryName ?? '',
    faceUp: true,
    selected: false,
    draggable: false,
    dragStackCardIds: [],
    wordCount: { current: slot.assignedCount, total: slot.requiredCount },
  };
}

export function layoutBoard(viewModel: GameViewModel, width: number): BoardLayout {
  const columnCount = Math.max(1, viewModel.tableauColumns.length);
  const size = calculateCardSize(width, columnCount);
  const padding = cardLayout.boardPadding;
  const cards: CardPlacement[] = [];

  // Pile row: the draw pile in the right corner, the waste fanned to its left.
  const drawRect = rectAt(width - padding - size.width, PILE_ROW_TOP, size);
  const fanRight = drawRect.x - spacing.md;
  const stripWidth = wasteStripWidth(size.width);
  viewModel.wastePile.cards.forEach((card, index, waste) => {
    const rect = rectAt(fanRight - size.width - index * stripWidth, PILE_ROW_TOP, size);
    const covered = index < waste.length - 1;
    cards.push({
      card,
      rect,
      hit: covered ? { ...rect, x: rect.x + size.width - stripWidth, width: stripWidth } : rect,
      face: !card.faceUp ? 'none' : covered ? 'sideStrip' : 'centre',
      layer: index,
      pile: 'waste',
    });
  });

  // Foundation: spread across the full width below the pile row.
  const foundationTop = PILE_ROW_TOP + size.height + spacing.sm + spacing.sm;
  const { gap, edge } = calculateFoundationSpacing(
    width,
    viewModel.foundationSlots.length,
    size.width,
  );
  const slots = viewModel.foundationSlots.map((slot, index) => {
    const rect = rectAt(edge + index * (size.width + gap), foundationTop, size);
    const card = slotCard(slot);
    if (card !== null) {
      cards.push({ card, rect, hit: rect, face: 'centre', layer: 0, pile: 'foundation' });
    }
    return {
      slotIndex: slot.slotIndex,
      rect,
      assignedCount: slot.assignedCount,
      legal: slot.validDestination,
    };
  });

  // Tableau: columns below the foundation, cards one strip apart.
  const tableauTop = foundationTop + size.height + ROW_GAP;
  const strip = stackCardStep(size.width);
  let deepest = tableauTop + size.height;
  viewModel.tableauColumns.forEach((column, columnPosition) => {
    const x = padding + columnPosition * (size.width + cardLayout.columnGap);
    column.cards.forEach((card, index) => {
      const rect = rectAt(x, tableauTop + index * strip, size);
      const covered = index < column.cards.length - 1;
      deepest = Math.max(deepest, rect.y + rect.height);
      cards.push({
        card,
        rect,
        hit: covered ? { ...rect, height: strip } : rect,
        face: !card.faceUp ? 'none' : covered ? 'topStrip' : 'centre',
        layer: index,
        pile: 'tableau',
      });
    });
  });

  const height = deepest + ROW_GAP;
  const columns = viewModel.tableauColumns.map((column, columnPosition) => ({
    columnIndex: column.columnIndex,
    legal: column.validDestination,
    rect: {
      x: padding + columnPosition * (size.width + cardLayout.columnGap),
      y: tableauTop,
      width: size.width,
      height: height - tableauTop,
    },
  }));

  return {
    width,
    height,
    cardSize: size,
    cards,
    columns,
    slots,
    drawPile: { rect: drawRect, ...viewModel.drawPile },
  };
}
