import { StyleSheet, Text, View } from 'react-native';
import { fitWordFontSize } from '../layout/card-layout';
import { colors, fonts } from '../theme';

export type CardTopStripProps = {
  readonly label: string;
  readonly cardWidth: number;
  readonly height: number;
  /** Words are written in Nunito on paper, category names in Fredoka on honey. */
  readonly kind: 'word' | 'category';
  /** The card's test ID; the strip appends `-strip`. */
  readonly cardTestID?: string;
};

/**
 * The label of a face-up card, on one line in the band along the top of its face. A covered
 * tableau card shows only this band, so every word in a column sits in the same spot and the
 * column reads like a list. The size comes from the word's length (`fitWordFontSize`); a word that
 * is still too wide shrinks further, and never wraps or breaks.
 */
export function CardTopStrip({ label, cardWidth, height, kind, cardTestID }: CardTopStripProps) {
  const fontSize = fitWordFontSize(label, cardWidth);
  return (
    <View
      testID={cardTestID ? `${cardTestID}-strip` : undefined}
      style={[styles.strip, { height }]}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        ellipsizeMode="tail"
        style={[
          styles.label,
          kind === 'category' ? styles.category : styles.word,
          { fontSize, lineHeight: Math.round(fontSize * 1.25) },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    alignSelf: 'stretch',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  label: {
    textAlign: 'center',
  },
  word: {
    color: colors.ink,
    fontFamily: fonts.word,
  },
  category: {
    color: colors.cocoa,
    fontFamily: fonts.display,
  },
});
