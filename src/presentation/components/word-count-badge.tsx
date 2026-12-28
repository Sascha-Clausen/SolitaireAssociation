import { Animated, StyleSheet, Text } from 'react-native';
import { useCountUp, type CountUp } from '../hooks/use-count-up';
import { usePulse } from './foundation-motion/slot-animation';
import type { WordCount } from '../selectors/game-view-model';
import { useStrings } from '../i18n/strings-context';
import { cardLineInset, wordCountPillSize } from '../layout/card-layout';
import { spacing } from '../theme';
import { useThemedStyles, type Theme } from '../themes';

export type WordCountBadgeProps = {
  readonly wordCount: WordCount;
  /** The width of the card the pill sits on; a narrow card gets a smaller pill. */
  readonly cardWidth: number;
  readonly testID?: string;
  /** A new value pops the pill to 1.3× and back (`docs/game-rules.md` §8.2). */
  readonly popKey?: number | null;
  /** Shows `from` until a card lands, then steps up to the count. */
  readonly countUp?: CountUp | null;
  /** `lock` is the dark pill on a locked card; `category` is the category word count. */
  readonly tone?: 'category' | 'lock';
};

/**
 * The `current / total` pill at the bottom of a category card, in a foundation slot or on
 * the board.
 */
export function WordCountBadge({
  wordCount,
  cardWidth,
  testID,
  popKey = null,
  countUp = null,
  tone = 'category',
}: WordCountBadgeProps) {
  const strings = useStrings();
  const styles = useThemedStyles(makeStyles);
  const { fontSize, paddingHorizontal } = wordCountPillSize(cardWidth);
  const progress = usePulse(popKey, 300, { delayMs: countUp?.delayMs });
  const current = useCountUp(wordCount.current, countUp);
  const scale = progress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1.3, 1] });
  return (
    <Animated.View
      testID={testID}
      pointerEvents="none"
      style={[
        styles.badge,
        tone === 'lock' ? styles.lockBadge : null,
        // Above the fine line of a category card; a locked card has none.
        tone === 'category' ? { bottom: spacing.xs + cardLineInset(cardWidth) } : null,
        { paddingHorizontal, transform: [{ scale }] },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[styles.text, tone === 'lock' ? styles.lockText : null, { fontSize }]}
      >
        {strings.game.wordCount(current, wordCount.total)}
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
      ...theme.fonts.bold,
    },
  });
