import { Animated, StyleSheet } from 'react-native';
import { colors } from '../../theme';
import { type SlotAnimationProps, usePulse } from './slot-animation';

export const DIP_MS = 300;
export const GLOW_MS = 400;

/**
 * Dip and pop (`docs/game-rules.md` §8.2): the category card dips to 75% and springs back. It
 * stays inside the slot, so the foundation row clips nothing.
 */
export function DipPulse({ playKey, playOnMount, delayMs, onDone, children }: SlotAnimationProps) {
  const progress = usePulse(playKey, DIP_MS, { playOnMount, delayMs, onDone });
  const scale = progress.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 0.75, 1] });
  return (
    <Animated.View testID="foundation-pulse" style={{ transform: [{ scale }] }}>
      {children}
    </Animated.View>
  );
}

/**
 * Gold glow (`docs/game-rules.md` §8.2): a gold ring flashes on the card's edge and fades. It
 * stays inside the slot, so the foundation row clips nothing.
 */
export function GlowPulse({
  playKey,
  radius,
  playOnMount,
  delayMs,
  onDone,
  children,
}: SlotAnimationProps) {
  const progress = usePulse(playKey, GLOW_MS, { playOnMount, delayMs, onDone });
  const opacity = progress.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 0] });
  return (
    <Animated.View testID="foundation-pulse">
      {children}
      <Animated.View
        testID="foundation-pulse-glow"
        pointerEvents="none"
        style={[styles.glow, { borderRadius: radius, opacity }]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  glow: {
    ...StyleSheet.absoluteFill,
    borderWidth: 3,
    borderColor: colors.gold,
  },
});
