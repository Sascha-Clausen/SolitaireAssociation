import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../theme';
import { DialogButton } from './dialog-button';
import { OverlayFrame } from './overlay-frame';

export type ConfirmModalProps = {
  readonly visible: boolean;
  readonly title: string;
  readonly body: string;
  readonly confirmLabel: string;
  readonly cancelLabel: string;
  /** Leaving a handler out disables its button, for while the confirmed work is running. */
  readonly onConfirm?: () => void;
  readonly onCancel?: () => void;
  /** Why the confirmed work failed. */
  readonly error?: string | null;
  readonly testID?: string;
};

/** A two-button confirmation dialog for destructive actions such as restarting a level. */
export function ConfirmModal({
  visible,
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  error = null,
  testID,
}: ConfirmModalProps) {
  return (
    <OverlayFrame visible={visible} onClose={onCancel} testID={testID ?? 'confirm-modal'}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      {error !== null ? <Text style={styles.body}>{error}</Text> : null}
      <View style={styles.actions}>
        <DialogButton
          label={confirmLabel}
          tone="danger"
          onPress={onConfirm}
          testID="confirm-modal-confirm"
        />
        <DialogButton label={cancelLabel} onPress={onCancel} testID="confirm-modal-cancel" />
      </View>
    </OverlayFrame>
  );
}

const styles = StyleSheet.create({
  title: {
    color: colors.textOnDark,
    fontSize: typography.heading.fontSize,
    fontWeight: '700',
    textAlign: 'center',
  },
  body: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 15,
    lineHeight: 20,
    textAlign: 'center',
  },
  actions: {
    gap: spacing.sm,
  },
});
