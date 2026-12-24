import { useEffect, useRef } from 'react';
import { Easing, ReduceMotion, useSharedValue, withTiming } from 'react-native-reanimated';

/**
 * A 0 to 1 progress that runs once each time `playKey` changes to a new non-null value, never on
 * mount. It rests at 1.
 */
export function usePlayOnChange(playKey: number | null, durationMs: number) {
  const progress = useSharedValue(1);
  const lastKey = useRef(playKey);

  useEffect(() => {
    if (playKey === lastKey.current) {
      return;
    }
    lastKey.current = playKey;
    if (playKey === null) {
      return;
    }
    progress.set(0);
    // It always plays (ADR-0025).
    progress.set(
      withTiming(1, {
        duration: durationMs,
        easing: Easing.linear,
        reduceMotion: ReduceMotion.Never,
      }),
    );
  }, [playKey, durationMs, progress]);

  return progress;
}
