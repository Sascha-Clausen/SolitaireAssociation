/**
 * The poses of the small card effects (`docs/game-rules.md` §13). Every number to tune lives here.
 * Each pose starts and ends exactly at rest.
 */

/** A category card settling into its slot. */
export const SETTLE_MS = 220;
const SETTLE_FROM = 0.86;

/** One step of a word count counting up. */
export const COUNT_STEP_MS = 60;

/** The scale at `progress` of a category card settling: it grows and never passes its size. */
export function settleScale(progress: number): number {
  'worklet';
  return SETTLE_FROM + (1 - SETTLE_FROM) * Math.min(1, Math.max(0, progress));
}
