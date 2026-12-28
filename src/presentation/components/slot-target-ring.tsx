import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { SELECTION_RING_WIDTH } from '../layout/card-layout';
import { useTheme } from '../themes';

export type SlotTargetRingProps = {
  /** The card radius of the slot it lies on. */
  readonly radius: number;
  readonly testID?: string;
};

const FADED_OPACITY = 0.35;
const FADE_MS = 550;

/**
 * The pulsing ring on a slot that Send back can empty (`docs/game-rules.md` §12.2). It fades
 * instead of scaling, because the foundation row clips what reaches past the card shadows.
 */
export function SlotTargetRing({ radius, testID }: SlotTargetRingProps) {
  const theme = useTheme();
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const fadeTo = (toValue: number) =>
      Animated.timing(opacity, {
        toValue,
        duration: FADE_MS,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([fadeTo(FADED_OPACITY), fadeTo(1)]));
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      pointerEvents="none"
      testID={testID}
      style={[
        StyleSheet.absoluteFill,
        styles.ring,
        { borderColor: theme.colors.categorySelection, borderRadius: radius, opacity },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  ring: {
    borderWidth: SELECTION_RING_WIDTH,
  },
});
