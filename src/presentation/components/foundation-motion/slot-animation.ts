import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';

/** The props every foundation slot animation takes (`docs/ui.md` §3). */
export type SlotAnimationProps = {
  /** A new non-null key plays the animation. */
  readonly playKey: number | null;
  /** The category card's corner radius, so an edge effect follows it. */
  readonly radius: number;
  /** Play once on mount as well (the completion animation is mounted to play). */
  readonly playOnMount?: boolean;
  /** Called once when a run ends, so the caller can move on (`docs/game-rules.md` §8.3). */
  readonly onDone?: () => void;
  /** The category card. */
  readonly children: ReactNode;
};

export type PulseOptions = {
  readonly playOnMount?: boolean;
  readonly onDone?: () => void;
};

/**
 * A 0 → 1 progress value that runs once each time `pulseKey` changes to a new non-null value.
 * By default it never runs on mount, so a remounted view does not replay an old pulse;
 * `playOnMount` also runs it for the key it mounts with. A new
 * key during a run restarts it from the start. `onDone` is called when a run finishes.
 */
export function usePulse(
  pulseKey: number | null,
  duration: number,
  { playOnMount = false, onDone }: PulseOptions = {},
): Animated.Value {
  const [progress] = useState(() => new Animated.Value(1));
  const lastKey = useRef<number | null | undefined>(playOnMount ? undefined : pulseKey);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (pulseKey === lastKey.current) {
      return;
    }
    lastKey.current = pulseKey;
    if (pulseKey === null) {
      return;
    }
    progress.stopAnimation();
    progress.setValue(0);
    Animated.timing(progress, { toValue: 1, duration, useNativeDriver: true }).start(
      ({ finished }) => {
        if (finished) {
          onDoneRef.current?.();
        }
      },
    );
  }, [pulseKey, progress, duration]);

  return progress;
}
