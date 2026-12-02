import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../theme';
import { strings } from '../strings';
import { DialogButton } from './dialog-button';
import { OverlayFrame } from './overlay-frame';

export type MenuModalProps = {
  readonly visible: boolean;
  readonly onClose: () => void;
  readonly onRestart?: () => void;
  readonly onShowRules?: () => void;
  readonly onExit?: () => void;
};

export function MenuModal({ visible, onClose, onRestart, onShowRules, onExit }: MenuModalProps) {
  return (
    <OverlayFrame visible={visible} onClose={onClose} testID="menu-modal">
      <Text style={styles.title}>{strings.menu.title}</Text>
      <View style={styles.actions}>
        <DialogButton label={strings.menu.resume} tone="primary" onPress={onClose} />
        <DialogButton
          label={strings.menu.restart}
          onPress={onRestart}
          testID="menu-restart-button"
        />
        <DialogButton
          label={strings.menu.howToPlay}
          onPress={onShowRules}
          testID="menu-rules-button"
        />
        <DialogButton label={strings.menu.exit} onPress={onExit} testID="menu-exit-button" />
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
  actions: {
    gap: spacing.sm,
  },
});
