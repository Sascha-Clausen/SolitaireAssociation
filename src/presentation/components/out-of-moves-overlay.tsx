import { StyleSheet, Text, View } from 'react-native';
import { spacing, typography } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { useStrings } from '../i18n/strings-context';
import { DialogButton } from './dialog-button';
import { OverlayFrame } from './overlay-frame';

export type OutOfMovesOverlayProps = {
  readonly visible: boolean;
  /** Given only when undo is available out of moves (refund mode); then Undo comes first. */
  readonly onUndo?: () => void;
  readonly onGrantMoves?: () => void;
  readonly onRestart?: () => void;
  readonly onHome?: () => void;
};

export function OutOfMovesOverlay({
  visible,
  onUndo,
  onGrantMoves,
  onRestart,
  onHome,
}: OutOfMovesOverlayProps) {
  const strings = useStrings();
  const styles = useThemedStyles(makeStyles);
  return (
    <OverlayFrame visible={visible} testID="out-of-moves-overlay">
      <View style={styles.header}>
        <Text style={styles.icon}>!</Text>
        <Text style={styles.title}>{strings.overlays.outOfMovesTitle}</Text>
        <Text style={styles.body}>{strings.overlays.outOfMovesBody}</Text>
      </View>
      <View style={styles.actions}>
        {onUndo ? (
          <DialogButton
            label={strings.overlays.undo}
            tone="primary"
            onPress={onUndo}
            testID="out-of-moves-undo-button"
          />
        ) : null}
        <DialogButton
          label={strings.overlays.grantMoves}
          tone={onUndo ? 'secondary' : 'primary'}
          onPress={onGrantMoves}
          testID="grant-moves-button"
        />
        <DialogButton
          label={strings.overlays.restart}
          onPress={onRestart}
          testID="out-of-moves-restart-button"
        />
        <DialogButton
          label={strings.overlays.home}
          onPress={onHome}
          testID="out-of-moves-levels-button"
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
    icon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      textAlign: 'center',
      textAlignVertical: 'center',
      fontSize: 28,
      ...theme.fonts.heavy,
      color: theme.colors.dialogText,
      backgroundColor: theme.colors.danger,
      overflow: 'hidden',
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
