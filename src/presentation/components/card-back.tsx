import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { cardRadius, useTheme, useThemedStyles, type Theme } from '../themes';

export type CardBackProps = {
  readonly width: number;
  readonly height: number;
  readonly testID?: string;
};

/**
 * The blue patterned card back. It draws its pattern with plain views so it needs no asset and
 * scales cleanly to the small 7-column layout.
 */
export function CardBack({ width, height, testID }: CardBackProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const radius = cardRadius(width, theme);
  const inset = Math.max(3, Math.round(width * 0.08));
  const diamond = Math.max(6, Math.round(width * 0.22));

  return (
    <View
      testID={testID}
      style={[styles.card, theme.shadows.card, { width, height, borderRadius: radius }]}
    >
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
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
  readonly style?: StyleProp<ViewStyle>;
};

/**
 * A face-down word or category card: the card back in a pressable slot, so the card keeps its
 * test ID and accessibility label but never shows its face.
 */
export function FaceDownCardView({
  width,
  height,
  disabled = false,
  onPress,
  testID,
  accessibilityLabel,
  accessibilityHint,
  style,
}: FaceDownCardViewProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={[{ width, height }, style]}
    >
      <CardBack width={width} height={height} />
    </Pressable>
  );
}
