/** The times of the deal (`docs/game-rules.md` §12.9). Every number to tune lives here. */
export const FADE_MS = 150;
/** The whole deal, at every difficulty. */
export const DEAL_MS = 1200;
export const CARD_FLIGHT_MS = 240;
export const TOP_FLIP_MS = 220;
/** The deck's way from the centre to the draw pile, after a shuffle. */
export const DECK_MOVE_MS = 200;
/** A deal that never ends (nothing could be measured) is finished after this long. */
export const DEAL_CAP_MS = 2000;

export type DealFlight = {
  readonly columnIndex: number;
  readonly rowIndex: number;
  readonly startMs: number;
};

export type DealSchedule = {
  readonly flights: readonly DealFlight[];
  readonly flipStartMs: number;
};

/**
 * The cards fly row by row, left to right, evenly spaced, and the last one lands when the top
 * cards start to flip. `fromCentre` leaves time for the deck to reach the draw pile first.
 */
export function dealSchedule(columnLengths: readonly number[], fromCentre: boolean): DealSchedule {
  const flipStartMs = DEAL_MS - TOP_FLIP_MS;
  const firstStartMs = fromCentre ? DECK_MOVE_MS : 0;
  const rows = Math.max(0, ...columnLengths);
  const order: { readonly columnIndex: number; readonly rowIndex: number }[] = [];
  for (let rowIndex = 0; rowIndex < rows; rowIndex += 1) {
    columnLengths.forEach((length, columnIndex) => {
      if (rowIndex < length) {
        order.push({ columnIndex, rowIndex });
      }
    });
  }
  const span = flipStartMs - CARD_FLIGHT_MS - firstStartMs;
  const step = order.length > 1 ? span / (order.length - 1) : 0;
  return {
    flights: order.map((card, index) => ({ ...card, startMs: firstStartMs + index * step })),
    flipStartMs,
  };
}

/** 0 to 1 over one card's flight, with an ease-out cubic. */
export function flightProgress(clockMs: number, startMs: number): number {
  'worklet';
  const linear = Math.min(1, Math.max(0, (clockMs - startMs) / CARD_FLIGHT_MS));
  return 1 - (1 - linear) ** 3;
}

/** The `scaleX` of a top card's two sides: the back closes, then the face opens. */
export function flipScale(clockMs: number, flipStartMs: number): { back: number; face: number } {
  'worklet';
  const turned = Math.min(1, Math.max(0, (clockMs - flipStartMs) / TOP_FLIP_MS));
  return { back: Math.max(0, 1 - turned * 2), face: Math.max(0, turned * 2 - 1) };
}
