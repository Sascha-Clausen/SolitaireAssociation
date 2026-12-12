import { Animated, StyleSheet, Text, View } from 'react-native';
import { usePulse } from '../hooks/use-pulse';
import type { WordCount } from '../selectors/game-view-model';
import { strings } from '../strings';
import { colors, fonts } from '../theme';

export type WordCountBadgeProps = {
  readonly wordCount: WordCount;
  /** The card width; the bar and the count scale with it. */
  readonly cardWidth: number;
  readonly testID?: string;
  /** A new value pops the count to 1.3× and back (`docs/game-rules.md` §8.2). */
  readonly popKey?: number | null;
};

/** How much of the bar is filled, as a percentage string, for `current / total`. */
export function wordCountFill({ current, total }: WordCount): `${number}%` {
  const share = total > 0 ? Math.min(1, Math.max(0, current / total)) : 0;
  return `${Math.round(share * 100)}%`;
}

/**
 * The progress bar and `current / total` count at the bottom of a category card, in a foundation
 * slot or on the board. VoiceOver reads the count through the card's own label.
 */
export function WordCountBadge({
  wordCount,
  cardWidth,
  testID,
  popKey = null,
}: WordCountBadgeProps) {
  const progress = usePulse(popKey, 300);
  const scale = progress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1.3, 1] });
  const inset = Math.max(4, Math.round(cardWidth * 0.11));
  const barHeight = Math.max(4, Math.round(cardWidth * 0.07));
  const fontSize = Math.max(9, Math.round(cardWidth * 0.15));
  return (
    <View
      testID={testID}
      pointerEvents="none"
      style={[styles.container, { left: inset, right: inset, bottom: Math.round(inset * 0.9) }]}
    >
      <View style={[styles.track, { height: barHeight, borderRadius: barHeight / 2 }]}>
        <View
          testID={testID ? `${testID}-fill` : undefined}
          style={[styles.fill, { width: wordCountFill(wordCount), borderRadius: barHeight / 2 }]}
        />
      </View>
      <Animated.View style={{ transform: [{ scale }] }}>
        <Text style={[styles.text, { fontSize, lineHeight: Math.round(fontSize * 1.2) }]}>
          {strings.game.wordCount(wordCount.current, wordCount.total)}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    alignItems: 'stretch',
    gap: 3,
  },
  track: {
    overflow: 'hidden',
    backgroundColor: 'rgba(74, 52, 16, 0.18)',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.cocoa,
  },
  text: {
    color: colors.cocoa,
    fontFamily: fonts.label,
    textAlign: 'center',
  },
});
