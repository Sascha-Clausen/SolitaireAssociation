import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../theme';
import { strings } from '../strings';
import { DialogButton } from './dialog-button';
import { OverlayFrame } from './overlay-frame';

export type OutOfMovesOverlayProps = {
  readonly visible: boolean;
  /** Given only when undo is available out of moves (refund mode); then Undo comes first. */
  readonly onUndo?: () => void;
  readonly onGrantMoves?: () => void;
  readonly onRestart?: () => void;
  readonly onLevelSelect?: () => void;
};

export function OutOfMovesOverlay({
  visible,
  onUndo,
  onGrantMoves,
  onRestart,
  onLevelSelect,
}: OutOfMovesOverlayProps) {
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
          label={strings.overlays.levelSelect}
          onPress={onLevelSelect}
          testID="out-of-moves-levels-button"
        />
      </View>
    </OverlayFrame>
  );
}

const styles = StyleSheet.create({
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
    fontWeight: '800',
    color: colors.textOnDark,
    backgroundColor: colors.danger,
    overflow: 'hidden',
  },
  title: {
    color: colors.textOnDark,
    fontSize: typography.title.fontSize,
    fontWeight: '800',
    textAlign: 'center',
  },
  body: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 15,
    textAlign: 'center',
  },
  actions: {
    gap: spacing.sm,
  },
});
