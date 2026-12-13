import type { CardId } from '@/domain/value-objects/card-id';
import { contains, type DropZone, type Point } from '../drag/drop-zones';
import type { BoardLayout } from './board-layout';

/** What a tap on the table presses, as on the classic board (`docs/game-rules.md` §12.6). */
export type BoardTarget =
  | { readonly kind: 'card'; readonly cardId: CardId }
  | { readonly kind: 'slot'; readonly slotIndex: number }
  | { readonly kind: 'column'; readonly columnIndex: number }
  | { readonly kind: 'drawPile' };

/** The card, slot, draw pile or column under a table point, in that order, or `null`. */
export function hitTest(point: Point, layout: BoardLayout): BoardTarget | null {
  const card = layout.cards
    .filter((placement) => placement.pile !== 'foundation' && contains(placement.hit, point))
    .sort((a, b) => b.layer - a.layer)[0];
  if (card) {
    return { kind: 'card', cardId: card.card.id };
  }
  const slot = layout.slots.find((candidate) => contains(candidate.rect, point));
  if (slot) {
    return { kind: 'slot', slotIndex: slot.slotIndex };
  }
  if (contains(layout.drawPile.rect, point)) {
    return { kind: 'drawPile' };
  }
  const column = layout.columns.find((candidate) => contains(candidate.rect, point));
  return column ? { kind: 'column', columnIndex: column.columnIndex } : null;
}

/** The drop targets of the board in board points, for the shared `findDropTarget`. */
export function dropZonesOf(layout: BoardLayout): readonly DropZone[] {
  return [
    ...layout.columns.map(({ columnIndex, rect, legal }) => ({
      destination: { kind: 'tableau' as const, columnIndex },
      rect,
      legal,
    })),
    ...layout.slots.map(({ slotIndex, rect, legal }) => ({
      destination: { kind: 'foundation' as const, slotIndex },
      rect,
      legal,
    })),
  ];
}
