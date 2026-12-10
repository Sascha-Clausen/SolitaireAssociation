import { Animated, StyleSheet } from 'react-native';
import { colors } from '../../theme';
import { type SlotAnimationProps, usePulse } from './slot-animation';

const DIP_MS = 300;
const GLOW_MS = 400;

/**
 * The Word joins category animation (`docs/game-rules.md` §8.2) around a foundation slot's
 * category card. `dip` dips the card to 75% and back; `glow` flashes a gold ring on its edge.
 * Both stay inside the slot, so the foundation row clips nothing.
 */
export function Pulse({
  playKey,
  style,
  radius,
  playOnMount,
  onDone,
  children,
}: SlotAnimationProps) {
  const progress = usePulse(playKey, style === 'glow' ? GLOW_MS : DIP_MS, { playOnMount, onDone });

  if (style === 'glow') {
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

  const scale = progress.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 0.75, 1] });
  return (
    <Animated.View testID="foundation-pulse" style={{ transform: [{ scale }] }}>
      {children}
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
