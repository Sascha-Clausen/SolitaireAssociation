import { layoutBoard } from '@/presentation/board3d/board-layout';
import { dropZonesOf, hitTest } from '@/presentation/board3d/hit-test';
import { findDropTarget, type Rect } from '@/presentation/drag/drop-zones';
import { boardViewModel } from './board-fixtures';

const layout = layoutBoard(boardViewModel(), 390);
const centre = (rect: Rect) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
const rectOf = (id: string) => {
  const found = layout.cards.find((placement) => placement.card.id === id);
  if (!found) throw new Error(id);
  return found.rect;
};

describe('hitTest', () => {
  it('finds the top tableau card under its whole face', () => {
    expect(hitTest(centre(rectOf('pear')), layout)).toEqual({ kind: 'card', cardId: 'pear' });
  });

  it('finds a covered tableau card only in its top strip', () => {
    const apple = rectOf('apple');
    expect(hitTest({ x: apple.x + 5, y: apple.y + 3 }, layout)).toEqual({
      kind: 'card',
      cardId: 'apple',
    });
    expect(hitTest({ x: apple.x + 5, y: apple.y + apple.height - 3 }, layout)).toEqual({
      kind: 'card',
      cardId: 'pear',
    });
  });

  it('finds a covered waste card only in its right strip, and the top card over the rest', () => {
    const w1 = rectOf('w1');
    expect(hitTest({ x: w1.x + w1.width - 3, y: w1.y + 10 }, layout)).toEqual({
      kind: 'card',
      cardId: 'w1',
    });
    expect(hitTest(centre(rectOf('w3')), layout)).toEqual({ kind: 'card', cardId: 'w3' });
  });

  it('presses the slot for its category card or its empty outline', () => {
    expect(hitTest(centre(layout.slots[0].rect), layout)).toEqual({ kind: 'slot', slotIndex: 0 });
    expect(hitTest(centre(layout.slots[1].rect), layout)).toEqual({ kind: 'slot', slotIndex: 1 });
  });

  it('presses the draw pile', () => {
    expect(hitTest(centre(layout.drawPile.rect), layout)).toEqual({ kind: 'drawPile' });
  });

  it('presses a column below its cards, or an empty column', () => {
    const empty = layout.columns[3].rect;
    expect(hitTest(centre(empty), layout)).toEqual({ kind: 'column', columnIndex: 3 });
    const hammer = rectOf('hammer');
    expect(hitTest({ x: hammer.x + 5, y: hammer.y + hammer.height + 20 }, layout)).toEqual({
      kind: 'column',
      columnIndex: 1,
    });
  });

  it('finds nothing between piles', () => {
    expect(hitTest({ x: 2, y: 2 }, layout)).toBeNull();
  });
});

describe('dropZonesOf', () => {
  it('lets findDropTarget pick the column or slot under a table point', () => {
    const zones = dropZonesOf(layout);
    expect(findDropTarget(centre(layout.columns[2].rect), zones)).toEqual({
      kind: 'tableau',
      columnIndex: 2,
    });
    expect(findDropTarget(centre(layout.slots[1].rect), zones)).toEqual({
      kind: 'foundation',
      slotIndex: 1,
    });
    expect(findDropTarget(centre(layout.drawPile.rect), zones)).toBeNull();
  });
});

describe('dropZonesOf legality', () => {
  it('carries the legal flag of each column and slot for the throw aim', () => {
    const zones = dropZonesOf({
      ...layout,
      columns: layout.columns.map((column, index) => ({ ...column, legal: index === 1 })),
    });
    const legal = zones.filter((zone) => zone.destination.kind === 'tableau').map((z) => z.legal);
    expect(legal).toEqual(layout.columns.map((_, index) => index === 1));
  });
});
