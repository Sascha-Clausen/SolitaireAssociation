import { StyleSheet, Text, View } from 'react-native';
import { DialogButton } from '../components/dialog-button';
import { useStrings } from '../i18n/strings-context';
import { useThemedStyles, type Theme } from '../themes';
import { spacing } from '../theme';

export type RecoveryScreenProps = {
  readonly onBackToStart: () => void;
};

/**
 * Shown in place of a screen that could not be drawn (`docs/game-rules.md` §12.10). It reads only
 * the theme and the text table, which both have a default outside their providers, so it also
 * works when a provider is what failed. Keep it free of services, settings and the game.
 */
export function RecoveryScreen({ onBackToStart }: RecoveryScreenProps) {
  const strings = useStrings();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.box} testID="recovery-screen">
      <Text style={styles.title}>{strings.recovery.title}</Text>
      <Text style={styles.body}>{strings.recovery.body}</Text>
      <DialogButton
        label={strings.recovery.backToStart}
        tone="primary"
        onPress={onBackToStart}
        testID="recovery-back-to-start"
      />
    </View>
  );
}

function makeStyles(theme: Theme) {
  return StyleSheet.create({
    box: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
      padding: spacing.xl,
    },
    title: {
      color: theme.colors.textOnBackground,
      fontSize: 20,
      ...theme.fonts.heavy,
      textAlign: 'center',
      ...theme.backgroundTextShadow,
    },
    body: {
      color: theme.colors.textOnBackgroundMuted,
      fontSize: 14,
      textAlign: 'center',
      ...theme.backgroundTextShadow,
    },
  });
}
