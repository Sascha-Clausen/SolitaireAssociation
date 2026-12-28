import { cardLabelPadding, SELECTION_RING_WIDTH, TIGHT_CARD_WIDTH } from './card-layout';
import { splitPointOf } from './word-splits';

/**
 * A word that would shrink below this share of its font size splits at its hand-picked point
 * instead, when that makes it larger. This is the default of the **Break words below** option.
 */
export const DEFAULT_CARD_SPLIT_SCALE = 0.8;

/** The smallest a centred card label shrinks to, as a share of its font size. */
export const CARD_LABEL_MIN_SCALE = 0.7;

/**
 * The smallest a centred label shrinks to when keeping a word whole saves a line, or when a half of
 * a split word is still too wide, as a share of its font size.
 */
export const CARD_LABEL_FLOOR_SCALE = 0.6;

/**
 * The padding on each side of the Text in a tableau strip, in points. The word is fitted narrower
 * (`stripLabelWidth`), so Android never has to shrink it further.
 */
export const STRIP_LABEL_PADDING = 1;

/** The em width of a character missing from the table: the widest letter. */
const UNLISTED_CHARACTER_EM = 0.95;

/** Letter advance widths in em of the font a card label is drawn in. */
export type LetterWidths = Readonly<Record<string, number>>;

/**
 * Bold letter advance widths in em, measured on Droid Sans Bold: the widths of the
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

/** The width of a centred label: the card width less the padding and the selection ring on each side. */
export function cardLabelWidth(cardWidth: number): number {
  return cardWidth - (cardLabelPadding(cardWidth) + SELECTION_RING_WIDTH) * 2;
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
 * The width of the word in a tableau strip. It is the width of the centred label, 3 points clear of
 * the fine line; on a card under `TIGHT_CARD_WIDTH` it is a little wider, 1 point clear, because long words
 * would get too small to read.
 */
export function stripLabelWidth(cardWidth: number): number {
  return cardWidth < TIGHT_CARD_WIDTH
    ? cardWidth - (STRIP_LABEL_PADDING + SELECTION_RING_WIDTH) * 2
    : cardLabelWidth(cardWidth);
}

/**
 * The font size of a label written on one line in a strip `width` points long: `fontSize`, or the
 * largest size that shows the whole label.
 */
export function fitStripLabel(
  label: string,
  width: number,
  fontSize: number,
  widths: LetterWidths = SYSTEM_BOLD_WIDTHS,
): number {
  return Math.min(fontSize, width / emWidth(label, widths));
}

/** How many lines the Text of a word card allows. */
export const WORD_LABEL_MAX_LINES = 3;
/** How many lines the Text of a category card allows. */
export const CATEGORY_LABEL_MAX_LINES = 2;

/** The step of the size search, as a share of the font size. */
const SIZE_STEP_SHARE = 0.01;

/**
 * A part of a label that is never broken inside, and what separates it from the part before it.
 * `ownLine` marks half of a split word, which never shares its line.
 */
type BreakUnit = { readonly text: string; readonly joiner: string; readonly ownLine: boolean };

/**
 * The break units of `label`: its words, and the parts of a hyphenated word after each hyphen (the
 * hyphen stays on the part before it). With `splitAboveSize`, a word too wide at that size with a
 * hand-picked split point splits there, the first part ending in a hyphen. A line joins two units
 * with a space between words and with nothing after a hyphen.
 */
function breakUnits(
  label: string,
  labelWidth: number,
  widths: LetterWidths,
  splitAboveSize?: number,
): BreakUnit[] {
  return label.split(' ').flatMap((word, wordIndex) => {
    const point = splitPointOf(word);
    const splits =
      splitAboveSize !== undefined &&
      point !== undefined &&
      !word.includes('-') &&
      textWidth(word, splitAboveSize, widths) > labelWidth;
    const parts = splits
      ? [`${word.slice(0, point)}-`, word.slice(point)]
      : word.split('-').map((part, index, all) => (index < all.length - 1 ? `${part}-` : part));
    return parts.map((text, index) => ({
      text,
      joiner: index > 0 ? '' : wordIndex > 0 ? ' ' : '',
      ownLine: splits,
    }));
  });
}

/** Packs `units` into as few lines as a greedy fill gives, each at most `capacity` em wide. */
function packLines(units: readonly BreakUnit[], capacity: number, widths: LetterWidths): string[] {
  const lines: string[] = [];
  let line = '';
  let lineIsClosed = false;
  for (const unit of units) {
    const candidate = line === '' ? unit.text : line + unit.joiner + unit.text;
    const joins = !lineIsClosed && !unit.ownLine && emWidth(candidate, widths) <= capacity;
    lineIsClosed = unit.ownLine;
    if (line === '' || joins) {
      line = candidate;
    } else {
      lines.push(line);
      line = unit.text;
    }
  }
  lines.push(line);
  return lines;
}

/**
 * The lines of `units` at the largest size from `fontSize` down to `floorSize` that needs no more
 * than `maxLines` lines (a smaller size lets more units share a line), or undefined when no size
 * does.
 */
function linesWithin(
  units: readonly BreakUnit[],
  labelWidth: number,
  fontSize: number,
  floorSize: number,
  maxLines: number,
  widths: LetterWidths,
): string[] | undefined {
  const step = fontSize * SIZE_STEP_SHARE;
  for (let size = fontSize; size > floorSize - 1e-9; size -= step) {
    const lines = packLines(units, labelWidth / size, widths);
    if (lines.length <= maxLines) return lines;
  }
  return undefined;
}

/** The largest size, up to `fontSize`, at which the widest of `lines` fits the label width. */
function sizeOf(
  lines: readonly string[],
  labelWidth: number,
  fontSize: number,
  widths: LetterWidths,
): number {
  const widest = Math.max(...lines.map((line) => emWidth(line, widths)));
  return Math.min(fontSize, labelWidth / widest);
}

/**
 * Fits a centred card label to a card `cardWidth` points wide, and decides every line break itself:
 * Android only draws the lines and never picks a break (it draws `Flip-Flo` over `ps` for
 * `Flip-Flops`). A label that fits on one line stays on one line. Otherwise it breaks between its
 * words and after its own hyphens, never inside a word, except that a word too wide at
 * `splitScale` of `fontSize` with a hand-picked split point in `word-splits.ts` splits
 * there, with a hyphen ending the first line, when that draws the label larger. Lines are filled
 * greedily, but half of a split word never shares its line with another word.
 *
 * The label keeps `fontSize` when its widest line fits the label width, and otherwise shrinks to
 * the largest size that fits, but never below `CARD_LABEL_MIN_SCALE` of `fontSize`, or
 * `CARD_LABEL_FLOOR_SCALE` when a word is split: a half cannot split again. A layout of
 * more than `maxLines` lines shrinks first, because a smaller size lets more words share a line.
 * When no size down to the minimum gives so few lines, split or whole, the whole words may shrink
 * down to `CARD_LABEL_FLOOR_SCALE`.
 * Only a label that fits the limit at no size down to that floor gets more lines than `maxLines`
 * (no bank label does; the bank sweep in `word-splits.test.ts` checks it).
 * The text is returned as drawn, with `\n` at every break. `widths` measures the font the label
 * is drawn in.
 */
export function fitCardLabel(
  label: string,
  cardWidth: number,
  fontSize: number,
  widths: LetterWidths = SYSTEM_BOLD_WIDTHS,
  maxLines: number = WORD_LABEL_MAX_LINES,
  splitScale: number = DEFAULT_CARD_SPLIT_SCALE,
): FittedCardLabel {
  const labelWidth = cardLabelWidth(cardWidth);
  const smallestSize = fontSize * CARD_LABEL_MIN_SCALE;
  const floorSize = fontSize * CARD_LABEL_FLOOR_SCALE;
  const whole = breakUnits(label, labelWidth, widths);
  const split = breakUnits(label, labelWidth, widths, fontSize * splitScale);
  const linesDownTo = (units: readonly BreakUnit[], lowest: number) =>
    linesWithin(units, labelWidth, fontSize, lowest, maxLines, widths);
  const fitted = (lines: readonly string[], lowest: number): FittedCardLabel => ({
    text: lines.join('\n'),
    fontSize: Math.max(lowest, sizeOf(lines, labelWidth, fontSize, widths)),
  });

  const wholeLines = linesDownTo(whole, smallestSize);
  const splitLines = linesDownTo(split, smallestSize);
  if (wholeLines && splitLines) {
    const splitIsLarger =
      sizeOf(splitLines, labelWidth, fontSize, widths) >
      sizeOf(wholeLines, labelWidth, fontSize, widths);
    // A half of a split word cannot split again, so it may go to the floor.
    return splitIsLarger ? fitted(splitLines, floorSize) : fitted(wholeLines, smallestSize);
  }
  // Halves take more lines than the whole word, so only the whole words can still fit the limit.
  const lines = wholeLines ?? linesDownTo(whole, floorSize);
  return lines
    ? fitted(lines, floorSize)
    : fitted(packLines(split, labelWidth / smallestSize, widths), floorSize);
}
