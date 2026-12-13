import type { ReactNode } from 'react';
import { Animated, StyleSheet } from 'react-native';
import type { JoinAnimation } from '@/application/options/app-options';
import { usePulse } from '../hooks/use-pulse';
import { colors } from '../theme';

export type FoundationPulseProps = {
  readonly pulseKey: number | null;
  readonly joinAnimation: JoinAnimation;
  /** The category card's corner radius, so the glow ring follows its edge. */
  readonly radius: number;
  /** `small` is the quieter tableau version: a shallower dip and a thinner, fainter ring. */
  readonly size?: 'full' | 'small';
  /** Plays when the view mounts with a key; for cards that mount because they landed. */
  readonly playOnMount?: boolean;
  readonly children: ReactNode;
};

const DIP_MS = 300;
const GLOW_MS = 400;
const SMALL_DIP_SCALE = 0.92;
const SMALL_GLOW_PEAK = 0.7;

/**
 * The Word joins category animation (`docs/game-rules.md` §8.2) around a foundation slot's
 * category card, or in its `small` size around the cards that landed on a tableau column. `dip` dips the card to 94% and back; `glow` flashes a gold ring on its edge.
 * Both stay inside the slot, so the foundation row clips nothing.
 */
export function FoundationPulse({
  pulseKey,
  joinAnimation,
  radius,
  size = 'full',
  playOnMount = false,
  children,
}: FoundationPulseProps) {
  const progress = usePulse(pulseKey, joinAnimation === 'glow' ? GLOW_MS : DIP_MS, playOnMount);

  if (joinAnimation === 'glow') {
    const peak = size === 'small' ? SMALL_GLOW_PEAK : 1;
    const opacity = progress.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, peak, 0] });
    return (
      <Animated.View testID="foundation-pulse">
        {children}
        <Animated.View
          testID="foundation-pulse-glow"
          pointerEvents="none"
          style={[
            styles.glow,
            size === 'small' && styles.glowSmall,
            { borderRadius: radius, opacity },
          ]}
        />
      </Animated.View>
    );
  }

  const scale = progress.interpolate({
    inputRange: [0, 0.3, 1],
    outputRange: [1, size === 'small' ? SMALL_DIP_SCALE : 0.75, 1],
  });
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
  glowSmall: {
    borderWidth: 1.5,
  },
});
