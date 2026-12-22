/**
 * The geometry of a dragged run that closes around one of its cards. A run is ordered bottom to
 * top: index 0 is the lowest card, drawn highest; the last is the front card.
 */
import { stackCardStep } from './card-layout';

/** How long a run takes to close when it is picked up, or to spread after a drop. */
export const RUN_FOLD_MS = 150;

export function closedCardStep(cardWidth: number, runSpacing: number): number {
  return Math.round(stackCardStep(cardWidth) * runSpacing);
}

/** Cards before the anchor move down (positive), cards after it move up (negative). */
export function closedCardOffset(
  index: number,
  anchorIndex: number,
  cardWidth: number,
  runSpacing: number,
): number {
  const closing = stackCardStep(cardWidth) - closedCardStep(cardWidth, runSpacing);
  return closing === 0 ? 0 : (anchorIndex - index) * closing;
}

/** The centre of the closed run, measured from the top of the open run. */
export function closedRunCenterY(
  cardCount: number,
  anchorIndex: number,
  cardWidth: number,
  cardHeight: number,
  runSpacing: number,
): number {
  const last = cardCount - 1;
  const top = closedCardOffset(0, anchorIndex, cardWidth, runSpacing);
  const bottom =
    last * stackCardStep(cardWidth) +
    closedCardOffset(last, anchorIndex, cardWidth, runSpacing) +
    cardHeight;
  return (top + bottom) / 2;
}
