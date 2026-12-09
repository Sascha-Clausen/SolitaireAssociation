import { StyleSheet, Text, View } from 'react-native';
import type { WordCount } from '../selectors/game-view-model';
import { strings } from '../strings';
import { colors, radii, spacing } from '../theme';

export type WordCountBadgeProps = {
  readonly wordCount: WordCount;
  readonly testID?: string;
};

/**
 * The gold `current / total` pill at the bottom of a category card, in a foundation slot or on
 * the board. VoiceOver reads the count through the card's own label.
 */
export function WordCountBadge({ wordCount, testID }: WordCountBadgeProps) {
  return (
    <View testID={testID} pointerEvents="none" style={styles.badge}>
      <Text style={styles.text}>{strings.game.wordCount(wordCount.current, wordCount.total)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    bottom: spacing.xs,
    alignSelf: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.gold,
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
  },
  text: {
    color: colors.text,
    fontSize: 9,
    fontWeight: '700',
  },
});
