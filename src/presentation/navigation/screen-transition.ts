/**
 * How screens change (`docs/game-rules.md` §12.8, ADR-0028). The pure parts live here so the root
 * layout stays a thin wrapper and tests need no navigator.
 */

/** How far the background scrolls per depth step, as a share of the screen width. */
export const PAN_FRACTION = 1 / 3;

/** The stack's slide time on Android (`config_mediumAnimTime`); the background matches it. */
export const PAN_DURATION_MS = 400;

/**
 * Where the background rests for a path: the start screen is depth 0, every other screen depth 1.
 * A replace at depth 1 (Generate, Next level, New level) leaves it where it is.
 */
export function backgroundDepth(pathname: string): 0 | 1 {
  return pathname === '/' || pathname === '' ? 0 : 1;
}

/** The background's horizontal offset in a screen this wide: left by one step per depth. */
export function panOffset(depth: number, screenWidth: number): number {
  return -depth * screenWidth * PAN_FRACTION;
}

/**
 * Set on a game that replaced another game (Next level, New level) until it has appeared. Such a
 * game keeps the stack's default animation instead of sliding in.
 */
export const REPLACED_PARAM = 'replaced';

export type GameAnimation = 'slide_from_right' | 'default';

/** The stack animation of a game screen, from its route parameters. */
export function gameAnimation(params: object | undefined): GameAnimation {
  const replaced = (params as Record<string, unknown> | undefined)?.[REPLACED_PARAM];
  return replaced ? 'default' : 'slide_from_right';
}
