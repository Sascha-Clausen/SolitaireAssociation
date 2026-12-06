import {
  calculateCardSize,
  calculateCardWidth,
  cardLayout,
} from '@/presentation/layout/card-layout';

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
