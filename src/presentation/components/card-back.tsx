import {
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { textures } from '../textures';
import { cardRadius, colors, shadows } from '../theme';

export type CardBackProps = {
  readonly width: number;
  readonly height: number;
  readonly testID?: string;
};

/**
 * The blueberry card back: tiled polka dots inside a cream rim, with a honey star in the middle.
 * The dots are one repeated image, so a column of backs stays cheap to draw.
 */
export function CardBack({ width, height, testID }: CardBackProps) {
  const radius = cardRadius(width);
  const rim = Math.max(2, Math.round(width * 0.035));
  const star = Math.max(10, Math.round(width * 0.32));

  return (
    <View
      testID={testID}
      style={[styles.card, shadows.card, { width, height, borderRadius: radius, borderWidth: rim }]}
    >
      <ImageBackground
        source={textures.cardBackDots}
        resizeMode="repeat"
        imageStyle={{ borderRadius: radius - rim }}
        style={styles.dots}
      >
        <Text
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={[styles.star, { fontSize: star, lineHeight: Math.round(star * 1.15) }]}
        >
          ★
        </Text>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.blueberry,
    borderColor: colors.paper,
  },
  dots: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  star: {
    color: colors.honey,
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
