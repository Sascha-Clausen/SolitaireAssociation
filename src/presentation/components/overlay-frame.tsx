import { useContext, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { spacing } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';
import { SoundModal } from './sound-modal';

export type OverlayFrameProps = {
  readonly visible: boolean;
  readonly onClose?: () => void;
  /** A tap outside the card calls `onClose`. */
  readonly dismissOnBackdrop?: boolean;
  readonly children: ReactNode;
  readonly testID?: string;
};

/**
 * A centered modal card over the darkened board. All overlays share this frame so their spacing
 * and dismissal behavior stay consistent.
 */
export function OverlayFrame({
  visible,
  onClose,
  dismissOnBackdrop = false,
  children,
  testID,
}: OverlayFrameProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  // The modal covers the whole window, system bars included. The context, not
  // `useSafeAreaInsets()`, because a dialog can render without a provider.
  const insets = useContext(SafeAreaInsetsContext);
  const clearOfBars = {
    paddingTop: Math.max(spacing.xl, (insets?.top ?? 0) + spacing.sm),
    paddingBottom: Math.max(spacing.xl, (insets?.bottom ?? 0) + spacing.sm),
  };
  return (
    <SoundModal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        testID={testID === undefined ? undefined : `${testID}-backdrop`}
        style={[styles.backdrop, clearOfBars]}
      >
        {dismissOnBackdrop ? (
          // A sibling behind the card, not its parent, so a tap on the card cannot close it.
          // Not a screen reader or keyboard stop: Resume and Android Back are the accessible ways.
          <Pressable
            testID={testID === undefined ? undefined : `${testID}-dismiss`}
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessible={false}
            focusable={false}
            importantForAccessibility="no"
          />
        ) : null}
        <View testID={testID} style={[styles.card, theme.shadows.floating]}>
          {children}
        </View>
      </View>
    </SoundModal>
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
      maxHeight: '100%',
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.dialog,
      borderWidth: 1,
      borderColor: theme.colors.dialogBorder,
      padding: spacing.xl,
      gap: spacing.md,
    },
  });
