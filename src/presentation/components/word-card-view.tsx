import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radii, shadows } from '../theme';
import { FaceDownCardView } from './card-back';

export type WordCardViewProps = {
  readonly label: string;
  readonly width: number;
  readonly height: number;
  readonly faceUp?: boolean;
  readonly selected?: boolean;
  readonly disabled?: boolean;
  readonly onPress?: () => void;
  readonly testID?: string;
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
  readonly style?: StyleProp<ViewStyle>;
  /** Leaves the face blank, for a covered card whose word is drawn elsewhere. */
  readonly labelHidden?: boolean;
};

/**
 * A cream word card. Face-down cards render the shared card back instead of the word.
 */
export function WordCardView({
  label,
  width,
  height,
  faceUp = true,
  selected = false,
  disabled = false,
  onPress,
  testID,
  accessibilityLabel,
  accessibilityHint,
  style,
  labelHidden = false,
}: WordCardViewProps) {
  const radius = Math.max(radii.sm, Math.round(width * 0.12));

  if (!faceUp) {
    return (
      <FaceDownCardView
        width={width}
        height={height}
        disabled={disabled}
        onPress={onPress}
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        style={style}
      />
    );
  }

  const fontSize = Math.max(9, Math.round(width / 4.6));

  return (
    <Pressable
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected, disabled: disabled || !onPress }}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={[
        styles.card,
        shadows.card,
        {
          width,
          height,
          borderRadius: radius,
          borderColor: selected ? colors.gold : colors.cardFaceMuted,
          borderWidth: selected ? 3 : 1,
          zIndex: selected ? 1 : 0,
        },
        selected ? styles.selected : null,
        style,
      ]}
    >
      <View style={styles.content}>
        {labelHidden ? null : (
          <>
            <Text
              numberOfLines={3}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={[styles.label, { fontSize }]}
            >
              {label}
            </Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.cardFace,
  },
  selected: {
    transform: [{ scale: 1.04 }],
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  label: {
    color: colors.text,
    fontWeight: '600',
    textAlign: 'center',
  },
});
