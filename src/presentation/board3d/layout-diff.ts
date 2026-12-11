import type { CardId } from '@/domain/value-objects/card-id';
import type { Rect } from '../drag/drop-zones';
import type { BoardLayout, CardPlacement } from './board-layout';

export type CardMove = {
  readonly cardId: CardId;
  readonly from: Rect;
  readonly to: Rect;
  /** Position among the moved cards, bottom of a stack first: the flights leave in this order. */
  readonly order: number;
};

export type LayoutDiff = {
  readonly moved: readonly CardMove[];
  /** Cards on the board now that were not before, such as a drawn card. */
  readonly entered: readonly CardPlacement[];
  /** Cards turned face up in place. */
  readonly flipped: readonly CardId[];
  /** Cards that left the board, such as a completed category's card. */
  readonly removed: readonly CardPlacement[];
};

const sameRect = (a: Rect, b: Rect) => a.x === b.x && a.y === b.y;

/** What changed between two layouts of one board, to start flights, flips and bursts. */
export function diffLayouts(previous: BoardLayout | null, next: BoardLayout): LayoutDiff {
  if (previous === null) {
    return { moved: [], entered: [], flipped: [], removed: [] };
  }
  const before = new Map(previous.cards.map((placement) => [placement.card.id, placement]));
  const nextIds = new Set(next.cards.map((placement) => placement.card.id));

  const moved = next.cards
    .filter((placement) => {
      const old = before.get(placement.card.id);
      return old !== undefined && !sameRect(old.rect, placement.rect);
    })
    .sort((a, b) => a.layer - b.layer)
    .map((placement, order) => ({
      cardId: placement.card.id,
      from: (before.get(placement.card.id) as CardPlacement).rect,
      to: placement.rect,
      order,
    }));

  return {
    moved,
    entered: next.cards.filter((placement) => !before.has(placement.card.id)),
    flipped: next.cards
      .filter(
        (placement) =>
          placement.card.faceUp && before.get(placement.card.id)?.card.faceUp === false,
      )
      .map((placement) => placement.card.id),
    removed: previous.cards.filter((placement) => !nextIds.has(placement.card.id)),
  };
}

/** The rect of a slot whose word count rose from `before` to `after`, or null when none rose. */
function risenSlotRect(before: BoardLayout | null, after: BoardLayout): Rect | null {
  if (before === null) return null;
  for (const slot of after.slots) {
    const previous = before.slots.find((candidate) => candidate.slotIndex === slot.slotIndex);
    if (previous !== undefined && slot.assignedCount > previous.assignedCount) return slot.rect;
  }
  return null;
}

/**
 * Where a removed card flies (`docs/game-rules.md` §12.6), or null when it simply leaves. A word
 * that completes its category flies to the category card the completion removes; a word that
 * joins an open category flies to that category's slot.
 */
export function joinTargetOf(
  placement: CardPlacement,
  removed: readonly CardPlacement[],
  before: BoardLayout | null,
  after: BoardLayout,
): Rect | null {
  if (placement.card.kind !== 'word') return null;
  const completed = removed.find((candidate) => candidate.pile === 'foundation');
  return completed?.rect ?? risenSlotRect(before, after);
}
