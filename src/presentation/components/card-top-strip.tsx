import { StyleSheet, Text, View } from 'react-native';
import { wordCardFontSize } from '../layout/card-layout';
import { useThemedStyles, type Theme } from '../themes';

export type CardTopStripProps = {
  readonly label: string;
  readonly cardWidth: number;
  readonly height: number;
  readonly fontWeight: '600' | '700';
  /** The card's test ID; the strip appends `-strip`. */
  readonly cardTestID?: string;
};

/**
 * The label of a covered tableau card, on one line in the band along the top of the face that
 * the card above leaves showing. A long word shrinks to 80%, then ends in an ellipsis.
 */
export function CardTopStrip({
  label,
  cardWidth,
  height,
  fontWeight,
  cardTestID,
}: CardTopStripProps) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      testID={cardTestID ? `${cardTestID}-strip` : undefined}
      style={[styles.strip, { height }]}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        ellipsizeMode="tail"
        style={[styles.label, { fontSize: wordCardFontSize(cardWidth), fontWeight }]}
      >
        {label}
      </Text>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    strip: {
      alignSelf: 'stretch',
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    label: {
      color: theme.colors.cardText,
      textAlign: 'center',
    },
  });
