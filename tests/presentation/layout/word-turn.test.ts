import {
  CATEGORY_LABEL_MAX_LINES,
  cardLabelWidth,
  DEFAULT_CARD_SPLIT_SCALE,
  fitCardLabel,
  stripLabelWidth,
  SYSTEM_BOLD_WIDTHS,
  textWidth,
  WORD_LABEL_MAX_LINES,
} from '@/presentation/layout/card-label';
import {
  categoryCardFontSize,
  tableauStripHeight,
  wasteStripFontSize,
  wasteStripWidth,
  wordCardFontSize,
} from '@/presentation/layout/card-layout';
import { tableauWordTurnGeometry, wordTurnGeometry } from '@/presentation/layout/word-turn';
import { DEFAULT_THEME } from '@/presentation/themes';

const widths = { word: SYSTEM_BOLD_WIDTHS, category: SYSTEM_BOLD_WIDTHS };
const splitScale = DEFAULT_CARD_SPLIT_SCALE;
const CARD_WIDTHS = [45, 52, 60, 75, 90, 104];

const stripFontOf = (cardWidth: number) => wasteStripFontSize(cardWidth);
const wordFontOf = (label: string, cardWidth: number) =>
  fitCardLabel(label, cardWidth, wordCardFontSize(cardWidth), widths.word, WORD_LABEL_MAX_LINES)
    .fontSize;

describe.each(CARD_WIDTHS)('wordTurnGeometry at card width %i', (cardWidth) => {
  const geometry = (label: string, kind: 'word' | 'category' = 'word') =>
    wordTurnGeometry({
      label,
      kind,
      cardWidth,
      stripFont: stripFontOf(cardWidth),
      widths,
      splitScale,
    });

  it('spans from the card centre to the centre of the visible strip', () => {
    expect(geometry('Cat').offsetX).toBeCloseTo((cardWidth - wasteStripWidth(cardWidth)) / 2);
  });

  it('gives both texts of a short word the same size at each end', () => {
    const { faceScale, stripScale } = geometry('Cat');

    expect(faceScale).toBeCloseTo(stripFontOf(cardWidth) / wordFontOf('Cat', cardWidth));
    expect(faceScale * stripScale).toBeCloseTo(1);
  });

  it('keeps the strip text of a long word inside the card at the face end', () => {
    const label = 'Screwdriver';
    const { stripScale } = geometry(label);

    expect(stripScale * textWidth(label, stripFontOf(cardWidth), widths.word)).toBeLessThanOrEqual(
      cardLabelWidth(cardWidth) + 1e-6,
    );
    expect(stripScale).toBeLessThanOrEqual(
      wordFontOf(label, cardWidth) / stripFontOf(cardWidth) + 1e-6,
    );
  });

  it('takes the face size of a category card from the category label fit', () => {
    const faceFont = fitCardLabel(
      'Tools',
      cardWidth,
      categoryCardFontSize(cardWidth),
      widths.category,
      CATEGORY_LABEL_MAX_LINES,
    ).fontSize;

    expect(geometry('Tools', 'category').faceScale).toBeCloseTo(stripFontOf(cardWidth) / faceFont);
  });
});

describe.each(CARD_WIDTHS)('tableauWordTurnGeometry at card width %i', (cardWidth) => {
  const cardHeight = Math.round(cardWidth * 1.4);
  const stripHeight = tableauStripHeight(cardWidth);
  const geometry = (label: string) =>
    tableauWordTurnGeometry({
      label,
      cardWidth,
      cardHeight,
      stripHeight,
      faceWidths: widths.word,
      splitScale,
    });
  const baseFont = wordCardFontSize(cardWidth);

  it('spans straight up from the card centre to the centre of the strip', () => {
    const { offsetX, offsetY, stripAngle } = geometry('Cat');

    expect(offsetX).toBe(0);
    expect(stripAngle).toBe(0);
    // The strip starts below the 1-point border of the card.
    expect(offsetY).toBeCloseTo(1 + tableauStripHeight(cardWidth) / 2 - cardHeight / 2);
    expect(offsetY).toBeLessThan(0);
  });

  it.each(['Cat', 'Schmuck'])('keeps the size of %s, which fits on one line', (label) => {
    const { faceScale, stripScale } = tableauWordTurnGeometry({
      label,
      cardWidth,
      cardHeight,
      stripHeight,
      faceWidths: DEFAULT_THEME.cardLabelWidths.word,
      splitScale,
    });

    expect(faceScale).toBeCloseTo(1);
    expect(stripScale).toBeCloseTo(1);
  });

  it('never makes a word larger in the strip than on the face', () => {
    expect(geometry('Screwdriver').faceScale).toBeLessThanOrEqual(1);
  });

  it('keeps the strip text of a long word inside the card at the face end', () => {
    const label = 'Screwdriver';
    const { stripScale } = geometry(label);
    const fullWidth = textWidth(label, wordFontOf(label, cardWidth), SYSTEM_BOLD_WIDTHS);
    const drawn = Math.min(stripLabelWidth(cardWidth), fullWidth);

    expect(stripScale * drawn).toBeLessThanOrEqual(cardLabelWidth(cardWidth) + 1e-6);
  });

  it('ends the crossfade before the word comes out from under the placed card', () => {
    const { offsetY, crossfade } = geometry('Cat');
    const strip = tableauStripHeight(cardWidth);
    // The placed card starts one strip below the covered card, so the word shows once the top of
    // its capitals (about 72% of the font size high) has passed that edge.
    const capHalf = 0.36 * baseFont;
    const comesOutAt = 1 - (cardHeight / 2 - strip - capHalf) / -offsetY;

    expect(crossfade[0]).toBeLessThan(crossfade[1]);
    expect(comesOutAt).toBeLessThan(crossfade[0]);
  });
});
