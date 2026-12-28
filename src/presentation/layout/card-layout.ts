export const CARD_ASPECT_RATIO = 1.4;

export const cardLayout = {
  boardPadding: 12,
  columnGap: 6,
  maxCardWidth: 104,
} as const;

/**
 * The width of the ring on a selected card or a Send back target slot, in points. It is drawn over
 * the card, not as its border. The label fit reserves it on each side of every card, so the ring
 * does not cover a fitted word.
 */
export const SELECTION_RING_WIDTH = 3;

/** The border of a card face, selected or not, in points. */
export const CARD_BORDER = 1;

/**
 * The space a scroll view leaves around its cards, in points, so it does not cut off their shadow.
 * It is no more than the board padding and the gap between the foundation and the tableau.
 */
export const CARD_SHADOW_ROOM = 12;

/**
 * Cards narrower than this are narrow. It is the card width of 6 columns on a 360-point
 * phone, so from that phone width up only Custom games with 7 or 8 columns have narrow cards.
 */
const NARROW_CARD_WIDTH = 51;

/** The padding on each side of a centred card label, in points: less on a narrow card. */
export function cardLabelPadding(cardWidth: number): number {
  return cardWidth < NARROW_CARD_WIDTH ? 1 : 4;
}

/**
 * On cards narrower than this, the fine line lies nearer to the edge and long words in a tableau
 * strip come nearer to the line, because they would get too small to read. On a phone from 360
 * points wide, only Custom games with 6 or more columns have such cards.
 */
export const TIGHT_CARD_WIDTH = 60;

/**
 * How far the fine line on a card face lies from the card's edge, in points. The labels are fitted
 * to stay clear of it: by 3 points, or at least 1 on a tight card.
 */
export function cardLineInset(cardWidth: number): number {
  return cardWidth < TIGHT_CARD_WIDTH ? 2 : 3;
}

/** The font size and side padding of the `2 / 5` pill, in points: smaller on a narrow card, larger on a tablet. */
export function wordCountPillSize(cardWidth: number): {
  readonly fontSize: number;
  readonly paddingHorizontal: number;
} {
  if (cardWidth < NARROW_CARD_WIDTH) {
    return { fontSize: 8, paddingHorizontal: 2 };
  }
  const scale = largeCardScale(cardWidth);
  return { fontSize: Math.round(9 * scale), paddingHorizontal: Math.round(8 * scale) };
}

/**
 * How much larger than the largest phone card a tablet card is, and 1 for every phone card. It
 * scales the small parts of a card that have a fixed size on phones: pills, marks and margins.
 */
export function largeCardScale(cardWidth: number): number {
  return Math.max(1, cardWidth / cardLayout.maxCardWidth);
}

export type CardSize = {
  readonly width: number;
  readonly height: number;
};

/**
 * Computes a card width that fits `columnCount` columns into the available board width.
 * There is no minimum: cards shrink as far as it takes to fit. Tablets have their own rule
 * (`board-layout.ts`).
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
 * word font plus a small border above and below. A tablet with height to spare shows more
 * (`board-layout.ts`), so views read the strip of the board from `useTableauStrip`.
 */
export function tableauStripHeight(cardWidth: number): number {
  return Math.round(wordCardFontSize(cardWidth) * STRIP_LINE_HEIGHT) + STRIP_BORDER * 2;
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
  /** Space before the first and after the last slot, the same on both sides. */
  readonly edge: number;
};

/**
 * Spreads `slotCount` cards across the full screen width with equal gaps. The gap is floored to
 * whole points, so the row never overshoots the screen edge, and it never drops below
 * `cardLayout.columnGap`. A card size from `calculateCardSize` leaves at least that much. Half a
 * gap stays at each edge, so the row is centred.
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

/** The font size of the rotated word in the waste strip of a card `cardWidth` points wide. */
export function wasteStripFontSize(cardWidth: number): number {
  const fontSize = Math.round(wasteStripWidth(cardWidth) * 0.5);
  return Math.min(
    Math.round(MAX_WASTE_STRIP_FONT * largeCardScale(cardWidth)),
    Math.max(MIN_WASTE_STRIP_FONT, fontSize),
  );
}
