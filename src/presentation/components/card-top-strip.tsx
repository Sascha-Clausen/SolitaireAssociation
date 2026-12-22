import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import { STRIP_LABEL_MIN_SCALE, STRIP_LABEL_PADDING } from '../layout/card-label';
import { useThemedStyles, type Theme } from '../themes';
import { TurningStrip, type CardWordTurn } from './word-turn-views';

export type CardTopStripProps = {
  readonly label: string;
  readonly height: number;
  /** The font of the card's centred label. */
  readonly font: TextStyle;
  /** The size the centred label is drawn at, so the strip never shows a larger word. */
  readonly fontSize: number;
  /** The card's test ID; the strip appends `-strip`. */
  readonly cardTestID?: string;
  /** Set while the word slides between the card centre and this strip. */
  readonly turn?: CardWordTurn;
};

/**
 * The label of a covered tableau card, on one line in the band along the top of the face that
 * the card above leaves showing. It keeps the font and size of the centred label; a word too long
 * for one line shrinks to 80% of that size, then ends in an ellipsis.
 */
export function CardTopStrip({
  label,
  height,
  font,
  fontSize,
  cardTestID,
  turn,
}: CardTopStripProps) {
  const styles = useThemedStyles(makeStyles);
  const testID = cardTestID ? `${cardTestID}-strip` : undefined;
  const word = (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={STRIP_LABEL_MIN_SCALE}
      ellipsizeMode="tail"
      style={[styles.label, font, { fontSize }]}
    >
      {label}
    </Text>
  );
  if (turn) {
    // Out of the layout, so the centred word beside it stays in the middle of the face.
    return (
      <TurningStrip testID={testID} style={[styles.strip, styles.floating, { height }]} turn={turn}>
        {word}
      </TurningStrip>
    );
  }
  return (
    <View testID={testID} style={[styles.strip, { height }]}>
      {word}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    strip: {
      alignSelf: 'stretch',
      justifyContent: 'center',
      paddingHorizontal: STRIP_LABEL_PADDING,
    },
    floating: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
    },
    label: {
      color: theme.colors.cardText,
      textAlign: 'center',
    },
  });
