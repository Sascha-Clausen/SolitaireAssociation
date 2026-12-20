import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import {
  PAN_DURATION_MS,
  PAN_FRACTION,
  panOffset,
} from '@/presentation/navigation/screen-transition';
import { ThemeBackground } from './theme-background';

/**
 * The theme's background, drawn once behind every screen of the stack (ADR-0028). It is a third of
 * a screen wider than the screen and scrolls sideways by that third when `depth` changes, timed
 * like the stack's own slide, so the screens seem to pan across one landscape. Its art is
 * seamless across the extra width.
 */
export function PanningBackground({ depth }: { depth: number }) {
  const { width } = useWindowDimensions();
  const offset = useSharedValue(panOffset(depth, width));

  useEffect(() => {
    offset.value = withTiming(panOffset(depth, width), {
      duration: PAN_DURATION_MS,
      easing: Easing.inOut(Easing.sin),
    });
  }, [depth, width, offset]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  return (
    <Animated.View
      pointerEvents="none"
      testID="panning-background"
      style={[styles.pan, { width: width * (1 + PAN_FRACTION) }, style]}
    >
      <ThemeBackground />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pan: { position: 'absolute', top: 0, bottom: 0, left: 0 },
});
