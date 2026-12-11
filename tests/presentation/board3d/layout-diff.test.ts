import type { CardId } from '@/domain/value-objects/card-id';
import { layoutBoard } from '@/presentation/board3d/board-layout';
import { diffLayouts } from '@/presentation/board3d/layout-diff';
import { boardViewModel, card, column, waste } from './board-fixtures';

const before = boardViewModel();
const previous = layoutBoard(before, 390);

describe('diffLayouts', () => {
  it('reports nothing for the first layout or an unchanged board', () => {
    expect(diffLayouts(null, previous)).toEqual({
      moved: [],
      entered: [],
      flipped: [],
      removed: [],
    });
    expect(diffLayouts(previous, layoutBoard(before, 390))).toEqual({
      moved: [],
      entered: [],
      flipped: [],
      removed: [],
    });
  });

  it('reports a card that changed place with its old and new rects, in stack order', () => {
    const next = layoutBoard(
      boardViewModel({
        tableauColumns: [
          column(0, [card('down', { faceUp: false, label: '' })]),
          column(1, [card('hammer'), card('apple'), card('pear')]),
          before.tableauColumns[2],
          before.tableauColumns[3],
        ],
      }),
      390,
    );
    const diff = diffLayouts(previous, next);

    expect(diff.moved.map((move) => move.cardId)).toEqual(['apple', 'pear']);
    expect(diff.moved.map((move) => move.order)).toEqual([0, 1]);
    const apple = diff.moved[0];
    expect(apple.from).toEqual(previous.cards.find((p) => p.card.id === 'apple')?.rect);
    expect(apple.to).toEqual(next.cards.find((p) => p.card.id === 'apple')?.rect);
  });

  it('reports a card turned face up as flipped', () => {
    const next = layoutBoard(
      boardViewModel({
        tableauColumns: [column(0, [card('down')]), ...before.tableauColumns.slice(1)],
      }),
      390,
    );
    expect(diffLayouts(previous, next).flipped).toEqual(['down' as CardId]);
  });

  it('reports new cards as entered and gone cards as removed', () => {
    const next = layoutBoard(
      boardViewModel({
        wastePile: { cards: waste(['w2', 'w3', 'w4']), isEmpty: false, topCardId: 'w4' as CardId },
        foundationSlots: [before.foundationSlots[1], before.foundationSlots[1]],
      }),
      390,
    );
    const diff = diffLayouts(previous, next);

    expect(diff.entered.map((placement) => placement.card.id)).toEqual(['w4']);
    expect(diff.removed.map((placement) => placement.card.id).sort()).toEqual(['tools', 'w1']);
  });
});
