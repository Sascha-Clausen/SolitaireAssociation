import {
  calculateCardSize,
  calculateCardWidth,
  calculateFoundationSpacing,
  cardLayout,
  wasteFanOffset,
  wasteFanWidth,
} from '@/presentation/layout/card-layout';
import { WASTE_VISIBLE_CARDS } from '@/presentation/selectors/game-view-model';
import { spacing } from '@/presentation/theme';

describe('card layout', () => {
  it('fits five, six, and seven columns inside an iPhone width', () => {
    const five = calculateCardSize(390, 5);
    const six = calculateCardSize(390, 6);
    const seven = calculateCardSize(390, 7);

    expect(five.width).toBeGreaterThan(six.width);
    expect(six.width).toBeGreaterThan(seven.width);
    expect(five.height).toBeGreaterThanOrEqual(five.width);
    expect(seven.width).toBeGreaterThanOrEqual(44);
  });

  it('never returns a card wider than the maximum', () => {
    expect(calculateCardWidth(2048, 1)).toBeLessThanOrEqual(104);
  });

  it('clamps to the minimum width for very narrow screens', () => {
    expect(calculateCardWidth(120, 7)).toBe(44);
  });

  it('treats a non-positive column count as one column', () => {
    expect(calculateCardWidth(390, 0)).toBe(calculateCardWidth(390, 1));
  });
});

describe('card layout screen matrix', () => {
  // At 320 px a 7-column board scrolls sideways instead of shrinking cards below 44 pt.
  it.each([320, 375, 390, 430, 440, 768])('keeps cards usable at %i px', (width) => {
    for (const columns of [5, 6, 7]) {
      const cardWidth = calculateCardWidth(width, columns);
      const total =
        cardWidth * columns + cardLayout.columnGap * (columns - 1) + cardLayout.boardPadding * 2;

      expect(cardWidth).toBeGreaterThanOrEqual(cardLayout.minCardWidth);
      expect(cardWidth).toBeLessThanOrEqual(cardLayout.maxCardWidth);

      if (width >= 375) {
        expect(total).toBeLessThanOrEqual(width);
      }
    }
  });
});

describe('waste fan', () => {
  it('pulls each newer card 62% over the one before it', () => {
    expect(wasteFanOffset(50)).toBe(31);
    expect(wasteFanWidth(50, 3)).toBe(88);
    expect(wasteFanWidth(50, 1)).toBe(50);
    expect(wasteFanWidth(50, 0)).toBe(0);
  });

  // The waste row has no scroll view, so the capped fan plus the draw pile must fit the row.
  it.each([375, 390, 430, 440, 768])(
    'fits the capped fan beside the draw pile at %i px',
    (width) => {
      for (const columns of [5, 6, 7]) {
        const cardWidth = calculateCardWidth(width, columns);
        const row =
          wasteFanWidth(cardWidth, WASTE_VISIBLE_CARDS) +
          spacing.md +
          cardWidth +
          cardLayout.boardPadding * 2;

        expect(row).toBeLessThanOrEqual(width);
      }
    },
  );
});

describe('foundation spacing', () => {
  it('spreads three slots across a 390 px screen with equal gaps and half-gap edges', () => {
    expect(calculateFoundationSpacing(390, 3, 60)).toEqual({ gap: 70, edge: 35 });
  });

  it('spreads three narrower slots across a 375 px screen', () => {
    expect(calculateFoundationSpacing(375, 3, 45)).toEqual({ gap: 80, edge: 40 });
  });

  it('rounds gaps down to whole points when the slots do not divide the width evenly', () => {
    expect(calculateFoundationSpacing(440, 3, 78)).toEqual({ gap: 68, edge: 34 });
  });

  it('never narrows the gap below the column gap when the slots overflow', () => {
    expect(calculateFoundationSpacing(300, 6, 60)).toEqual({ gap: 6, edge: 3 });
  });

  it('fills the screen width to within one point per slot for every iPhone width and column count', () => {
    for (let width = 375; width <= 440; width += 1) {
      for (const columns of [5, 6, 7]) {
        const cardWidth = calculateCardWidth(width, columns);
        const { gap, edge } = calculateFoundationSpacing(width, 3, cardWidth);
        const total = 3 * cardWidth + 2 * gap + 2 * edge;

        expect(Number.isInteger(gap)).toBe(true);
        expect(edge).toBe(gap / 2);
        expect(total).toBeLessThanOrEqual(width);
        expect(width - total).toBeLessThan(3);
      }
    }
  });
});
