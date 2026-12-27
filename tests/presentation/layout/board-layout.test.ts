import { calculateBoardLayout, tabletLayout } from '@/presentation/layout/board-layout';
import {
  calculateCardSize,
  calculateFoundationSpacing,
  cardLayout,
  tableauStripHeight,
  wasteStripWidth,
} from '@/presentation/layout/card-layout';
import { PILE_GAP } from '@/presentation/layout/draw-turn';
import { WASTE_VISIBLE_CARDS } from '@/presentation/selectors/game-view-model';

const boardOf = (
  windowWidth: number,
  windowHeight: number,
  columnCount: number,
  slotCount = 3,
  reservedHeight = 72,
) => calculateBoardLayout({ windowWidth, windowHeight, reservedHeight, columnCount, slotCount });

describe('the board on a phone', () => {
  it.each([
    [360, 640],
    [390, 844],
    [430, 932],
    [480, 1040],
    [599, 960],
  ])('keeps the phone layout at %i × %i', (width, height) => {
    for (let columns = 3; columns <= 8; columns += 1) {
      for (let slots = 1; slots <= 6; slots += 1) {
        const cardSize = calculateCardSize(width, columns, slots);
        expect(boardOf(width, height, columns, slots)).toEqual({
          cardSize,
          columnGap: 6,
          sidePadding: 12,
          foundation: calculateFoundationSpacing(width, slots, cardSize.width),
          stripHeight: tableauStripHeight(cardSize.width),
        });
      }
    }
  });

  it('stays a phone when it lies on its side', () => {
    expect(boardOf(932, 430, 5).columnGap).toBe(6);
  });
});

describe('the board on a tablet', () => {
  it('fills 85 to 90% of a portrait tablet with four columns', () => {
    const { cardSize, sidePadding } = boardOf(800, 1280, 4);

    expect(cardSize.width).toBeGreaterThan(150);
    expect((800 - 2 * sidePadding) / 800).toBeGreaterThanOrEqual(0.85);
    expect((800 - 2 * sidePadding) / 800).toBeLessThanOrEqual(0.9);
  });

  it.each([
    [600, 1024],
    [768, 1024],
    [800, 1280],
    [820, 1180],
  ])('never has smaller cards than a phone board at %i × %i', (width, height) => {
    for (let places = 5; places <= 8; places += 1) {
      const { cardSize, columnGap, sidePadding } = boardOf(width, height, places);

      expect(cardSize.width).toBeGreaterThanOrEqual(calculateCardSize(width, places, 3).width);
      expect(columnGap).toBeGreaterThanOrEqual(cardLayout.columnGap);
      expect(sidePadding).toBeGreaterThanOrEqual(cardLayout.boardPadding);
    }
  });

  it('lets the height limit the cards when the tablet lies on its side', () => {
    expect(boardOf(1280, 800, 4).cardSize.width).toBeLessThan(boardOf(800, 1280, 4).cardSize.width);
  });

  it('gives the cards less height when the screen keeps some for itself', () => {
    expect(boardOf(800, 1280, 4, 3, 584).cardSize.width).toBeLessThan(
      boardOf(800, 1280, 4).cardSize.width,
    );
  });

  it.each([
    ['the Throw lab on a tablet on its side', 1280, 800, 392],
    ['the Throw lab on a small tablet on its side', 960, 600, 312],
    ['the Throw lab on a small tablet', 600, 960, 456],
    ['a tablet window split in two', 800, 620, 72],
  ])('keeps the cards readable in %s, and lets the board scroll', (_case, width, height, bars) => {
    const { cardSize, stripHeight } = boardOf(width, height, 4, 3, bars);

    expect(cardSize.width).toBe(tabletLayout.minHeightLimitedWidth);
    expect(stripHeight).toBe(tableauStripHeight(cardSize.width));
  });

  it('widens the strips when there is height to spare, up to a limit', () => {
    const { cardSize, stripHeight } = boardOf(800, 1280, 6);
    const regular = tableauStripHeight(cardSize.width);

    expect(stripHeight).toBeGreaterThan(regular);
    expect(stripHeight).toBeLessThanOrEqual(Math.round(regular * tabletLayout.maxStripStretch));
  });

  it('puts every slot of a row as wide as the tableau above a column', () => {
    const { cardSize, columnGap, sidePadding, foundation } = boardOf(800, 1280, 5, 3);

    // Three slots over five columns stand above the first, the third and the fifth.
    expect(foundation.edge).toBe(sidePadding);
    expect(cardSize.width + foundation.gap).toBeCloseTo(2 * (cardSize.width + columnGap));
  });

  it('centres a single slot', () => {
    const { cardSize, foundation } = boardOf(800, 1280, 4, 1);
    expect(foundation.edge * 2 + cardSize.width).toBe(800);
  });

  it.each([
    [600, 960],
    [768, 1024],
    [800, 1280],
    [1024, 1366],
    [960, 600],
    [1280, 800],
    [1366, 1024],
  ])('fits every column and slot count at %i × %i', (width, height) => {
    for (let columns = 3; columns <= 8; columns += 1) {
      for (let slots = 1; slots <= 6; slots += 1) {
        const board = boardOf(width, height, columns, slots);
        const { cardSize, columnGap, sidePadding, foundation, stripHeight } = board;
        const inner = width - 2 * sidePadding;
        const tableau = columns * cardSize.width + (columns - 1) * columnGap;
        const row = slots * cardSize.width + (slots - 1) * foundation.gap + 2 * foundation.edge;
        const piles =
          2 * cardSize.width +
          PILE_GAP +
          (WASTE_VISIBLE_CARDS - 1) * wasteStripWidth(cardSize.width);
        const column = cardSize.height + (tabletLayout.fittedCards - 1) * stripHeight;

        // Wider only to keep the cards as large as on a phone board.
        const phoneWidth = calculateCardSize(width, columns, slots).width;
        expect(inner).toBeLessThanOrEqual(
          cardSize.width > phoneWidth
            ? width * tabletLayout.boardShare
            : width - 2 * cardLayout.boardPadding,
        );
        expect(tableau).toBeLessThanOrEqual(inner);
        expect(piles).toBeLessThanOrEqual(inner);
        expect(row).toBeCloseTo(width);
        expect(foundation.gap).toBeGreaterThanOrEqual(columnGap);
        expect(cardSize.width).toBeLessThanOrEqual(tabletLayout.maxCardWidth);
        expect(cardSize.height / cardSize.width).toBeCloseTo(1.4, 1);
        expect(stripHeight).toBeGreaterThanOrEqual(tableauStripHeight(cardSize.width));
        // Piles, foundation and a column fit below the bars.
        expect(2 * cardSize.height + column).toBeLessThan(height - 72);
      }
    }
  });
});
