import type { ReactNode } from 'react';
import { Animated, StyleSheet } from 'react-native';
import type { JoinAnimation } from '@/presentation/options/presentation-options';
import { useThemedStyles, type Theme } from '../themes';

export type LandedCardPulseProps = {
  /** The column's pulse progress, 0 → 1 (`usePulse`); shared by every card of the landed run. */
  readonly progress: Animated.Value;
  readonly joinAnimation: JoinAnimation;
  /** True for a card that just landed; every other card renders its children untouched. */
  readonly active: boolean;
  /** The card's centre above (negative) or below (positive) the landed run's centre, in points. */
  readonly runOffset: number;
  /** The card's corner radius, so the glow ring follows its edge. */
  readonly radius: number;
  readonly children: ReactNode;
};

const DIP_SCALE = 0.92;
const GLOW_PEAK = 0.7;

/**
 * The smaller Word joins category animation (`docs/game-rules.md` §6.2) on a card that landed on a
 * tableau column. `dip` scales the card to 92% about the centre of the whole landed run, so a stack
 * dips as one piece; `glow` flashes a thin gold ring on its edge. The wrapper stays in place when
 * the pulse ends, so the card never remounts.
 */
export function LandedCardPulse({
  progress,
  joinAnimation,
  active,
  runOffset,
  radius,
  children,
}: LandedCardPulseProps) {
  const styles = useThemedStyles(makeStyles);
  if (!active) {
    return <Animated.View>{children}</Animated.View>;
  }

  if (joinAnimation === 'glow') {
    const opacity = progress.interpolate({
      inputRange: [0, 0.25, 1],
      outputRange: [0, GLOW_PEAK, 0],
    });
    return (
      <Animated.View>
        {children}
        <Animated.View
          testID="landed-pulse-glow"
          pointerEvents="none"
          style={[styles.glow, { borderRadius: radius, opacity }]}
        />
      </Animated.View>
    );
  }

  const inputRange = [0, 0.3, 1];
  const scale = progress.interpolate({ inputRange, outputRange: [1, DIP_SCALE, 1] });
  const translateY = progress.interpolate({
    inputRange,
    outputRange: [0, (DIP_SCALE - 1) * runOffset, 0],
  });
  return (
    <Animated.View testID="landed-pulse" style={{ transform: [{ translateY }, { scale }] }}>
      {children}
    </Animated.View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    glow: {
      ...StyleSheet.absoluteFill,
      borderWidth: 1.5,
      borderColor: theme.colors.landedGlow,
    },
  });
