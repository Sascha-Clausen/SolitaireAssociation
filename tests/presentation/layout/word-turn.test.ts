import {
  CATEGORY_LABEL_MAX_LINES,
  cardLabelWidth,
  fitCardLabel,
  SYSTEM_BOLD_WIDTHS,
  textWidth,
  WORD_LABEL_MAX_LINES,
} from '@/presentation/layout/card-label';
import {
  categoryCardFontSize,
  wasteStripFontSize,
  wasteStripWidth,
  wordCardFontSize,
} from '@/presentation/layout/card-layout';
import { wordTurnGeometry } from '@/presentation/layout/word-turn';

const widths = { word: SYSTEM_BOLD_WIDTHS, category: SYSTEM_BOLD_WIDTHS };
const CARD_WIDTHS = [45, 52, 60, 75, 90, 104];

const stripFontOf = (cardWidth: number) => wasteStripFontSize(wasteStripWidth(cardWidth));
const wordFontOf = (label: string, cardWidth: number) =>
  fitCardLabel(label, cardWidth, wordCardFontSize(cardWidth), widths.word, WORD_LABEL_MAX_LINES)
    .fontSize;

describe.each(CARD_WIDTHS)('wordTurnGeometry at card width %i', (cardWidth) => {
  const geometry = (label: string, kind: 'word' | 'category' = 'word') =>
    wordTurnGeometry({ label, kind, cardWidth, widths });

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
