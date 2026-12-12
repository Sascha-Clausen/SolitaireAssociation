import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { tableauStripHeight } from '../layout/card-layout';
import { cardRadius, colors, raisedEdge, shadows } from '../theme';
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
 * A cream paper word card. The word sits at the top, in the same band a covered card shows, with
 * a small star at the bottom of a full face. Face-down cards render the shared card back instead.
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

  const covered = topStripHeight !== undefined;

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
        raisedEdge(colors.paperShadow),
        {
          width,
          height,
          borderRadius: cardRadius(width),
          zIndex: selected ? 1 : 0,
        },
        selected ? styles.selected : null,
        style,
      ]}
    >
      {labelHidden ? null : (
        <CardTopStrip
          label={label}
          cardWidth={width}
          height={topStripHeight ?? tableauStripHeight(width)}
          kind="word"
          cardTestID={covered ? testID : undefined}
        />
      )}
      {labelHidden || covered ? null : (
        <View
          style={styles.footer}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
        >
          <Text
            accessibilityElementsHidden
            style={[styles.star, { fontSize: Math.max(9, Math.round(width * 0.2)) }]}
          >
            ★
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.paperEdge,
  },
  selected: {
    borderWidth: 3,
    borderColor: colors.selection,
    borderBottomColor: colors.selection,
    transform: [{ scale: 1.04 }],
  },
  footer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 6,
  },
  star: {
    color: colors.paperEdge,
  },
});
