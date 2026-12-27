import { useEffect, type ReactNode } from 'react';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { SETTLE_MS, settleScale } from '../../layout/card-motion-pose';

export type SettleProps = {
  /** A new non-null key plays it, also on mount. */
  readonly playKey: number | null;
  readonly delayMs?: number;
  readonly children: ReactNode;
};

/**
 * A category card that was just placed settles into its slot (`docs/game-rules.md` §8.1). It never
 * grows past the slot, so the foundation row clips nothing.
 */
export function Settle({ playKey, delayMs = 0, children }: SettleProps) {
  const progress = useSharedValue(playKey === null ? 1 : 0);

  useEffect(() => {
    if (playKey === null) {
      progress.set(1);
      return;
    }
    progress.set(0);
    // It always plays (ADR-0025).
    progress.set(
      withDelay(
        delayMs,
        withTiming(1, {
          duration: SETTLE_MS,
          easing: Easing.out(Easing.cubic),
          reduceMotion: ReduceMotion.Never,
        }),
        ReduceMotion.Never,
      ),
    );
  }, [playKey, delayMs, progress]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: settleScale(progress.get()) }] }));
  return (
    <Animated.View testID="foundation-settle" style={style}>
      {children}
    </Animated.View>
  );
}
