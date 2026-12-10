import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';
import type { JoinAnimation } from '@/application/options/app-options';
import { useReducedMotion } from '../../hooks/use-reduced-motion';

/** The props every foundation slot animation takes (`docs/ui.md` §3). */
export type SlotAnimationProps = {
  /** A new non-null key plays the animation. */
  readonly playKey: number | null;
  /** The Word joins category style (`docs/game-rules.md` §8.2). */
  readonly style: JoinAnimation;
  /** The category card's corner radius, so an edge effect follows it. */
  readonly radius: number;
  /** The category card. */
  readonly children: ReactNode;
};

/**
 * A 0 → 1 progress value that runs once each time `pulseKey` changes to a new non-null value.
 * It never runs on mount and never under Reduce Motion, so a remounted view does not replay an
 * old pulse. A new key during a run restarts it from the start.
 */
export function usePulse(pulseKey: number | null, duration: number): Animated.Value {
  const reduceMotion = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(1));
  const lastKey = useRef(pulseKey);

  useEffect(() => {
    if (pulseKey === lastKey.current) {
      return;
    }
    lastKey.current = pulseKey;
    if (pulseKey === null || reduceMotion) {
      return;
    }
    progress.stopAnimation();
    progress.setValue(0);
    Animated.timing(progress, { toValue: 1, duration, useNativeDriver: true }).start();
  }, [pulseKey, reduceMotion, progress, duration]);

  return progress;
}
