/** The flights of cards across the board (`docs/game-rules.md` §5.6). Every number to tune lives here. */

/** A tapped move, an undo or Send back. */
export const FLIGHT_MS = 200;
/** Each card of a recycle, and of its undo. */
export const RECYCLE_FLIGHT_MS = 260;
/** Between the cards of a recycle. */
export const RECYCLE_STAGGER_MS = 40;
/** The longest a flight stays if its animation never reports back. */
export const FLIGHT_HOLD_MAX_MS = 1000;
/** A card turning over when it is uncovered, and back on an undo. */
export const CARD_FLIP_MS = 220;
/** The share of a flight into a slot during which the cards fade out. */
export const SLOT_FADE_SHARE = 0.2;
