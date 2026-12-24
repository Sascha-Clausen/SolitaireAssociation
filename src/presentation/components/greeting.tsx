import { StyleSheet, Text } from 'react-native';
import { useStrings } from '../i18n/strings-context';
import { GREETING_LINE_HEIGHT, GREETING_SIZE } from '../layout/picker-layout';
import { useThemedStyles, type Theme } from '../themes';

/**
 * The dedication at the foot of the start screen, in a script font. Its size ignores the phone's
 * font size, so that the start screen still fits.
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
      color: theme.colors.textOnBackground,
      ...theme.fonts.greeting,
      ...theme.backgroundTextShadow,
    },
  });
