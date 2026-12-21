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
