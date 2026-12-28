import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import {
  CARD_LABEL_MIN_SCALE,
  fitCardLabel,
  fitStripLabel,
  stripLabelWidth,
  WORD_LABEL_MAX_LINES,
} from '../layout/card-label';
import { CARD_BORDER, cardLabelPadding, wordCardFontSize } from '../layout/card-layout';
import { cardRadius, useTheme, useThemedStyles, type Theme } from '../themes';
import type { LockMark } from '../selectors/game-view-model';
import { FaceDownCardView } from './card-back';
import { CardFaceLine } from './card-face-line';
import { useCardShadow } from './card-shadow-context';
import { useCardSplitScale } from './card-split-context';
import { CardTopStrip } from './card-top-strip';
import { SelectionRing } from './selection-ring';
import { CardLabelText, type CardWordTurn } from './word-turn-views';

export type WordCardViewProps = {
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
  /** Set while the word turns between its strip and its face; a strip is then drawn too. */
  readonly wordTurn?: CardWordTurn;
};

/**
 * A word card. Face-down cards render the shared card back instead of the word.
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
  style,
  labelHidden = false,
  topStripHeight,
  stripOpacity,
  lockMark = null,
  wordTurn,
}: WordCardViewProps) {
  const theme = useTheme();
  const shadow = useCardShadow('card');
  const splitScale = useCardSplitScale();
  const styles = useThemedStyles(makeStyles);
  const radius = cardRadius(width, theme);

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

  const fitted = fitCardLabel(
    label,
    width,
    wordCardFontSize(width),
    theme.cardLabelWidths.word,
    WORD_LABEL_MAX_LINES,
    splitScale,
  );

  return (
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
          borderColor: selected ? theme.colors.selection : theme.colors.cardFaceBorder,
          borderWidth: CARD_BORDER,
          zIndex: selected ? 1 : 0,
        },
        style,
      ]}
    >
      <CardFaceLine cardWidth={width} radius={radius} color={theme.colors.cardFaceLine} />
      {labelHidden || topStripHeight === undefined ? null : (
        <CardTopStrip
          label={label}
          height={topStripHeight}
          font={theme.fonts.medium}
          fontSize={fitStripLabel(
            label,
            stripLabelWidth(width),
            fitted.fontSize,
            theme.cardLabelWidths.word,
          )}
          cardTestID={testID}
          turn={wordTurn}
          opacity={stripOpacity}
        />
      )}
      <View style={[styles.content, { paddingHorizontal: cardLabelPadding(width) }]}>
        {labelHidden || (topStripHeight !== undefined && !wordTurn) ? null : (
          <CardLabelText
            turn={wordTurn}
            numberOfLines={WORD_LABEL_MAX_LINES}
            adjustsFontSizeToFit
            minimumFontScale={CARD_LABEL_MIN_SCALE}
            style={[styles.label, { fontSize: fitted.fontSize }]}
          >
            {fitted.text}
          </CardLabelText>
        )}
      </View>
      {selected ? (
        <SelectionRing
          radius={radius}
          color={theme.colors.selection}
          testID={testID ? `${testID}-selection` : undefined}
        />
      ) : null}
    </Pressable>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.colors.cardFace,
    },
    content: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    label: {
      color: theme.colors.cardText,
      ...theme.fonts.medium,
      textAlign: 'center',
    },
  });
