import { StyleSheet, Text, View } from 'react-native';
import { spacing, typography } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { useStrings } from '../i18n/strings-context';
import { DialogButton } from './dialog-button';
import { OverlayFrame } from './overlay-frame';

export type LevelCompletedOverlayProps = {
  readonly visible: boolean;
  readonly levelName: string;
  readonly onReplay?: () => void;
  readonly onHome?: () => void;
  /** Only given for a generated game; without it there is no New level button. */
  readonly onNewLevel?: () => void;
  /** While a new level is being dealt, every button is disabled. */
  readonly newLevelPending?: boolean;
  readonly newLevelError?: string | null;
};

export function LevelCompletedOverlay({
  visible,
  levelName,
  onReplay,
  onHome,
  onNewLevel,
  newLevelPending = false,
  newLevelError = null,
}: LevelCompletedOverlayProps) {
  const strings = useStrings();
  const styles = useThemedStyles(makeStyles);
  return (
    <OverlayFrame visible={visible} testID="level-completed-overlay">
      <View style={styles.header}>
        <Text style={styles.trophy}>★</Text>
        <Text style={styles.title}>{strings.overlays.completedTitle}</Text>
        <Text style={styles.body}>{strings.overlays.completedBody(levelName)}</Text>
      </View>
      {newLevelError !== null ? <Text style={styles.body}>{newLevelError}</Text> : null}
      <View style={styles.actions}>
        {onNewLevel ? (
          <DialogButton
            label={newLevelPending ? strings.newLevel.busy : strings.newLevel.label}
            tone="primary"
            onPress={newLevelPending ? undefined : onNewLevel}
            testID="completion-new-level-button"
          />
        ) : null}
        <DialogButton
          label={strings.overlays.replay}
          tone={onNewLevel ? 'secondary' : 'primary'}
          onPress={newLevelPending ? undefined : onReplay}
          testID="completion-replay-button"
        />
        <DialogButton
          label={strings.overlays.home}
          onPress={newLevelPending ? undefined : onHome}
          testID="completion-levels-button"
        />
      </View>
    </OverlayFrame>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    header: {
      alignItems: 'center',
      gap: spacing.xs,
    },
    trophy: {
      color: theme.colors.accent,
      fontSize: 44,
      lineHeight: 48,
    },
    title: {
      color: theme.colors.dialogText,
      fontSize: typography.title.fontSize,
      ...theme.fonts.heavy,
      textAlign: 'center',
    },
    body: {
      color: theme.colors.dialogTextMuted,
      fontSize: 15,
      textAlign: 'center',
    },
    actions: {
      gap: spacing.sm,
    },
  });
