import { StyleSheet, Text } from 'react-native';
import { useStrings } from '../i18n/strings-context';
import { useThemedStyles, type Theme } from '../themes';

const GREETING_SIZE = 24;
/** Fits Dancing Script's tallest and lowest letters. */
const GREETING_LINE_HEIGHT = 30;

/**
 * The dedication at the top of the Settings screen, in a script font. Its size ignores the phone's
 * font size, so that it stays on one line.
 */
export function Greeting() {
  const { greeting } = useStrings();
  const styles = useThemedStyles(makeStyles);

  return (
    <Text
      testID="greeting"
      allowFontScaling={false}
      numberOfLines={1}
      adjustsFontSizeToFit
      style={styles.greeting}
    >
      {greeting}
    </Text>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    greeting: {
      textAlign: 'center',
      fontSize: GREETING_SIZE,
      lineHeight: GREETING_LINE_HEIGHT,
      color: theme.colors.greetingOnBackground,
      ...theme.fonts.greeting,
      ...theme.greetingTextShadow,
    },
  });
