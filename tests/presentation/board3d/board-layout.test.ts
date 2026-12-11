import { layoutBoard, type CardPlacement } from '@/presentation/board3d/board-layout';
import {
  calculateCardSize,
  calculateFoundationSpacing,
  stackCardStep,
  wasteStripWidth,
} from '@/presentation/layout/card-layout';
import { activeSlot, boardViewModel, emptySlot } from './board-fixtures';

const WIDTH = 390;
const size = calculateCardSize(WIDTH, 4);
const strip = stackCardStep(size.width);

const placement = (layout: ReturnType<typeof layoutBoard>, id: string): CardPlacement => {
  const found = layout.cards.find((candidate) => candidate.card.id === id);
  if (!found) throw new Error(`no placement for ${id}`);
  return found;
};

describe('layoutBoard', () => {
  const layout = layoutBoard(boardViewModel(), WIDTH);

  it('uses the classic card size for the level', () => {
    expect(layout.cardSize).toEqual(size);
  });

  it('puts the draw pile in the top right corner', () => {
    expect(layout.drawPile.rect).toEqual({
      x: WIDTH - 12 - size.width,
      y: 8,
      width: size.width,
      height: size.height,
    });
    expect(layout.drawPile.remainingCount).toBe(7);
  });

  it('fans the waste to the left of the draw pile, top card leftmost, covered cards showing a right strip', () => {
    const fanRight = WIDTH - 12 - size.width - 12;
    const stripWidth = wasteStripWidth(size.width);
    const oldest = placement(layout, 'w1');
    const top = placement(layout, 'w3');

    expect(oldest.rect.x).toBe(fanRight - size.width);
    expect(top.rect.x).toBe(fanRight - size.width - 2 * stripWidth);
    expect(oldest.face).toBe('sideStrip');
    expect(oldest.hit).toEqual({
      ...oldest.rect,
      x: oldest.rect.x + size.width - stripWidth,
      width: stripWidth,
    });
    expect(top.face).toBe('centre');
    expect(top.hit).toEqual(top.rect);
    expect(top.layer).toBeGreaterThan(oldest.layer);
  });

  it('spreads the foundation slots across the screen below the pile row', () => {
    const { gap, edge } = calculateFoundationSpacing(WIDTH, 2, size.width);
    const top = 8 + size.height + 8 + 8;

    expect(layout.slots.map((slot) => slot.rect)).toEqual([
      { x: edge, y: top, width: size.width, height: size.height },
      { x: edge + size.width + gap, y: top, width: size.width, height: size.height },
    ]);
  });

  it('places an active slot category card with its name and progress', () => {
    const tools = placement(layout, 'tools');

    expect(tools.rect).toEqual(layout.slots[0].rect);
    expect(tools.card).toMatchObject({ kind: 'category', label: 'Tools', faceUp: true });
    expect(tools.card.wordCount).toEqual({ current: 1, total: 4 });
    expect(tools.face).toBe('centre');
  });

  it('counts the words each foundation slot holds', () => {
    const counted = layoutBoard(
      boardViewModel({
        foundationSlots: [{ ...activeSlot(0, 'tools', 'Tools'), assignedCount: 2 }, emptySlot(1)],
      }),
      WIDTH,
    );

    expect(counted.slots.map((slot) => slot.assignedCount)).toEqual([2, 0]);
  });

  it('stacks tableau cards one strip apart below the foundation', () => {
    const top = layout.slots[0].rect.y + size.height + 12;
    const down = placement(layout, 'down');
    const apple = placement(layout, 'apple');
    const pear = placement(layout, 'pear');

    expect(down.rect).toEqual({ x: 12, y: top, width: size.width, height: size.height });
    expect(apple.rect.y).toBe(top + strip);
    expect(pear.rect.y).toBe(top + 2 * strip);
    expect(placement(layout, 'hammer').rect.x).toBe(12 + size.width + 6);
  });

  it('shows covered tableau cards by their top strip and the last card whole', () => {
    const down = placement(layout, 'down');
    const apple = placement(layout, 'apple');
    const pear = placement(layout, 'pear');

    expect(down.face).toBe('none');
    expect(apple.face).toBe('topStrip');
    expect(apple.hit).toEqual({ ...apple.rect, height: strip });
    expect(pear.face).toBe('centre');
    expect(pear.hit).toEqual(pear.rect);
    expect(pear.layer).toBeGreaterThan(apple.layer);
  });

  it('gives every column a rect from its top to the bottom of the board, empty ones included', () => {
    const tableauTop = placement(layout, 'down').rect.y;
    const deepest = tableauTop + 2 * strip + size.height;

    expect(layout.height).toBe(deepest + 12);
    expect(layout.columns).toHaveLength(4);
    expect(layout.columns[3].rect).toEqual({
      x: 12 + 3 * (size.width + 6),
      y: tableauTop,
      width: size.width,
      height: layout.height - tableauTop,
    });
  });
});
