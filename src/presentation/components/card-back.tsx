import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { LockMark } from '../selectors/game-view-model';
import { cardRadius, useTheme, useThemedStyles, type Theme } from '../themes';
import { useCardShadow } from './card-shadow-context';
import { LockMarkView } from './lock-mark-view';

export type CardBackProps = {
  readonly width: number;
  readonly height: number;
  readonly testID?: string;
  /** A lock or key icon along the top strip, for a buried lock or key. */
  readonly lockMark?: LockMark | null;
};

/**
 * The patterned card back. It draws its pattern with plain views so it needs no asset and
 * scales cleanly to the small 7-column layout.
 */
export function CardBack({ width, height, testID, lockMark = null }: CardBackProps) {
  const theme = useTheme();
  const shadow = useCardShadow('cardBack');
  const styles = useThemedStyles(makeStyles);
  const radius = cardRadius(width, theme);
  const inset = Math.max(3, Math.round(width * 0.08));
  const diamond = Math.max(6, Math.round(width * 0.22));

  return (
    <View testID={testID} style={[styles.card, shadow, { width, height, borderRadius: radius }]}>
      <View
        style={[
          styles.innerBorder,
          {
            borderRadius: Math.max(theme.radii.sm, radius - 2),
            margin: inset,
          },
        ]}
      >
        <View
          style={{
            width: diamond,
            height: diamond,
            backgroundColor: theme.colors.cardBackPattern,
            transform: [{ rotate: '45deg' }],
            borderRadius: 2,
          }}
        />
      </View>
      {lockMark ? (
        <LockMarkView
          mark={lockMark}
          cardWidth={width}
          testID={testID ? `${testID}-lock-mark` : undefined}
        />
      ) : null}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.colors.cardBack,
      borderWidth: 1,
      borderColor: theme.colors.cardBackPattern,
    },
    innerBorder: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: theme.colors.cardBackPattern,
    },
  });

export type FaceDownCardViewProps = {
  readonly width: number;
  readonly height: number;
  readonly disabled?: boolean;
  readonly onPress?: () => void;
  readonly testID?: string;
  readonly style?: StyleProp<ViewStyle>;
  readonly lockMark?: LockMark | null;
};

/**
 * A face-down word or category card: the card back in a pressable slot, so the card keeps its
 * test ID but never shows its face.
 */
export function FaceDownCardView({
  width,
  height,
  disabled = false,
  onPress,
  testID,
  style,
  lockMark = null,
}: FaceDownCardViewProps) {
  return (
    <Pressable
      testID={testID}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={[{ width, height }, style]}
    >
      <CardBack
        width={width}
        height={height}
        testID={testID ? `${testID}-back` : undefined}
        lockMark={lockMark}
      />
    </Pressable>
  );
}
