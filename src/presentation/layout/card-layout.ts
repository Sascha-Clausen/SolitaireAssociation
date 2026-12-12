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

/** The word font on a card face: the card width ÷ 4.6, rounded, at least 9 points. */
export function wordCardFontSize(cardWidth: number): number {
  return Math.max(9, Math.round(cardWidth / 4.6));
}

/** Word-length steps of the fit-to-card ladder: up to this many letters, this share of the font. */
const WORD_SIZE_LADDER: readonly (readonly [maxLetters: number, scale: number])[] = [
  [5, 1],
  [7, 0.89],
  [9, 0.79],
  [11, 0.68],
];
const LONGEST_WORD_SCALE = 0.58;
const MIN_FIT_FONT = 8;

/**
 * The font size for `label` on a card this wide. A word never wraps or breaks, so a longer word
 * starts smaller: the full card word font for 1 to 5 letters, then 89%, 79%, 68% and 58% for 12
 * letters or more. Only letters and digits count. The text still shrinks to fit if it is wider.
 */
export function fitWordFontSize(label: string, cardWidth: number): number {
  const letters = label.replace(/[^\p{L}\p{N}]/gu, '').length;
  const step = WORD_SIZE_LADDER.find(([maxLetters]) => letters <= maxLetters);
  const scale = step ? step[1] : LONGEST_WORD_SCALE;
  return Math.max(MIN_FIT_FONT, Math.round(wordCardFontSize(cardWidth) * scale));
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

/** The width of a waste fan of `cardCount` overlapping cards. */
export function wasteFanWidth(cardWidth: number, cardCount: number): number {
  return cardCount <= 0 ? 0 : cardWidth + (cardCount - 1) * wasteStripWidth(cardWidth);
}

/** The font size of the rotated word in a waste strip of `stripWidth` points. */
export function wasteStripFontSize(stripWidth: number): number {
  return Math.min(
    MAX_WASTE_STRIP_FONT,
    Math.max(MIN_WASTE_STRIP_FONT, Math.round(stripWidth * 0.5)),
  );
}

/** A covered card in the upright waste fan peeks out as a plain edge of 14% of the card width. */
const WASTE_EDGE_SHARE = 0.14;
const MIN_WASTE_EDGE = 8;

/** The plain edge a covered waste card shows beside the card above it. */
export function wasteEdgeWidth(cardWidth: number): number {
  return Math.max(MIN_WASTE_EDGE, Math.round(cardWidth * WASTE_EDGE_SHARE));
}

/** The width of an upright waste fan of `cardCount` cards: one card plus one edge per covered card. */
export function wasteEdgeFanWidth(cardWidth: number, cardCount: number): number {
  return cardCount <= 0 ? 0 : cardWidth + (cardCount - 1) * wasteEdgeWidth(cardWidth);
}
