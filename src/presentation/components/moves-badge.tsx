import { StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useCountUp, type CountUp } from '../hooks/use-count-up';
import { usePlayOnChange } from '../hooks/use-play-on-change';
import { useStrings } from '../i18n/strings-context';
import { MOVES_PULSE_MS, movesPulseScale } from '../layout/card-motion-pose';
import { spacing } from '../theme';
import { useThemedStyles, type Theme } from '../themes';

export type MovesBadgeProps = {
  readonly movesRemaining: number;
  /** True while the level does not exist yet: the badge is blank, in its usual place. */
  readonly pending: boolean;
  /** A new value pulses the badge. */
  readonly pulseKey: number | null;
  /** Moves were granted: the number counts up to them. */
  readonly countUp: CountUp | null;
};

/** The remaining moves in the header (`docs/game-rules.md` §12.2). */
export function MovesBadge({ movesRemaining, pending, pulseKey, countUp }: MovesBadgeProps) {
  const strings = useStrings();
  const styles = useThemedStyles(makeStyles);
  const shown = useCountUp(movesRemaining, countUp);
  const lowMoves = movesRemaining <= 5;
  const pulse = usePlayOnChange(pulseKey, MOVES_PULSE_MS);
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: movesPulseScale(pulse.get()) }],
  }));

  return (
    <Animated.View
      testID="moves-pill"
      style={[
        styles.movesPill,
        lowMoves && !pending ? styles.movesPillLow : null,
        pending ? styles.blank : null,
        pulseStyle,
      ]}
    >
      <Text style={[styles.movesValue, lowMoves ? styles.movesValueLow : null]}>{shown}</Text>
      <Text style={[styles.movesLabel, lowMoves ? styles.movesLabelLow : null]}>
        {strings.game.movesLeft}
      </Text>
    </Animated.View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    blank: {
      opacity: 0,
    },
    movesPill: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.movesBadge,
      borderWidth: 2,
      borderColor: theme.colors.movesBadgeBorder,
      paddingHorizontal: spacing.md,
      paddingVertical: 3,
      minWidth: 64,
      ...theme.shadows.movesBadge,
    },
    movesPillLow: {
      backgroundColor: theme.colors.movesBadgeLow,
      borderColor: theme.colors.movesBadgeLowBorder,
      ...theme.shadows.movesBadgeLow,
    },
    movesValue: {
      color: theme.colors.movesBadgeText,
      fontSize: 18,
      lineHeight: 21,
      ...theme.fonts.heavy,
    },
    movesValueLow: {
      color: theme.colors.movesBadgeLowText,
    },
    movesLabel: {
      color: theme.colors.movesBadgeLabel,
      fontSize: 8,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
      ...theme.fonts.bold,
    },
    movesLabelLow: {
      color: theme.colors.movesBadgeLowLabel,
    },
  });
