import type { ComponentType } from 'react';
import { Pulse } from './pulse';
import type { SlotAnimationProps } from './slot-animation';

export type { SlotAnimationProps } from './slot-animation';

/**
 * Which animation a foundation slot's category card plays, per event (`docs/ui.md` §3). Swap an
 * entry here to change what plays; a new animation is a new file in this folder with the same
 * props.
 *
 * - `join`: a word joins a category that stays open (`docs/game-rules.md` §8.2).
 * - `complete`: the last word completes the category; the card leaves when it ends (§8.3).
 */
export const FOUNDATION_MOTION = {
  join: Pulse,
  complete: Pulse,
} as const satisfies Record<string, ComponentType<SlotAnimationProps>>;
