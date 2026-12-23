import {
  CARD_LABEL_FLOOR_SCALE,
  CATEGORY_LABEL_MAX_LINES,
  fitCardLabel,
  SYSTEM_BOLD_WIDTHS,
  textWidth,
  WORD_LABEL_MAX_LINES,
} from '@/presentation/layout/card-label';

// A 51-point card leaves 37 points for a centred label: 51 less 4 points of padding and the
// 3-point selected border on each side.
const CARD_WIDTH = 51;
const LABEL_WIDTH = 37;
const FONT = 11;
const MIN_FONT_SIZE = FONT * 0.7;

describe('textWidth', () => {
  it('sums the letter widths in em and scales them by the font size', () => {
    expect(textWidth('Hammer', 10)).toBeCloseTo(42.4);
    expect(textWidth('Lion', 10)).toBeCloseTo(20.8);
  });
});

describe('fitCardLabel', () => {
  it('keeps a label that fits at the full font size', () => {
    expect(fitCardLabel('Lion', CARD_WIDTH, FONT)).toEqual({ text: 'Lion', fontSize: FONT });
  });

  it('shrinks a word that is too wide to the largest size that fits the label width', () => {
    // 'Schmuck' has no split point, so it stays on one line.
    const fit = fitCardLabel('Schmuck', CARD_WIDTH, FONT);

    expect(fit.text).toBe('Schmuck');
    expect(fit.fontSize).toBeLessThan(FONT);
    expect(fit.fontSize).toBeGreaterThanOrEqual(MIN_FONT_SIZE);
    expect(textWidth(fit.text, fit.fontSize)).toBeCloseTo(LABEL_WIDTH);
  });

  it('keeps a multi-word label on one line when it fits the label width', () => {
    expect(fitCardLabel('Ice Cream', 104, 16)).toEqual({ text: 'Ice Cream', fontSize: 16 });
  });

  it('breaks a multi-word label between its words when it does not fit on one line', () => {
    // 'Ice Cream' is about 62 points at 11, more than the 37-point label; each word fits alone.
    expect(fitCardLabel('Ice Cream', CARD_WIDTH, FONT)).toEqual({
      text: 'Ice\nCream',
      fontSize: FONT,
    });
  });

  it('breaks a hyphenated word after its hyphen when it does not fit on one line', () => {
    // 'Flip-Flops' is about 51 points at 11, but 'Flip-' and 'Flops' each fit.
    expect(fitCardLabel('Flip-Flops', CARD_WIDTH, FONT)).toEqual({
      text: 'Flip-\nFlops',
      fontSize: FONT,
    });
  });

  it('keeps a hyphenated word on one line when it fits the label width', () => {
    expect(fitCardLabel('Flip-Flops', 104, 16)).toEqual({ text: 'Flip-Flops', fontSize: 16 });
  });

  it('puts several words on a line while they fit', () => {
    // A 60-point card leaves 46 points: 'Big Cat' (about 38 at 11) fits, 'Big Cat Fish' (62) not.
    expect(fitCardLabel('Big Cat Fish', 60, FONT)).toEqual({
      text: 'Big Cat\nFish',
      fontSize: FONT,
    });
  });

  it('never shrinks below 70% of the font size, even when the word still does not fit', () => {
    const fit = fitCardLabel('Abcdefghijklmnopqrstuvwxyz', CARD_WIDTH, FONT);

    expect(fit.text).toBe('Abcdefghijklmnopqrstuvwxyz');
    expect(fit.fontSize).toBeCloseTo(MIN_FONT_SIZE);
  });

  it('measures the label in the font the given letter widths describe', () => {
    // 'Lion' fits at full size in the system font; in a font twice as wide it is 41.6 points.
    const doubled = Object.fromEntries(
      Object.entries(SYSTEM_BOLD_WIDTHS).map(([letter, width]) => [letter, width * 2]),
    );
    const fit = fitCardLabel('Lion', CARD_WIDTH, FONT, doubled);

    expect(fit.fontSize).toBeLessThan(FONT);
    expect(textWidth(fit.text, fit.fontSize, doubled)).toBeCloseTo(LABEL_WIDTH);
  });
});

describe('fitCardLabel splitting', () => {
  it('splits a listed word too wide at 80% with a hyphen on the first line', () => {
    // 'Screwdriver' is about 51 points at 80% of 11, more than the 37-point label. Its halves are
    // 'Screw-' (35.2 points at 11) and 'driver', so both fit at full size.
    expect(fitCardLabel('Screwdriver', CARD_WIDTH, FONT)).toEqual({
      text: 'Screw-\ndriver',
      fontSize: FONT,
    });
  });

  it('splits a listed word that would fit at 70% but not at 80%', () => {
    // An 80-point card leaves 66 points: 'Screwdriver' (5.80 em) needs 71% of 16.
    expect(fitCardLabel('Screwdriver', 80, 16)).toEqual({
      text: 'Screw-\ndriver',
      fontSize: 16,
    });
  });

  it('shrinks a listed word that fits at 80% instead of splitting it', () => {
    // A 104-point card leaves 90 points, and 'Screwdriver' is 5.80 em wide.
    const fit = fitCardLabel('Screwdriver', 104, 16);

    expect(fit.text).toBe('Screwdriver');
    expect(fit.fontSize).toBeCloseTo(90 / 5.8);
  });

  it('splits below the share of the font size it is given', () => {
    // 'Screwdriver' needs 71% of 16 on an 80-point card.
    const fitAt = (splitScale: number) =>
      fitCardLabel('Screwdriver', 80, 16, SYSTEM_BOLD_WIDTHS, 3, splitScale).text;

    expect(fitAt(0.7)).toBe('Screwdriver');
    expect(fitAt(0.75)).toBe('Screw-\ndriver');
  });

  it('keeps a listed word whole when its halves would not be larger', () => {
    // A hyphen as wide as the rest of the word makes 'Screw-' wider than 'Screwdriver'.
    const wideHyphen = { ...SYSTEM_BOLD_WIDTHS, '-': 4 };

    expect(fitCardLabel('Screwdriver', 80, 16, wideHyphen).text).toBe('Screwdriver');
  });

  it('shrinks a half that is still too wide after the split to the size that fits', () => {
    // A 51-point card leaves 37 points. 'Screw-' is 38.4 points at 12, so it shrinks to 37 / 3.2.
    const fit = fitCardLabel('Screwdriver', CARD_WIDTH, 12);

    expect(fit.text).toBe('Screw-\ndriver');
    expect(fit.fontSize).toBeCloseTo(11.5625);
  });

  it('shrinks a half below 70% when it is still too wide there, because it cannot split again', () => {
    // A 36-point card leaves 28 points, and 'Himmels-' is 4.66 em wide: 29.4 points at 70% of 9.
    const fit = fitCardLabel('Himmelskörper', 36, 9);

    expect(fit.text).toBe('Himmels-\nkörper');
    expect(fit.fontSize).toBeLessThan(9 * 0.7);
    expect(fit.fontSize).toBeGreaterThanOrEqual(9 * CARD_LABEL_FLOOR_SCALE);
    expect(textWidth('Himmels-', fit.fontSize)).toBeCloseTo(28);
  });

  it('splits only the too-wide word of a label', () => {
    expect(fitCardLabel('Big Screwdriver', CARD_WIDTH, FONT)).toEqual({
      text: 'Big\nScrew-\ndriver',
      fontSize: FONT,
    });
  });
});

describe('fitCardLabel line limit', () => {
  it('never puts another word on a line with half of a split word', () => {
    // On a 59-point card 'shop Tools' would fit one line at about 72%.
    expect(fitCardLabel('Workshop Tools', 59, 12, SYSTEM_BOLD_WIDTHS, 2).text).toBe(
      'Workshop\nTools',
    );
  });

  it('exports the line limits of the word and category card texts', () => {
    expect(WORD_LABEL_MAX_LINES).toBe(3);
    expect(CATEGORY_LABEL_MAX_LINES).toBe(2);
  });

  it('shrinks a label that needs more lines than allowed until it fits the limit', () => {
    // 'Workshop Tools' on a 51-point card: Work- / shop / Tools is three lines at any size, so the
    // word stays whole and the label shrinks a little below 70% instead.
    const fit = fitCardLabel('Workshop Tools', CARD_WIDTH, FONT, SYSTEM_BOLD_WIDTHS, 2);
    const lines = fit.text.split('\n');

    expect(lines.length).toBeLessThanOrEqual(2);
    expect(fit.fontSize).toBeLessThan(FONT);
    expect(fit.text).toBe('Workshop\nTools');
    expect(fit.fontSize).toBeGreaterThanOrEqual(FONT * CARD_LABEL_FLOOR_SCALE);
    for (const line of lines) {
      expect(textWidth(line, fit.fontSize)).toBeLessThanOrEqual(LABEL_WIDTH + 1e-9);
    }
  });

  it('keeps every word whole when no size down to 60% fits the limit', () => {
    // Four words, each about as wide as the label: two lines would need far below 60%.
    const fit = fitCardLabel('Alpha Beta Gamma Delta', CARD_WIDTH, FONT, SYSTEM_BOLD_WIDTHS, 2);

    expect(fit.text).toBe('Alpha\nBeta\nGamma\nDelta');
    expect(fit.fontSize).toBeGreaterThanOrEqual(FONT * 0.7);
  });

  it('does not change a label that already fits the limit', () => {
    expect(fitCardLabel('Wild Animals', CARD_WIDTH, FONT, SYSTEM_BOLD_WIDTHS, 2).text).toBe(
      'Wild\nAnimals',
    );
  });
});
