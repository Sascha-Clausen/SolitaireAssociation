/**
 * The poses of the small card effects (`docs/game-rules.md` §5.6, §8 and §12.2). Every number to tune lives here.
 * Each pose starts and ends exactly at rest.
 */

/** A category card settling into its slot. */
export const SETTLE_MS = 220;
const SETTLE_FROM = 0.86;

/**
 * How a flying card ends: a placed category shrinks to where its settle starts, a word fades into
 * the slot it joins, and any other card stays as it is.
 */
export type FlightLanding = 'settle' | 'fade' | 'stay';

/** The share of the flight in which a landing shows. */
const LANDING_SHARE = 0.2;

export function flightPose(progress: number, landing: FlightLanding) {
  'worklet';
  const left = Math.min(1, (1 - progress) / LANDING_SHARE);
  return {
    opacity: landing === 'fade' ? left : 1,
    scale: landing === 'settle' ? SETTLE_FROM + (1 - SETTLE_FROM) * left : 1,
  };
}

/** One step of a word count counting up. */
export const COUNT_STEP_MS = 60;
/** The longest a completing category counts: half of the shortest completion animation. */
const COMPLETION_COUNT_MS = 150;

/** The step of a completing category that counts `words` up, so its full count is seen. */
export function completionStepMs(words: number): number {
  return Math.min(COUNT_STEP_MS, COMPLETION_COUNT_MS / Math.max(1, words - 1));
}

/** The scale at `progress` of a category card settling: it grows and never passes its size. */
export function settleScale(progress: number): number {
  'worklet';
  return SETTLE_FROM + (1 - SETTLE_FROM) * Math.min(1, Math.max(0, progress));
}

/** A refused card shakes to each side. */
export const SHAKE_MS = 280;
const SHAKE_POINTS = 4;
/** A refused lock rattles to each side. */
export const RATTLE_MS = 300;
const RATTLE_DEGREES = 8;
/** The ring that flashes on a slot that refused a word. */
export const FLASH_MS = 350;
/** Swings of a shake or rattle. */
const SWINGS = 3;

function swing(progress: number): number {
  'worklet';
  return progress >= 1 ? 0 : Math.sin(SWINGS * Math.PI * progress);
}

export function shakeOffset(progress: number): number {
  'worklet';
  return SHAKE_POINTS * swing(progress);
}

export function rattleAngle(progress: number): number {
  'worklet';
  return RATTLE_DEGREES * swing(progress);
}

export function flashOpacity(progress: number): number {
  'worklet';
  return progress >= 1 ? 0 : Math.sin(Math.PI * progress);
}

/** How far the selected card, and every card it would carry, lifts. */
export const CARD_LIFT = 5;
export const LIFT_MS = 120;

/** The moves badge pulses when few moves are left. */
export const MOVES_PULSE_MS = 250;
const MOVES_PULSE_PEAK = 1.15;

export function movesPulseScale(progress: number): number {
  'worklet';
  return 1 + (MOVES_PULSE_PEAK - 1) * flashOpacity(progress);
}
