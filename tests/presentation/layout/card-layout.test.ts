import {
  calculateCardSize,
  calculateCardWidth,
  calculateFoundationSpacing,
  cardLayout,
  categoryKickerFontSize,
  stackCardOffset,
  stackCardStep,
  tableauStripHeight,
  wasteFanOffset,
  wasteStripFontSize,
  wasteStripWidth,
  wordCardFontSize,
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
  });

  it('sizes the cards for the foundation slots when there are more of them than columns', () => {
    expect(calculateCardSize(390, 3, 6)).toEqual(calculateCardSize(390, 6));
    expect(calculateCardSize(390, 6, 3)).toEqual(calculateCardSize(390, 6));
  });

  it('never returns a card wider than the maximum', () => {
    expect(calculateCardWidth(2048, 1)).toBeLessThanOrEqual(104);
  });

  it('keeps shrinking on a narrow screen instead of overflowing it', () => {
    expect(calculateCardWidth(360, 8)).toBe(36);
  });

  it('treats a non-positive column count as one column', () => {
    expect(calculateCardWidth(390, 0)).toBe(calculateCardWidth(390, 1));
  });
});

describe('card layout screen matrix', () => {
  it.each([320, 360, 375, 390, 430, 440, 768])(
    'fits every column and foundation slot count inside %i px',
    (width) => {
      for (let columns = 3; columns <= 8; columns += 1) {
        for (let slots = 1; slots <= 6; slots += 1) {
          const { width: cardWidth } = calculateCardSize(width, columns, slots);
          const tableau =
            cardWidth * columns +
            cardLayout.columnGap * (columns - 1) +
            cardLayout.boardPadding * 2;
          const { gap, edge } = calculateFoundationSpacing(width, slots, cardWidth);
          const foundation = cardWidth * slots + gap * (slots - 1) + edge * 2;

          expect(cardWidth).toBeLessThanOrEqual(cardLayout.maxCardWidth);
          expect(tableau).toBeLessThanOrEqual(width);
          expect(foundation).toBeLessThanOrEqual(width);
        }
      }
    },
  );
});

describe('waste fan', () => {
  it('pulls each newer card over the one before it, leaving its strip showing', () => {
    expect(wasteFanOffset(50)).toBe(28);
    expect(wasteFanOffset(78)).toBe(48);
  });

  // The waste row has no scroll view, so the capped fan plus the draw pile must fit the row.
  it.each([375, 390, 430, 440, 768])(
    'fits the capped fan beside the draw pile at %i px',
    (width) => {
      for (const columns of [5, 6, 7]) {
        const cardWidth = calculateCardWidth(width, columns);
        const row =
          cardWidth +
          (WASTE_VISIBLE_CARDS - 1) * wasteStripWidth(cardWidth) +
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

describe('waste strip', () => {
  it.each([
    [45, 22],
    [47, 22],
    [48, 22],
    [52, 22],
    [53, 22],
    [54, 22],
    [56, 22],
    [58, 22],
    [62, 24],
    [64, 24],
    [65, 25],
    [68, 26],
    [70, 27],
    [76, 29],
    [78, 30],
  ])('shows a %i-point card as a %i-point strip: 38%% of the width, at least 22', (card, strip) => {
    expect(wasteStripWidth(card)).toBe(strip);
  });

  it.each([
    [22, 11],
    [24, 12],
    [25, 13],
    [26, 13],
    [30, 14],
    [40, 14],
  ])('writes the rotated word in a %i-point strip at %i points', (strip, font) => {
    expect(wasteStripFontSize(strip)).toBe(font);
  });

  it.each([375, 390, 393, 402, 430, 440])(
    'fits a three-card fan and the draw pile into a %i-point phone',
    (width) => {
      for (const columns of [5, 6, 7]) {
        const cardWidth = calculateCardWidth(width, columns);
        const strip = wasteStripWidth(cardWidth);
        expect(strip).toBeGreaterThanOrEqual(22);
        const pileRow = cardWidth + 2 * strip + 12 + cardWidth;
        expect(pileRow).toBeLessThanOrEqual(width - 2 * cardLayout.boardPadding);
      }
    },
  );
});

describe('tableau strip', () => {
  it('sizes the word card font from the card width, at least 9 points', () => {
    expect(wordCardFontSize(60)).toBe(13);
    expect(wordCardFontSize(87)).toBe(19);
    expect(wordCardFontSize(30)).toBe(9);
  });

  it('fits one line of the word font plus a 3-point border in the tableau strip', () => {
    expect(tableauStripHeight(60)).toBe(16 + 6);
    expect(tableauStripHeight(87)).toBe(24 + 6);
    expect(tableauStripHeight(44)).toBe(Math.round(1.25 * wordCardFontSize(44)) + 6);
  });

  it('pulls every tableau card up by all but the strip, whatever the covered card shows', () => {
    expect(stackCardOffset(60, 84)).toBe(84 - 22);
    expect(stackCardOffset(87, 122)).toBe(122 - 30);
  });

  it('steps a tableau card by the strip height, the distance between neighbouring tops', () => {
    for (const width of [44, 60, 87]) {
      expect(stackCardStep(width)).toBe(tableauStripHeight(width));
    }
  });

  it('makes the step and the overlap add up to the card height', () => {
    for (const [width, height] of [
      [44, 62],
      [60, 84],
      [87, 122],
    ]) {
      expect(stackCardOffset(width, height) + stackCardStep(width)).toBe(height);
    }
  });
});

describe('category kicker', () => {
  it('has a font from 65 points of card width, and none on narrower cards', () => {
    expect([56, 64, 65, 87].map(categoryKickerFontSize)).toEqual([null, null, 8, 10]);
  });
});
