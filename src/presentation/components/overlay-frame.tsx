import type { ReactNode } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { colors, radii, shadows, spacing } from '../theme';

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
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View testID={testID} accessibilityViewIsModal style={[styles.card, shadows.floating]}>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.overlay,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: radii.lg,
    backgroundColor: colors.feltDark,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    padding: spacing.xl,
    gap: spacing.md,
  },
});
