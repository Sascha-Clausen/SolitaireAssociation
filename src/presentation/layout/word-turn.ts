import {
  CATEGORY_LABEL_MAX_LINES,
  cardLabelWidth,
  fitCardLabel,
  textWidth,
  WORD_LABEL_MAX_LINES,
  type LetterWidths,
} from './card-label';
import {
  categoryCardFontSize,
  wasteStripFontSize,
  wasteStripWidth,
  wordCardFontSize,
} from './card-layout';

export type WordTurnGeometry = {
  /** From the card centre to the centre of its visible strip, in points. */
  readonly offsetX: number;
  /** The scale of the face word at the strip end of a turn. */
  readonly faceScale: number;
  /** The scale of the strip word at the face end of a turn. */
  readonly stripScale: number;
};

export type WordTurnInput = {
  readonly label: string;
  readonly kind: 'word' | 'category';
  readonly cardWidth: number;
  /** The letter widths of the theme's card fonts. */
  readonly widths: { readonly word: LetterWidths; readonly category: LetterWidths };
};

/**
 * Where the two words of a turning waste card meet: the strip word and the face word are different
 * texts, so each is scaled towards the size of the other while they cross.
 */
export function wordTurnGeometry({
  label,
  kind,
  cardWidth,
  widths,
}: WordTurnInput): WordTurnGeometry {
  const stripWidth = wasteStripWidth(cardWidth);
  const stripFont = wasteStripFontSize(stripWidth);
  // The same fit as the card face (`word-card-view.tsx`, `category-card-view.tsx`).
  const faceFont =
    kind === 'category'
      ? fitCardLabel(
          label,
          cardWidth,
          categoryCardFontSize(cardWidth),
          widths.category,
          CATEGORY_LABEL_MAX_LINES,
        ).fontSize
      : fitCardLabel(
          label,
          cardWidth,
          wordCardFontSize(cardWidth),
          widths.word,
          WORD_LABEL_MAX_LINES,
        ).fontSize;
  return {
    offsetX: (cardWidth - stripWidth) / 2,
    faceScale: stripFont / faceFont,
    // The strip word is one line, so a long one must not grow past the card.
    stripScale: Math.min(
      faceFont / stripFont,
      cardLabelWidth(cardWidth) / textWidth(label, stripFont, widths.word),
    ),
  };
}
