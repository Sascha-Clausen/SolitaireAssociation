/**
 * The geometry of a dragged run that closes around one of its cards. A run is ordered bottom to
 * top: index 0 is the lowest card, drawn highest; the last is the front card.
 * `stripHeight` is how far apart the cards of a column lie.
 */

/** How long a run takes to close when it is picked up, or to spread after a drop. */
export const RUN_FOLD_MS = 150;

export function closedCardStep(stripHeight: number, runSpacing: number): number {
  return Math.round(stripHeight * runSpacing);
}

/**
 * Whether a card of a run that closes casts a shadow: only the lowest and the front card do. The
 * shadows of the cards between them would add up to a dark edge once the run is closed.
 */
export function runCardCastsShadow(index: number, cardCount: number): boolean {
  return index === 0 || index === cardCount - 1;
}

/** Cards before the anchor move down (positive), cards after it move up (negative). */
export function closedCardOffset(
  index: number,
  anchorIndex: number,
  stripHeight: number,
  runSpacing: number,
): number {
  const closing = stripHeight - closedCardStep(stripHeight, runSpacing);
  return closing === 0 ? 0 : (anchorIndex - index) * closing;
}

/** The centre of the closed run, measured from the top of the open run. */
export function closedRunCenterY(
  cardCount: number,
  anchorIndex: number,
  stripHeight: number,
  cardHeight: number,
  runSpacing: number,
): number {
  const last = cardCount - 1;
  const top = closedCardOffset(0, anchorIndex, stripHeight, runSpacing);
  const bottom =
    last * stripHeight + closedCardOffset(last, anchorIndex, stripHeight, runSpacing) + cardHeight;
  return (top + bottom) / 2;
}
