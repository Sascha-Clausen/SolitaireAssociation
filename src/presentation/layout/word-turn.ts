import {
  CATEGORY_LABEL_MAX_LINES,
  cardLabelWidth,
  fitCardLabel,
  fitStripLabel,
  stripLabelWidth,
  textWidth,
  WORD_LABEL_MAX_LINES,
  type LetterWidths,
} from './card-label';
import {
  CARD_BORDER,
  categoryCardFontSize,
  wasteStripWidth,
  wordCardFontSize,
} from './card-layout';

/** How long the word of a card takes between its strip and its face, close to the snap-back. */
export const WORD_TURN_MS = 180;

export type WordTurnGeometry = {
  /** From the card centre to the centre of its visible strip, in points. */
  readonly offsetX: number;
  readonly offsetY: number;
  /** How far the word is turned in the strip, in degrees. */
  readonly stripAngle: number;
  /** The part of a turn in which the strip word fades out and the face word fades in. */
  readonly crossfade: readonly [number, number];
  /** The scale of the face word at the strip end of a turn. */
  readonly faceScale: number;
  /** The scale of the strip word at the face end of a turn. */
  readonly stripScale: number;
};

export type WordTurnInput = {
  readonly label: string;
  readonly kind: 'word' | 'category';
  readonly cardWidth: number;
  /** The size the strip word is drawn at. */
  readonly stripFont: number;
  /** The letter widths of the theme's card fonts. */
  readonly widths: { readonly word: LetterWidths; readonly category: LetterWidths };
  /** The share of its size below which the face word splits (`fitCardLabel`). */
  readonly splitScale: number;
};

/**
 * Where the two words of a turning waste card meet: the strip word and the face word are different
 * texts, so each is scaled towards the size of the other while they cross.
 */
export function wordTurnGeometry({
  label,
  kind,
  cardWidth,
  stripFont,
  widths,
  splitScale,
}: WordTurnInput): WordTurnGeometry {
  const stripWidth = wasteStripWidth(cardWidth);
  // The same fit as the card face (`word-card-view.tsx`, `category-card-view.tsx`).
  const faceFont =
    kind === 'category'
      ? fitCardLabel(
          label,
          cardWidth,
          categoryCardFontSize(cardWidth),
          widths.category,
          CATEGORY_LABEL_MAX_LINES,
          splitScale,
        ).fontSize
      : fitCardLabel(
          label,
          cardWidth,
          wordCardFontSize(cardWidth),
          widths.word,
          WORD_LABEL_MAX_LINES,
          splitScale,
        ).fontSize;
  return {
    offsetX: (cardWidth - stripWidth) / 2,
    offsetY: 0,
    stripAngle: 90,
    crossfade: [0.35, 0.65],
    faceScale: stripFont / faceFont,
    // The strip word is one line, so a long one must not grow past the card.
    stripScale: Math.min(
      faceFont / stripFont,
      cardLabelWidth(cardWidth) / textWidth(label, stripFont, widths.word),
    ),
  };
}

export type TableauWordTurnInput = {
  readonly label: string;
  readonly cardWidth: number;
  readonly cardHeight: number;
  /** The strip a covered card of the column shows. */
  readonly stripHeight: number;
  /** The letter widths of the theme's word card font. */
  readonly faceWidths: LetterWidths;
  /** The share of its size below which the face word splits (`fitCardLabel`). */
  readonly splitScale: number;
};

/**
 * Where the two words of a sliding tableau card meet: the word moves straight up from the card
 * centre into the top strip, without turning.
 */
export function tableauWordTurnGeometry({
  label,
  cardWidth,
  cardHeight,
  stripHeight,
  faceWidths,
  splitScale,
}: TableauWordTurnInput): WordTurnGeometry {
  const faceFont = fitCardLabel(
    label,
    cardWidth,
    wordCardFontSize(cardWidth),
    faceWidths,
    WORD_LABEL_MAX_LINES,
    splitScale,
  ).fontSize;
  // The strip word has the font of the face word, and its size unless it needs less to fit on one
  // line (`card-top-strip.tsx`).
  const stripFont = fitStripLabel(label, stripLabelWidth(cardWidth), faceFont, faceWidths);
  return {
    offsetX: 0,
    offsetY: CARD_BORDER + stripHeight / 2 - cardHeight / 2,
    stripAngle: 0,
    // Done while the word is still under the placed card, which covers the centre.
    crossfade: [0.6, 0.9],
    faceScale: stripFont / faceFont,
    stripScale: Math.min(
      faceFont / stripFont,
      cardLabelWidth(cardWidth) / textWidth(label, stripFont, faceWidths),
    ),
  };
}
