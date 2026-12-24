/**
 * The end of a won level (`docs/game-rules.md` §12.2): the burst of cards and confetti, and the
 * star of the dialog. Every number to tune lives here.
 */

export const WIN_BURST_MS = 700;
export const STAR_POP_MS = 350;
const STAR_PEAK = 1.25;
/** The share of the star's pop it spends growing. */
const STAR_GROW = 0.65;
/** How far a piece falls by the end, on top of its own path. */
const FALL = 140;
/** The share of the burst after which the pieces fade out. */
const FADE_FROM = 0.7;

export type BurstPiece = {
  readonly kind: 'card' | 'confetti';
  /** Where it flies, in points from the slot, before it falls. */
  readonly dx: number;
  readonly dy: number;
  /** Full turns in degrees. */
  readonly spin: number;
  /** An index into the theme's burst colors. */
  readonly color: number;
};

/** A fixed table, so every burst looks alike and tests are stable. */
export const BURST_PIECES: readonly BurstPiece[] = Array.from({ length: 24 }, (_, index) => {
  const angle = (index / 24) * Math.PI * 2 + (index % 2) * 0.13;
  const distance = 70 + (index % 5) * 22;
  return {
    kind: index % 3 === 0 ? 'card' : 'confetti',
    dx: Math.round(Math.cos(angle) * distance),
    dy: Math.round(Math.sin(angle) * distance - 40),
    spin: (index % 2 === 0 ? 1 : -1) * (120 + (index % 4) * 90),
    color: index % 4,
  };
});

export function burstPose(progress: number, piece: BurstPiece) {
  'worklet';
  return {
    translateX: piece.dx * progress,
    translateY: piece.dy * progress + FALL * progress * progress,
    rotate: piece.spin * progress,
    opacity: progress <= FADE_FROM ? 1 : (1 - progress) / (1 - FADE_FROM),
  };
}

export function starScale(progress: number): number {
  'worklet';
  if (progress >= 1) {
    return 1;
  }
  return progress < STAR_GROW
    ? (progress / STAR_GROW) * STAR_PEAK
    : STAR_PEAK - ((progress - STAR_GROW) / (1 - STAR_GROW)) * (STAR_PEAK - 1);
}
