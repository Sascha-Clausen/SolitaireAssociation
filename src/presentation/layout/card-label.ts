import { SELECTED_CARD_BORDER } from './card-layout';
import { splitPointOf } from './word-splits';

/** The smallest a centred card label shrinks to, as a share of its font size. */
export const CARD_LABEL_MIN_SCALE = 0.7;

/** The padding inside a card, on each side of a centred label, in points. */
const LABEL_PADDING = 4;
/** The em width of a character missing from the table: the widest letter. */
const UNLISTED_CHARACTER_EM = 0.95;

/** Letter advance widths in em of the font a card label is drawn in. */
export type LetterWidths = Readonly<Record<string, number>>;

/**
 * Bold letter advance widths in em, measured on the bundled Droid Sans Bold: the widths of the
 * phone's own font. That font runs wider than the phone's Roboto for most letters, but not for all
 * of them; `npm run report:card-labels` checks the fitted labels against Roboto's real widths. An
 * umlaut takes its base letter's width. A theme with its own card font brings its own table.
 */
export const SYSTEM_BOLD_WIDTHS: LetterWidths = {
  A: 0.66,
  Ä: 0.66,
  B: 0.65,
  C: 0.64,
  D: 0.71,
  E: 0.57,
  F: 0.55,
  G: 0.73,
  H: 0.73,
  I: 0.39,
  J: 0.34,
  K: 0.64,
  L: 0.54,
  M: 0.92,
  N: 0.79,
  O: 0.76,
  Ö: 0.76,
  P: 0.6,
  Q: 0.76,
  R: 0.63,
  S: 0.53,
  T: 0.55,
  U: 0.72,
  Ü: 0.72,
  V: 0.61,
  W: 0.93,
  X: 0.63,
  Y: 0.59,
  Z: 0.54,
  a: 0.58,
  ä: 0.58,
  b: 0.61,
  c: 0.5,
  d: 0.61,
  e: 0.59,
  f: 0.39,
  g: 0.56,
  h: 0.63,
  i: 0.31,
  j: 0.31,
  k: 0.59,
  l: 0.31,
  m: 0.95,
  n: 0.63,
  o: 0.6,
  ö: 0.6,
  p: 0.61,
  q: 0.61,
  r: 0.44,
  s: 0.49,
  t: 0.42,
  u: 0.63,
  ü: 0.63,
  v: 0.54,
  w: 0.81,
  x: 0.55,
  y: 0.54,
  z: 0.46,
  '-': 0.33,
  ' ': 0.26,
};

/** A card label and the font size it is drawn at. */
export type FittedCardLabel = {
  readonly text: string;
  readonly fontSize: number;
};

/** The width of a centred label: the card width less the padding and border on each side. */
export function cardLabelWidth(cardWidth: number): number {
  return cardWidth - (LABEL_PADDING + SELECTED_CARD_BORDER) * 2;
}

/** The width of `text` in em, the unit of the letter table. */
function emWidth(text: string, widths: LetterWidths): number {
  let width = 0;
  for (const character of text) {
    width += widths[character] ?? UNLISTED_CHARACTER_EM;
  }
  return width;
}

/** The width of `text` in points at `fontSize`, in the font `widths` measures. */
export function textWidth(
  text: string,
  fontSize: number,
  widths: LetterWidths = SYSTEM_BOLD_WIDTHS,
): number {
  return emWidth(text, widths) * fontSize;
}

/**
 * The em width of the widest piece of `text`. A piece is a word, or a part of a word ending at a
 * hyphen (the hyphen stays on that part), because a label breaks only at a space, at a newline or
 * after a hyphen.
 */
function widestPieceEm(text: string, widths: LetterWidths): number {
  const pieces = text.split(/[ \n]/).flatMap((word) => {
    const parts = word.split('-');
    return parts.map((part, index) => (index < parts.length - 1 ? `${part}-` : part));
  });
  return Math.max(...pieces.map((piece) => emWidth(piece, widths)));
}

/**
 * Breaks each word of `label` that is still too wide at `smallestSize` and has a hand-picked split
 * point: the word splits once, with a hyphen ending the first line. A word with a hyphen already
 * breaks there, so it is left alone.
 */
function breakWideWords(
  label: string,
  labelWidth: number,
  smallestSize: number,
  widths: LetterWidths,
): string {
  return label
    .split(' ')
    .map((word) => {
      const point = splitPointOf(word);
      const tooWide = !word.includes('-') && textWidth(word, smallestSize, widths) > labelWidth;
      if (!tooWide || point === undefined) return word;
      return `${word.slice(0, point)}-\n${word.slice(point)}`;
    })
    .join(' ');
}

/**
 * Fits a centred card label to a card `cardWidth` points wide. A listed word too wide at 70% of
 * `fontSize` splits once, as `breakWideWords` describes. The label keeps `fontSize` when its
 * widest piece fits the label width, and otherwise shrinks to the largest size that fits, but
 * never below `CARD_LABEL_MIN_SCALE` of `fontSize`. The text is returned as drawn, including any
 * newline from a split. `widths` measures the font the label is drawn in.
 */
export function fitCardLabel(
  label: string,
  cardWidth: number,
  fontSize: number,
  widths: LetterWidths = SYSTEM_BOLD_WIDTHS,
): FittedCardLabel {
  const labelWidth = cardLabelWidth(cardWidth);
  const smallestSize = fontSize * CARD_LABEL_MIN_SCALE;
  const text = breakWideWords(label, labelWidth, smallestSize, widths);
  const fittingSize = labelWidth / widestPieceEm(text, widths);
  const size = Math.max(smallestSize, Math.min(fontSize, fittingSize));
  return { text, fontSize: size };
}
