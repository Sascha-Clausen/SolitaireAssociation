import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../theme';
import { strings } from '../strings';
import { DialogButton } from './dialog-button';
import { OverlayFrame } from './overlay-frame';

export type LevelCompletedOverlayProps = {
  readonly visible: boolean;
  readonly levelName: string;
  readonly hasNextLevel: boolean;
  readonly onNextLevel?: () => void;
  readonly onReplay?: () => void;
  readonly onLevelSelect?: () => void;
};

export function LevelCompletedOverlay({
  visible,
  levelName,
  hasNextLevel,
  onNextLevel,
  onReplay,
  onLevelSelect,
}: LevelCompletedOverlayProps) {
  return (
    <OverlayFrame visible={visible} testID="level-completed-overlay">
      <View style={styles.header}>
        <Text style={styles.trophy}>★</Text>
        <Text style={styles.title}>{strings.overlays.completedTitle}</Text>
        <Text style={styles.body}>{strings.overlays.completedBody(levelName)}</Text>
      </View>
      <View style={styles.actions}>
        {hasNextLevel ? (
          <DialogButton
            label={strings.overlays.nextLevel}
            tone="primary"
            onPress={onNextLevel}
            testID="completion-next-button"
          />
        ) : null}
        <DialogButton
          label={strings.overlays.replay}
          tone={hasNextLevel ? 'secondary' : 'primary'}
          onPress={onReplay}
          testID="completion-replay-button"
        />
        <DialogButton
          label={strings.overlays.levelSelect}
          onPress={onLevelSelect}
          testID="completion-levels-button"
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
  trophy: {
    color: colors.gold,
    fontSize: 44,
    lineHeight: 48,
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
