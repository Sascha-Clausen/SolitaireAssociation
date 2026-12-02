import { calculateCardSize, calculateCardWidth } from '@/presentation/layout/card-layout';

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
