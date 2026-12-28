import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import type { CountUp } from '../hooks/use-count-up';
import { useStrings } from '../i18n/strings-context';
import {
  CARD_LABEL_MIN_SCALE,
  CATEGORY_LABEL_MAX_LINES,
  fitCardLabel,
  fitStripLabel,
  stripLabelWidth,
} from '../layout/card-label';
import {
  CARD_BORDER,
  cardLabelPadding,
  cardLineInset,
  categoryCardFontSize,
  categoryKickerFontSize,
  largeCardScale,
} from '../layout/card-layout';
import type { LockMark, WordCount } from '../selectors/game-view-model';
import { cardRadius, useTheme, useThemedStyles, type Theme } from '../themes';
import { FaceDownCardView } from './card-back';
import { CardFaceLine } from './card-face-line';
import { useCardShadow } from './card-shadow-context';
import { useCardSplitScale } from './card-split-context';
import { CardTopStrip } from './card-top-strip';
import { SelectionRing } from './selection-ring';
import { WordCountBadge } from './word-count-badge';
import { CardLabelText, TurnFade, type CardWordTurn } from './word-turn-views';

export type CategoryCardViewProps = {
  readonly label: string;
  readonly width: number;
  readonly height: number;
  readonly faceUp?: boolean;
  readonly selected?: boolean;
  readonly disabled?: boolean;
  readonly onPress?: () => void;
  readonly testID?: string;
  readonly style?: StyleProp<ViewStyle>;
  /** Leaves the face blank, for a covered card whose word is drawn elsewhere. */
  readonly labelHidden?: boolean;
  /** Writes the label on one line in a band this tall along the top, for a covered tableau card. */
  readonly topStripHeight?: number;
  /** Fades the word in the strip. */
  readonly stripOpacity?: SharedValue<number>;
  /** The icon a face-down card shows when it is a buried lock or a key. */
  readonly lockMark?: LockMark | null;
  /** The `current / total` pill, drawn only while the full face shows. */
  readonly wordCount?: WordCount | null;
  /** A new value pops the word-count pill (`docs/game-rules.md` §8.2). */
  readonly wordCountPopKey?: number | null;
  /** The pill counts up (`docs/game-rules.md` §8.2). */
  readonly wordCountUp?: CountUp | null;
  /** A thin card edge behind the card, for saved words; drawn only while the full face shows. */
  readonly stackMark?: boolean;
  /** Set while the word of a waste card turns between its strip and its face. */
  readonly wordTurn?: CardWordTurn;
};

/**
 * A category card. A small "CATEGORY" kicker marks it on cards wide enough to write it
 * readably; narrower cards rely on the theme's category color and the word count. A face-down category card
 * renders the shared card back, so a buried category stays hidden until it flips face-up.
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
  style,
  labelHidden = false,
  topStripHeight,
  stripOpacity,
  lockMark = null,
  wordCount,
  wordCountPopKey,
  wordCountUp,
  stackMark = false,
  wordTurn,
}: CategoryCardViewProps) {
  const strings = useStrings();
  const theme = useTheme();
  const shadow = useCardShadow('categoryCard');
  const splitScale = useCardSplitScale();
  const styles = useThemedStyles(makeStyles);
  if (!faceUp) {
    return (
      <FaceDownCardView
        width={width}
        height={height}
        disabled={disabled}
        onPress={onPress}
        testID={testID}
        style={style}
        lockMark={lockMark}
      />
    );
  }

  const radius = cardRadius(width, theme);
  const baseFontSize = categoryCardFontSize(width);
  const kickerFontSize = categoryKickerFontSize(width);
  const fitted = fitCardLabel(
    label,
    width,
    baseFontSize,
    theme.cardLabelWidths.category,
    CATEGORY_LABEL_MAX_LINES,
    splitScale,
  );

  const card = (
    <Pressable
      testID={testID}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={[
        styles.card,
        shadow,
        {
          width,
          height,
          borderRadius: radius,
          borderColor: selected ? theme.colors.categorySelection : theme.colors.categoryCardBorder,
          borderWidth: CARD_BORDER,
          zIndex: selected ? 1 : 0,
        },
        style,
      ]}
    >
      <CardFaceLine cardWidth={width} radius={radius} color={theme.colors.categoryCardLine} />
      {labelHidden || topStripHeight === undefined ? null : (
        <CardTopStrip
          label={label}
          height={topStripHeight}
          font={theme.fonts.bold}
          fontSize={fitStripLabel(
            label,
            stripLabelWidth(width),
            fitted.fontSize,
            theme.cardLabelWidths.category,
          )}
          cardTestID={testID}
          opacity={stripOpacity}
        />
      )}
      <View
        style={[
          styles.content,
          wordCount
            ? { paddingBottom: Math.round(12 * largeCardScale(width)) + cardLineInset(width) }
            : null,
          { paddingHorizontal: cardLabelPadding(width) },
        ]}
      >
        {labelHidden || topStripHeight !== undefined ? null : (
          <>
            {kickerFontSize === null ? null : (
              <TurnFade progress={wordTurn?.progress}>
                <Text
                  numberOfLines={1}
                  allowFontScaling={false}
                  adjustsFontSizeToFit
                  style={[styles.kicker, { fontSize: kickerFontSize }]}
                >
                  {strings.board.categoryKicker}
                </Text>
              </TurnFade>
            )}
            <CardLabelText
              turn={wordTurn}
              numberOfLines={CATEGORY_LABEL_MAX_LINES}
              adjustsFontSizeToFit
              minimumFontScale={CARD_LABEL_MIN_SCALE}
              style={[styles.label, { fontSize: fitted.fontSize }]}
            >
              {fitted.text}
            </CardLabelText>
          </>
        )}
      </View>
      {wordCount && !labelHidden && topStripHeight === undefined ? (
        <TurnFade progress={wordTurn?.progress} style={StyleSheet.absoluteFill}>
          <WordCountBadge
            wordCount={wordCount}
            cardWidth={width}
            popKey={wordCountPopKey}
            countUp={wordCountUp}
            testID={testID ? `${testID}-word-count` : undefined}
          />
        </TurnFade>
      ) : null}
      {selected ? (
        <SelectionRing
          radius={radius}
          color={theme.colors.categorySelection}
          testID={testID ? `${testID}-selection` : undefined}
        />
      ) : null}
    </Pressable>
  );

  if (!stackMark || labelHidden || topStripHeight !== undefined) {
    return card;
  }

  return (
    // `style` also goes on the wrapper, so a hidden (dragged) card hides its edge too.
    <View style={[{ width, height }, style]}>
      <TurnFade progress={wordTurn?.progress} style={StyleSheet.absoluteFill}>
        <View
          testID={testID ? `${testID}-stack-mark` : undefined}
          pointerEvents="none"
          style={[styles.stackMark, { width, height, borderRadius: radius }]}
        />
      </TurnFade>
      {card}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.colors.categoryCard,
    },
    stackMark: {
      position: 'absolute',
      top: 3,
      left: 3,
      backgroundColor: theme.colors.categoryCard,
      borderWidth: 1,
      borderColor: theme.colors.categoryCardBorder,
    },
    content: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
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
