import { Animated, StyleSheet, Text } from 'react-native';
import { usePulse } from './foundation-motion/slot-animation';
import type { WordCount } from '../selectors/game-view-model';
import { strings } from '../strings';
import { spacing } from '../theme';
import { useThemedStyles, type Theme } from '../themes';

export type WordCountBadgeProps = {
  readonly wordCount: WordCount;
  readonly testID?: string;
  /** A new value pops the pill to 1.3× and back (`docs/game-rules.md` §8.2). */
  readonly popKey?: number | null;
};

/**
 * The gold `current / total` pill at the bottom of a category card, in a foundation slot or on
 * the board. A screen reader reads the count through the card's own label.
 */
export function WordCountBadge({ wordCount, testID, popKey = null }: WordCountBadgeProps) {
  const styles = useThemedStyles(makeStyles);
  const progress = usePulse(popKey, 300);
  const scale = progress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1.3, 1] });
  return (
    <Animated.View
      testID={testID}
      pointerEvents="none"
      style={[styles.badge, { transform: [{ scale }] }]}
    >
      <Text style={styles.text}>{strings.game.wordCount(wordCount.current, wordCount.total)}</Text>
    </Animated.View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    badge: {
      position: 'absolute',
      bottom: spacing.xs,
      alignSelf: 'center',
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.wordCountPill,
      paddingHorizontal: spacing.sm,
      paddingVertical: 1,
    },
    text: {
      color: theme.colors.wordCountText,
      fontSize: 9,
      ...theme.fonts.bold,
    },
  });
