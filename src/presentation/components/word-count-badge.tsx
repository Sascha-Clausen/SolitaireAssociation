import { Animated, StyleSheet, Text } from 'react-native';
import { usePulse } from './foundation-motion/slot-animation';
import type { WordCount } from '../selectors/game-view-model';
import { useStrings } from '../i18n/strings-context';
import { spacing } from '../theme';
import { useThemedStyles, type Theme } from '../themes';

export type WordCountBadgeProps = {
  readonly wordCount: WordCount;
  readonly testID?: string;
  /** A new value pops the pill to 1.3× and back (`docs/game-rules.md` §8.2). */
  readonly popKey?: number | null;
  /** `lock` is the dark pill on a locked card; `category` is the category word count. */
  readonly tone?: 'category' | 'lock';
};

/**
 * The `current / total` pill at the bottom of a category card, in a foundation slot or on
 * the board.
 */
export function WordCountBadge({
  wordCount,
  testID,
  popKey = null,
  tone = 'category',
}: WordCountBadgeProps) {
  const strings = useStrings();
  const styles = useThemedStyles(makeStyles);
  const progress = usePulse(popKey, 300);
  const scale = progress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1.3, 1] });
  return (
    <Animated.View
      testID={testID}
      pointerEvents="none"
      style={[styles.badge, tone === 'lock' ? styles.lockBadge : null, { transform: [{ scale }] }]}
    >
      <Text style={[styles.text, tone === 'lock' ? styles.lockText : null]}>
        {strings.game.wordCount(wordCount.current, wordCount.total)}
      </Text>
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
    lockBadge: {
      backgroundColor: theme.colors.lockPill,
    },
    lockText: {
      color: theme.colors.lockPillText,
    },
    text: {
      color: theme.colors.wordCountText,
      fontSize: 9,
      ...theme.fonts.bold,
    },
  });
