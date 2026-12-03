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

export function stackCardOffset(cardHeight: number, faceUp: boolean): number {
  return Math.round(cardHeight * (faceUp ? 0.34 : 0.2));
}

export function calculateCardSize(windowWidth: number, columnCount: number): CardSize {
  const width = calculateCardWidth(windowWidth, columnCount);
  return { width, height: Math.round(width * CARD_ASPECT_RATIO) };
}
