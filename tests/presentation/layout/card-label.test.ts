import { fitCardLabel, SYSTEM_BOLD_WIDTHS, textWidth } from '@/presentation/layout/card-label';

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
    const fit = fitCardLabel('Hammer', CARD_WIDTH, FONT);

    expect(fit.text).toBe('Hammer');
    expect(fit.fontSize).toBeLessThan(FONT);
    expect(fit.fontSize).toBeGreaterThanOrEqual(MIN_FONT_SIZE);
    expect(textWidth(fit.text, fit.fontSize)).toBeCloseTo(LABEL_WIDTH);
  });

  it('measures each word on its own, so a label keeps full size when every word fits', () => {
    // The whole label is far wider than 37 points at 11, but 'Cream' alone fits.
    expect(fitCardLabel('Ice Cream', CARD_WIDTH, FONT)).toEqual({
      text: 'Ice Cream',
      fontSize: FONT,
    });
  });

  it('breaks a hyphenated word after its hyphen, so each half is measured on its own', () => {
    // 'Flip-Flops' is about 51 points at 11, but 'Flip-' and 'Flops' each fit.
    expect(fitCardLabel('Flip-Flops', CARD_WIDTH, FONT)).toEqual({
      text: 'Flip-Flops',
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
  it('splits a listed word still too wide at 70% with a hyphen on the first line', () => {
    // 'Screwdriver' is about 44.7 points at 70% of 11, more than the 37-point label. Its halves are
    // 'Screw-' (35.2 points at 11) and 'driver', so both fit at full size.
    expect(fitCardLabel('Screwdriver', CARD_WIDTH, FONT)).toEqual({
      text: 'Screw-\ndriver',
      fontSize: FONT,
    });
  });

  it('shrinks a listed word that fits at 70% instead of splitting it', () => {
    // A 104-point card leaves 90 points, and 'Screwdriver' is 5.80 em wide.
    const fit = fitCardLabel('Screwdriver', 104, 16);

    expect(fit.text).toBe('Screwdriver');
    expect(fit.fontSize).toBeCloseTo(90 / 5.8);
  });

  it('shrinks a half that is still too wide after the split to the size that fits', () => {
    // A 44-point card leaves 30 points. 'Screw-' is 32 points at 10, so it shrinks to 30 / 3.2.
    const fit = fitCardLabel('Screwdriver', 44, 10);

    expect(fit.text).toBe('Screw-\ndriver');
    expect(fit.fontSize).toBeCloseTo(9.375);
  });

  it('splits only the too-wide word of a label', () => {
    expect(fitCardLabel('Big Screwdriver', CARD_WIDTH, FONT)).toEqual({
      text: 'Big Screw-\ndriver',
      fontSize: FONT,
    });
  });
});
