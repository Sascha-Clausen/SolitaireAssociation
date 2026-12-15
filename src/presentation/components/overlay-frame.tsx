import type { ReactNode } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { spacing } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';

export type OverlayFrameProps = {
  readonly visible: boolean;
  readonly onClose?: () => void;
  readonly children: ReactNode;
  readonly testID?: string;
};

/**
 * A centered modal card over the darkened board. All overlays share this frame so their spacing
 * and dismissal behavior stay consistent.
 */
export function OverlayFrame({ visible, onClose, children, testID }: OverlayFrameProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          testID={testID}
          accessibilityViewIsModal
          style={[styles.card, theme.shadows.floating]}
        >
          {children}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
      backgroundColor: theme.colors.overlay,
    },
    card: {
      width: '100%',
      maxWidth: 420,
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.dialog,
      borderWidth: 1,
      borderColor: theme.colors.dialogBorder,
      padding: spacing.xl,
      gap: spacing.md,
    },
  });
