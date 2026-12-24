export const CARD_ASPECT_RATIO = 1.4;

export const cardLayout = {
  boardPadding: 12,
  columnGap: 6,
  maxCardWidth: 104,
} as const;

/**
 * The border of a selected card, in points. The label fit reserves it on each side, so a word
 * does not change size when its card is selected.
 */
export const SELECTED_CARD_BORDER = 3;

/** The border of a card face at rest, in points. */
export const CARD_BORDER = 1;

/**
 * Cards narrower than this are narrow. It is the card width of Hard (6 columns) on a 360-point
 * phone, so from that phone width up only Custom games with 7 or 8 columns have narrow cards.
 */
const NARROW_CARD_WIDTH = 51;

/** The padding on each side of a centred card label, in points: less on a narrow card. */
export function cardLabelPadding(cardWidth: number): number {
  return cardWidth < NARROW_CARD_WIDTH ? 1 : 4;
}

/**
 * The side spacing of a centred card label. The negative margin takes back what the selected border
 * adds, so the label keeps the same width at rest, selected and dragged. The label fit reserves the
 * selected border, so this leaves the label a little spare width: Android rounds a font size up to
 * whole pixels, and a label with none to spare wraps its last letter.
 */
export function cardLabelSpacing(
  cardWidth: number,
  selected: boolean,
): { readonly paddingHorizontal: number; readonly marginHorizontal: number } {
  return {
    paddingHorizontal: cardLabelPadding(cardWidth),
    marginHorizontal: selected ? CARD_BORDER - SELECTED_CARD_BORDER : 0,
  };
}

/** The font size and side padding of the `2 / 5` pill, in points: smaller on a narrow card. */
export function wordCountPillSize(cardWidth: number): {
  readonly fontSize: number;
  readonly paddingHorizontal: number;
} {
  return cardWidth < NARROW_CARD_WIDTH
    ? { fontSize: 8, paddingHorizontal: 2 }
    : { fontSize: 9, paddingHorizontal: 8 };
}

type CardSize = {
  readonly width: number;
  readonly height: number;
};

/**
 * Computes a card width that fits `columnCount` columns into the available board width.
 * There is no minimum: cards shrink as far as it takes to fit. The maximum keeps them from
 * becoming huge on tablets.
 */
export function calculateCardWidth(
  windowWidth: number,
  columnCount: number,
  options: { readonly padding?: number; readonly gap?: number } = {},
): number {
  const padding = options.padding ?? cardLayout.boardPadding;
  const gap = options.gap ?? cardLayout.columnGap;
  const safeColumnCount = Math.max(1, Math.floor(columnCount));
  const usableWidth = Math.max(
    0,
    windowWidth - padding * 2 - gap * Math.max(0, safeColumnCount - 1),
  );
  const rawWidth = usableWidth / safeColumnCount;

  // Floor, not round: rounding up can push the board a few points past the screen edge.
  return Math.floor(Math.min(cardLayout.maxCardWidth, rawWidth));
}

/** The word font on a card face: the card width ÷ 4.6, rounded, at least 9 points. */
export function wordCardFontSize(cardWidth: number): number {
  return Math.max(9, Math.round(cardWidth / 4.6));
}

/** The category name on a card face: the card width ÷ 4.8, rounded, at least 9 points. */
export function categoryCardFontSize(cardWidth: number): number {
  return Math.max(9, Math.round(cardWidth / 4.8));
}

/** The smallest "CATEGORY" kicker that is still readable. */
const MIN_KICKER_FONT = 8;

/**
 * The font of the "CATEGORY" kicker on a category card face: 55% of the category name's, or null
 * on a card too narrow to write it readably.
 */
export function categoryKickerFontSize(cardWidth: number): number | null {
  const fontSize = Math.round(categoryCardFontSize(cardWidth) * 0.55);
  return fontSize < MIN_KICKER_FONT ? null : fontSize;
}

/** The line height of a tableau strip, as a multiple of the word font size. */
const STRIP_LINE_HEIGHT = 1.25;
/** The border above and below the word in a tableau strip. */
const STRIP_BORDER = 3;

/**
 * The strip every covered tableau card shows along its top, face-up or face-down: one line of the
 * word font plus a small border above and below.
 */
export function tableauStripHeight(cardWidth: number): number {
  return Math.round(wordCardFontSize(cardWidth) * STRIP_LINE_HEIGHT) + STRIP_BORDER * 2;
}

/** How far a tableau card is pulled up over the card below it: all but the strip. */
export function stackCardOffset(cardWidth: number, cardHeight: number): number {
  return cardHeight - tableauStripHeight(cardWidth);
}

/** The distance between the tops of two neighbouring cards in a tableau column: the strip. */
export function stackCardStep(cardWidth: number): number {
  return tableauStripHeight(cardWidth);
}

/** The size of every card: whichever of the tableau and the foundation row is wider must fit. */
export function calculateCardSize(
  windowWidth: number,
  columnCount: number,
  slotCount = 0,
): CardSize {
  const width = calculateCardWidth(windowWidth, Math.max(columnCount, slotCount));
  return { width, height: Math.round(width * CARD_ASPECT_RATIO) };
}

export type FoundationSpacing = {
  /** Space between neighbouring foundation slots. */
  readonly gap: number;
  /** Space before the first and after the last slot: half a gap, so the row is centred. */
  readonly edge: number;
};

/**
 * Spreads `slotCount` cards across the full screen width with equal gaps. The gap is floored to
 * whole points, so the row never overshoots the screen edge, and it never drops below
 * `cardLayout.columnGap`. A card size from `calculateCardSize` leaves at least that much.
 */
export function calculateFoundationSpacing(
  screenWidth: number,
  slotCount: number,
  cardWidth: number,
): FoundationSpacing {
  const safeSlotCount = Math.max(1, Math.floor(slotCount));
  const freeWidth = screenWidth - safeSlotCount * cardWidth;
  const gap = Math.max(cardLayout.columnGap, Math.floor(freeWidth / safeSlotCount));
  return { gap, edge: gap / 2 };
}

/** A newer waste card covers 62% of the card before it, leaving a 38% strip showing. */
const WASTE_FAN_OVERLAP = 0.62;
/** The narrowest strip that still fits a rotated word at the smallest strip font. */
const MIN_WASTE_STRIP = 22;
const MIN_WASTE_STRIP_FONT = 11;
const MAX_WASTE_STRIP_FONT = 14;

/**
 * The visible strip of a covered waste card: 38% of its width, widened to fit a word written
 * along the strip.
 */
export function wasteStripWidth(cardWidth: number): number {
  return Math.max(cardWidth - Math.round(cardWidth * WASTE_FAN_OVERLAP), MIN_WASTE_STRIP);
}

/** How far each newer waste card is pulled over the card before it: all but the strip. */
export function wasteFanOffset(cardWidth: number): number {
  return cardWidth - wasteStripWidth(cardWidth);
}

/** The font size of the rotated word in a waste strip of `stripWidth` points. */
export function wasteStripFontSize(stripWidth: number): number {
  return Math.min(
    MAX_WASTE_STRIP_FONT,
    Math.max(MIN_WASTE_STRIP_FONT, Math.round(stripWidth * 0.5)),
  );
}
