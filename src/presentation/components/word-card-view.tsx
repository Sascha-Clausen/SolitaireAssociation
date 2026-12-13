import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { CARD_LABEL_MIN_SCALE, fitCardLabel } from '../layout/card-label';
import { SELECTED_CARD_BORDER, wordCardFontSize } from '../layout/card-layout';
import { colors, radii, shadows } from '../theme';
import { FaceDownCardView } from './card-back';
import { CardTopStrip } from './card-top-strip';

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
  /** Writes the label on one line in a band this tall along the top, for a covered tableau card. */
  readonly topStripHeight?: number;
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
  topStripHeight,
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

  const fitted = fitCardLabel(label, width, wordCardFontSize(width));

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
          borderWidth: selected ? SELECTED_CARD_BORDER : 1,
          zIndex: selected ? 1 : 0,
        },
        selected ? styles.selected : null,
        style,
      ]}
    >
      {labelHidden || topStripHeight === undefined ? null : (
        <CardTopStrip
          label={label}
          cardWidth={width}
          height={topStripHeight}
          fontWeight="600"
          cardTestID={testID}
        />
      )}
      <View style={styles.content}>
        {labelHidden || topStripHeight !== undefined ? null : (
          <>
            <Text
              numberOfLines={3}
              adjustsFontSizeToFit
              minimumFontScale={CARD_LABEL_MIN_SCALE}
              style={[styles.label, { fontSize: fitted.fontSize }]}
            >
              {fitted.text}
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
