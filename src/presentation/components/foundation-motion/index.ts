import type { ComponentType } from 'react';
import type { CompleteAnimation, JoinAnimation } from '@/presentation/options/presentation-options';
import { DipPulse, GlowPulse } from './pulse';
import type { SlotAnimationProps } from './slot-animation';

export type { SlotAnimationProps } from './slot-animation';

type SlotAnimation = ComponentType<SlotAnimationProps>;

/**
 * What a foundation slot's category card plays when a word joins a category that stays open,
 * per **Word joins category** choice (`docs/game-rules.md` §8.2).
 */
export const JOIN_ANIMATIONS: Readonly<Record<JoinAnimation, SlotAnimation>> = {
  dip: DipPulse,
  glow: GlowPulse,
};

/**
 * What a completed category card plays before it leaves, per **Category completes** choice
 * (`docs/game-rules.md` §8.3). It plays on mount and must call `onDone` when it ends. A new
 * completion animation is a new file in this folder, a new `CompleteAnimation` choice, and one
 * line here.
 */
export const COMPLETE_ANIMATIONS: Readonly<Record<CompleteAnimation, SlotAnimation>> = {
  dip: DipPulse,
  glow: GlowPulse,
};
