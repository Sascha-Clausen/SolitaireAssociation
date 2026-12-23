import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useStrings } from '../i18n/strings-context';
import {
  appTitleSizes,
  GREETING_LINE_HEIGHT,
  GREETING_SIZE,
  TITLE_GAP,
  TITLE_PADDING_BOTTOM,
  TITLE_PADDING_TOP,
  TITLE_WORD_LINE_HEIGHT,
} from '../layout/app-title';
import { cardRadius, useTheme, useThemedStyles, type Theme } from '../themes';

/** The tilt of each letter card in degrees, the same at every launch. */
const TILTS = [-5, 3, -3, 4, -2, 4, -4, 3, -5];

/**
 * The start screen's title: the first word of the app's name as tilted word cards, the rest as a
 * large line under them, then the greeting in a script font. The sizes ignore the phone's font size,
 * because the cards are fixed and larger text would push the letters out of them. A screen reader
 * reads the whole name as one heading, not letter by letter, and the greeting on its own.
 */
export function AppTitle() {
  const { appName, greeting } = useStrings();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { width } = useWindowDimensions();
  const { gap, cardWidth, cardHeight, letterSize, wordSize } = appTitleSizes(width);
  const [first = '', ...rest] = appName.split(' ');

  return (
    <View pointerEvents="none" style={styles.block}>
      <View
        testID="app-title"
        accessible
        accessibilityRole="header"
        accessibilityLabel={appName}
        style={styles.title}
      >
        <View style={[styles.cards, { gap }]}>
          {first.split('').map((letter, index) => (
            <View
              key={index}
              testID={`app-title-letter-${index}`}
              style={[
                styles.card,
                theme.shadows.card,
                {
                  width: cardWidth,
                  height: cardHeight,
                  borderRadius: cardRadius(cardWidth, theme),
                  transform: [{ rotate: `${TILTS[index % TILTS.length]}deg` }],
                },
              ]}
            >
              <Text allowFontScaling={false} style={[styles.letter, { fontSize: letterSize }]}>
                {letter}
              </Text>
            </View>
          ))}
        </View>
        <Text
          testID="app-title-word"
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[
            styles.word,
            { fontSize: wordSize, lineHeight: wordSize * TITLE_WORD_LINE_HEIGHT },
          ]}
        >
          {rest.join(' ')}
        </Text>
      </View>
      <Text
        testID="app-title-greeting"
        allowFontScaling={false}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={styles.greeting}
      >
        {greeting}
      </Text>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    block: {
      gap: TITLE_GAP,
      paddingTop: TITLE_PADDING_TOP,
      paddingBottom: TITLE_PADDING_BOTTOM,
    },
    title: {
      alignItems: 'center',
      gap: TITLE_GAP,
    },
    cards: {
      flexDirection: 'row',
    },
    card: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.cardFace,
      borderWidth: 1,
      borderColor: theme.colors.cardFaceBorder,
    },
    letter: {
      color: theme.colors.cardText,
      ...theme.fonts.heavy,
    },
    word: {
      alignSelf: 'stretch',
      textAlign: 'center',
      color: theme.colors.titleOnBackground,
      ...theme.fonts.heavy,
      ...theme.titleTextShadow,
    },
    greeting: {
      textAlign: 'center',
      fontSize: GREETING_SIZE,
      lineHeight: GREETING_LINE_HEIGHT,
      color: theme.colors.titleOnBackground,
      ...theme.fonts.greeting,
      ...theme.titleTextShadow,
    },
  });
