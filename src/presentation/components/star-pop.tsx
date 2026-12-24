import { useEffect, type ReactNode } from 'react';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { STAR_POP_MS, starScale } from '../layout/win-burst-pose';

/** Its children pop from nothing when they appear. */
export function StarPop({ children }: { readonly children: ReactNode }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    // It always plays (ADR-0025).
    progress.set(
      withTiming(1, {
        duration: STAR_POP_MS,
        easing: Easing.linear,
        reduceMotion: ReduceMotion.Never,
      }),
    );
  }, [progress]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: starScale(progress.get()) }] }));
  return (
    <Animated.View testID="completion-star" style={style}>
      {children}
    </Animated.View>
  );
}
