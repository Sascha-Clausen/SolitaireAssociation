import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { usePlayOnChange } from '../hooks/use-play-on-change';
import { RATTLE_MS, rattleAngle } from '../layout/card-motion-pose';
import { largeCardScale } from '../layout/card-layout';
import { LOCK_SHAPES } from '../layout/lock-mark';
import { cardRadius, useTheme, useThemedStyles, type Theme } from '../themes';
import type { LockMark, WordCount } from '../selectors/game-view-model';
import { SymbolIcon } from '../icons/symbol-icon';
import { useCardShadow } from './card-shadow-context';
import { WordCountBadge } from './word-count-badge';

export type LockedCardViewProps = {
  readonly lockMark: LockMark;
  /** The keys collected so far and the total, shown in the pill at the bottom. */
  readonly keyCount: WordCount | null;
  readonly width: number;
  readonly height: number;
  readonly onPress?: () => void;
  readonly testID?: string;
  readonly style?: StyleProp<ViewStyle>;
  /** A new non-null value rattles the lock. */
  readonly rattleKey?: number | null;
};

/**
 * A locked lock on top of its column (`docs/game-rules.md` §13): a dark slate card with a large
 * lock in the lock's color, its shape, and a `collected / total` pill. It hides the word, and a
 * tap shows a hint instead of selecting it.
 */
export function LockedCardView({
  lockMark,
  keyCount,
  width,
  height,
  onPress,
  testID,
  style,
  rattleKey = null,
}: LockedCardViewProps) {
  const theme = useTheme();
  const shadow = useCardShadow('card');
  const styles = useThemedStyles(makeStyles);
  const color = theme.locks[lockMark.color];
  const iconSize = Math.round(width * 0.5);
  const rattle = usePlayOnChange(rattleKey, RATTLE_MS);
  const rattleStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rattleAngle(rattle.get())}deg` }],
  }));

  return (
    <Pressable
      testID={testID}
      disabled={!onPress}
      onPress={onPress}
      style={[
        styles.card,
        shadow,
        { width, height, borderRadius: cardRadius(width, theme) },
        style,
      ]}
    >
      <View style={[styles.content, { paddingBottom: Math.round(12 * largeCardScale(width)) }]}>
        <Animated.View testID={testID ? `${testID}-lock` : undefined} style={rattleStyle}>
          <SymbolIcon
            android="lock"
            ios="lock.fill"
            size={iconSize}
            color={color}
            fallback={<Text style={{ color, fontSize: iconSize * 0.8 }}>🔒</Text>}
          />
        </Animated.View>
        <Text style={[styles.shape, { color, fontSize: Math.round(iconSize * 0.6) }]}>
          {LOCK_SHAPES[lockMark.color]}
        </Text>
      </View>
      {keyCount ? (
        <WordCountBadge
          wordCount={keyCount}
          cardWidth={width}
          popKey={keyCount.current}
          tone="lock"
          testID={testID ? `${testID}-key-count` : undefined}
        />
      ) : null}
    </Pressable>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.colors.lockedCard,
      borderWidth: 1.5,
      borderColor: theme.colors.lockedCardBorder,
    },
    content: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
    },
    shape: {
      ...theme.fonts.bold,
    },
  });
