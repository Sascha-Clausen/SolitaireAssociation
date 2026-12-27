import type { LockColor } from '@/domain/entities/lock';
import { tableauStripHeight } from './card-layout';

/**
 * The shape that goes with each lock color, so a color is never the only cue
 * (`docs/game-rules.md` §13): a circle, a triangle, a square and a diamond.
 */
export const LOCK_SHAPES: Readonly<Record<LockColor, string>> = {
  red: '●',
  orange: '▲',
  violet: '■',
  white: '◆',
};

/** The icon size on the strip of a face-down card: the strip, less a small margin. */
export function lockMarkIconSize(cardWidth: number): number {
  return Math.max(10, tableauStripHeight(cardWidth) - 6);
}

type Box = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

/**
 * Where a flying key lands on its lock: the middle of a lock on top of its column, or the mark on
 * the strip of a buried lock, the only part of it that shows, `stripHeight` points tall.
 */
export function keyLandingPoint(
  lockRect: Box,
  buried: boolean,
  stripHeight: number,
): { x: number; y: number } {
  return {
    x: lockRect.x + lockRect.width / 2,
    y: lockRect.y + (buried ? stripHeight / 2 : lockRect.height / 2),
  };
}
