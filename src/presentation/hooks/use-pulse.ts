import { useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';
import { useReducedMotion } from './use-reduced-motion';

/**
 * A 0 → 1 progress value that runs once each time `pulseKey` changes to a new non-null value.
 * It never runs on mount and never under Reduce Motion, so a remounted view does not replay an
old pulse, unless `playOnMount` is set for a view that mounts because of the event it shows (a card
 * that lands in a new column is a new view). A new key during a run restarts it from the start.
 */
export function usePulse(
  pulseKey: number | null,
  duration: number,
  playOnMount = false,
): Animated.Value {
  const reduceMotion = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(1));
  const lastKey = useRef(playOnMount ? null : pulseKey);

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
