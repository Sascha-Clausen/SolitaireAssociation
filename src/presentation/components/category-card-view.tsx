import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { CARD_LABEL_MIN_SCALE, fitCardLabel } from '../layout/card-label';
import { SELECTED_CARD_BORDER, categoryCardFontSize } from '../layout/card-layout';
import type { WordCount } from '../selectors/game-view-model';
import { cardRadius, useTheme, useThemedStyles, type Theme } from '../themes';
import { FaceDownCardView } from './card-back';
import { CardTopStrip } from './card-top-strip';
import { WordCountBadge } from './word-count-badge';

export type CategoryCardViewProps = {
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
  /** The `current / total` pill, drawn only while the full face shows. */
  readonly wordCount?: WordCount | null;
  /** A new value pops the word-count pill (`docs/game-rules.md` §8.2). */
  readonly wordCountPopKey?: number | null;
};

/**
 * A yellow category card. The small "CATEGORY" kicker keeps category cards distinguishable
 * from word cards even at 7-column sizes. A face-down category card renders the shared card back,
 * so a buried category stays hidden until it flips face-up.
 */
export function CategoryCardView({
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
  wordCount,
  wordCountPopKey,
}: CategoryCardViewProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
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

  const radius = cardRadius(width, theme);
  const baseFontSize = categoryCardFontSize(width);
  const fitted = fitCardLabel(label, width, baseFontSize, theme.cardLabelWidths.category);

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
        theme.shadows.card,
        {
          width,
          height,
          borderRadius: radius,
          borderColor: selected ? theme.colors.selection : theme.colors.categoryCardBorder,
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
          fontWeight="700"
          cardTestID={testID}
        />
      )}
      <View style={[styles.content, wordCount ? styles.contentAboveCount : null]}>
        {labelHidden || topStripHeight !== undefined ? null : (
          <>
            <Text
              style={[styles.kicker, { fontSize: Math.max(6, Math.round(baseFontSize * 0.55)) }]}
            >
              CATEGORY
            </Text>
            <Text
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={CARD_LABEL_MIN_SCALE}
              style={[styles.label, { fontSize: fitted.fontSize }]}
            >
              {fitted.text}
            </Text>
          </>
        )}
      </View>
      {wordCount && !labelHidden && topStripHeight === undefined ? (
        <WordCountBadge
          wordCount={wordCount}
          popKey={wordCountPopKey}
          testID={testID ? `${testID}-word-count` : undefined}
        />
      ) : null}
    </Pressable>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.colors.categoryCard,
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
    contentAboveCount: {
      paddingBottom: 12,
    },
    kicker: {
      color: theme.colors.categoryKicker,
      ...theme.fonts.bold,
      letterSpacing: 1,
    },
    label: {
      color: theme.colors.categoryText,
      ...theme.fonts.bold,
      textAlign: 'center',
    },
  });
