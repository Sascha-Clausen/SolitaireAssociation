import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radii, shadows } from '../theme';

export type CategoryCardViewProps = {
  readonly label: string;
  readonly width: number;
  readonly height: number;
  readonly selected?: boolean;
  readonly disabled?: boolean;
  readonly onPress?: () => void;
  readonly testID?: string;
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
  readonly style?: StyleProp<ViewStyle>;
};

/**
 * A yellow category card. The small "CATEGORY" kicker keeps category cards distinguishable
 * from word cards even at 7-column sizes.
 */
export function CategoryCardView({
  label,
  width,
  height,
  selected = false,
  disabled = false,
  onPress,
  testID,
  accessibilityLabel,
  accessibilityHint,
  style,
}: CategoryCardViewProps) {
  const radius = Math.max(radii.sm, Math.round(width * 0.12));
  const fontSize = Math.max(9, Math.round(width / 4.8));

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
          borderColor: selected ? colors.gold : colors.categoryCardMuted,
          borderWidth: selected ? 3 : 1,
          zIndex: selected ? 1 : 0,
        },
        selected ? styles.selected : null,
        style,
      ]}
    >
      <View style={styles.content}>
        <Text style={[styles.kicker, { fontSize: Math.max(6, Math.round(fontSize * 0.55)) }]}>
          CATEGORY
        </Text>
        <Text
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          style={[styles.label, { fontSize }]}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.categoryCard,
  },
  selected: {
    transform: [{ scale: 1.04 }],
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    gap: 2,
  },
  kicker: {
    color: colors.textMuted,
    fontWeight: '700',
    letterSpacing: 1,
  },
  label: {
    color: colors.text,
    fontWeight: '700',
    textAlign: 'center',
  },
});
