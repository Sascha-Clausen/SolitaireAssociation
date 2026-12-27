import { StyleSheet, Text, View } from 'react-native';
import { useStrings } from '../i18n/strings-context';
import { CONTROL_ICONS } from '../icons/control-icons';
import { SymbolIcon } from '../icons/symbol-icon';
import { spacing } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';

export type WordBankNoticeProps = {
  /** The notice's test ID; its icon adds `-icon`. */
  readonly testID: string;
};

/** Says that the words of a new word bank start with the next new game (`docs/game-rules.md` §12.7). */
export function WordBankNotice({ testID }: WordBankNoticeProps) {
  const strings = useStrings();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.noticeRow} testID={testID}>
      <SymbolIcon
        testID={`${testID}-icon`}
        android={CONTROL_ICONS.info.android}
        ios={CONTROL_ICONS.info.ios}
        size={20}
        color={theme.colors.textOnBackground}
        fallback={<Text style={styles.notice}>{CONTROL_ICONS.info.text}</Text>}
      />
      <Text style={[styles.notice, styles.noticeText]}>{strings.settings.wordBankNotice}</Text>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    noticeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    notice: {
      color: theme.colors.textOnBackground,
      fontSize: 14,
      ...theme.fonts.bold,
      ...theme.backgroundTextShadow,
    },
    noticeText: {
      flex: 1,
      minWidth: 0,
    },
  });
