import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { usePlayOnChange } from '../hooks/use-play-on-change';
import { FLASH_MS, flashOpacity } from '../layout/card-motion-pose';
import { SELECTION_RING_WIDTH } from '../layout/card-layout';
import { useTheme } from '../themes';

export type SlotFlashProps = {
  /** A new non-null key flashes the ring. */
  readonly playKey: number | null;
  readonly radius: number;
  readonly testID?: string;
};

/** A red ring that flashes on a slot that refused a word (`docs/game-rules.md` §8.2). */
export function SlotFlash({ playKey, radius, testID }: SlotFlashProps) {
  const theme = useTheme();
  const progress = usePlayOnChange(playKey, FLASH_MS);
  const style = useAnimatedStyle(() => ({ opacity: flashOpacity(progress.get()) }));
  return (
    <Animated.View
      testID={testID}
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        styles.ring,
        { borderColor: theme.colors.danger, borderRadius: radius },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  ring: {
    borderWidth: SELECTION_RING_WIDTH,
  },
});
