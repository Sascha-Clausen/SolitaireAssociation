/** One round of the shuffle. */
export const SHUFFLE_ROUND_MS = 700;
/** The deck of the shuffle. */
export const SHUFFLE_CARDS = 5;

/**
 * Whether a card of the deck casts a shadow: only the top card of each side does. The cards of a
 * side always lie exactly on each other, so more shadows would only add up to a dark edge.
 */
export function shuffleCardCastsShadow(index: number): boolean {
  return index >= SHUFFLE_CARDS - 2;
}

/** How far a card slides to its side, as a share of the card width. */
const SPREAD = 0.45;
const TILT_DEGREES = 5;

/**
 * Where a shuffled card is at `t` (0 to 1) of a round: even and odd cards slide apart and back
 * together. The pose is the same at 0 and 1, so the loop has no jump.
 */
export function shufflePose(
  t: number,
  index: number,
  cardWidth: number,
): { translateX: number; rotate: number } {
  'worklet';
  const side = index % 2 === 0 ? -1 : 1;
  const apart = Math.sin(Math.PI * t);
  return { translateX: side * apart * cardWidth * SPREAD, rotate: side * apart * TILT_DEGREES };
}
