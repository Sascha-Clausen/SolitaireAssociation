export const CARD_ASPECT_RATIO = 1.4;

export const cardLayout = {
  boardPadding: 12,
  columnGap: 6,
  minCardWidth: 44,
  maxCardWidth: 104,
} as const;

export type CardSize = {
  readonly width: number;
  readonly height: number;
};

/**
 * Computes a card width that fits `columnCount` columns into the available board width.
 * The result is clamped so cards stay legible on 7-column levels and do not become huge on
 * tablets.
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
  return Math.floor(Math.min(cardLayout.maxCardWidth, Math.max(cardLayout.minCardWidth, rawWidth)));
}

/** A face-up card in a column leaves 66% of the card it covers showing. */
const FACE_UP_OVERLAP = 0.34;
/** A face-down card in a column shows a strip of 80% / 3 (about 27%) of its height. */
const FACE_DOWN_STRIP = 0.8 / 3;

/**
 * How far a tableau card is pulled up over the card below it. The overlap depends on the covered
 * card: a face-down card is tucked away to a short strip, a face-up card shows most of its face.
 */
export function stackCardOffset(cardHeight: number, coveredFaceUp: boolean): number {
  return coveredFaceUp
    ? Math.round(cardHeight * FACE_UP_OVERLAP)
    : cardHeight - Math.round(cardHeight * FACE_DOWN_STRIP);
}

/** A newer waste card covers 62% of the card before it, leaving a 38% strip showing. */
const WASTE_FAN_OVERLAP = 0.62;

/** How far each newer waste card is pulled over the card before it. */
export function wasteFanOffset(cardWidth: number): number {
  return Math.round(cardWidth * WASTE_FAN_OVERLAP);
}

/** The width of a waste fan of `cardCount` overlapping cards. */
export function wasteFanWidth(cardWidth: number, cardCount: number): number {
  return cardCount <= 0 ? 0 : cardWidth + (cardCount - 1) * (cardWidth - wasteFanOffset(cardWidth));
}

export function calculateCardSize(windowWidth: number, columnCount: number): CardSize {
  const width = calculateCardWidth(windowWidth, columnCount);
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
 * `cardLayout.columnGap`, so overflowing slots scroll instead of colliding.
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

/** Each newer waste card covers this share of the card before it. */
const WASTE_OVERLAP = 0.62;
/** The narrowest strip that still fits a rotated word at the smallest strip font. */
const MIN_WASTE_STRIP = 22;
const MIN_WASTE_STRIP_FONT = 11;
const MAX_WASTE_STRIP_FONT = 14;

/**
 * The visible strip of a covered waste card: 38% of its width, widened to fit a word written
 * along the strip.
 */
export function wasteStripWidth(cardWidth: number): number {
  return Math.max(cardWidth - Math.round(cardWidth * WASTE_OVERLAP), MIN_WASTE_STRIP);
}

/** The font size of the rotated word in a waste strip of `stripWidth` points. */
export function wasteStripFontSize(stripWidth: number): number {
  return Math.min(
    MAX_WASTE_STRIP_FONT,
    Math.max(MIN_WASTE_STRIP_FONT, Math.round(stripWidth * 0.5)),
  );
}
