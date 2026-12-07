import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { CustomSettingKey } from '@/domain/generation/custom-settings';
import { ConfirmModal } from '../components/confirm-modal';
import { useAnnouncement } from '../hooks/use-announcement';
import type {
  CustomSettingRow,
  CustomSettingsViewModel,
} from '../selectors/custom-settings-view-model';
import { colors, radii, spacing, typography } from '../theme';
import { strings } from '../strings';

export type CustomSettingsScreenProps = {
  readonly viewModel: CustomSettingsViewModel;
  /** True until the saved values have been read. */
  readonly loading: boolean;
  /** Moves one setting a step up (1) or down (-1). */
  readonly onStep: (key: CustomSettingKey, direction: 1 | -1) => void;
  readonly onGenerate: () => void;
  readonly onBack: () => void;
  /** True while a level is being searched for. */
  readonly generating: boolean;
  /** Why the last search failed, or `null`. */
  readonly error: string | null;
};

/**
 * The development-only Custom settings. It renders the view model: one stepper row per setting,
 * showing its value with its unit, and the Generate button. It holds no settings of its own.
 */
export function CustomSettingsScreen({
  viewModel,
  loading,
  onStep,
  onGenerate,
  onBack,
  generating,
  error,
}: CustomSettingsScreenProps) {
  // Only a game in progress asks first; this is the one piece of state the screen keeps.
  const [confirmVisible, setConfirmVisible] = useState(false);
  const locked = loading || generating;

  useAnnouncement(
    generating ? strings.custom.busy : error ? `${strings.custom.errorTitle}. ${error}` : null,
  );

  const requestGenerate = () => {
    if (viewModel.inProgressName !== null) {
      setConfirmVisible(true);
    } else {
      onGenerate();
    }
  };

  const confirmGenerate = () => {
    setConfirmVisible(false);
    onGenerate();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          accessibilityRole="button"
          onPress={onBack}
          testID="custom-back"
          style={({ pressed }) => [styles.backButton, pressed ? styles.pressed : null]}
        >
          <Text style={styles.backText}>{strings.custom.back}</Text>
        </Pressable>

        <View style={styles.hero}>
          <Text style={styles.title}>{strings.custom.title}</Text>
          <Text style={styles.subtitle}>{strings.custom.subtitle}</Text>
        </View>

        {generating ? (
          <View style={styles.busyRow} testID="custom-busy">
            <ActivityIndicator color={colors.gold} />
            <Text style={styles.busyText}>{strings.custom.busy}</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBox} testID="custom-error">
            <Text style={styles.errorTitle}>{strings.custom.errorTitle}</Text>
            <Text style={styles.errorBody}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.list}>
          {viewModel.rows.map((row) => (
            <SettingRow key={row.key} row={row} disabled={locked} onStep={onStep} />
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          disabled={locked}
          onPress={requestGenerate}
          testID="custom-generate"
          style={({ pressed }) => [
            styles.generateButton,
            pressed ? styles.pressed : null,
            locked ? styles.disabled : null,
          ]}
        >
          <Text style={styles.generateText}>{strings.custom.generate}</Text>
        </Pressable>
      </ScrollView>

      <ConfirmModal
        visible={confirmVisible}
        title={strings.picker.replaceTitle}
        body={strings.picker.replaceBody(viewModel.inProgressName ?? '')}
        confirmLabel={strings.picker.replaceConfirm}
        cancelLabel={strings.picker.replaceCancel}
        onConfirm={confirmGenerate}
        onCancel={() => setConfirmVisible(false)}
        testID="replace-game-modal"
      />
    </SafeAreaView>
  );
}

type SettingRowProps = {
  readonly row: CustomSettingRow;
  readonly disabled: boolean;
  readonly onStep: (key: CustomSettingKey, direction: 1 | -1) => void;
};

/**
 * One setting: its label and value, and a − and + stepper. The row is one adjustable control for
 * VoiceOver, so swiping up or down steps it; the buttons serve touch.
 */
function SettingRow({ row, disabled, onStep }: SettingRowProps) {
  const adjust = (event: AccessibilityActionEvent) => {
    const { actionName } = event.nativeEvent;
    if (actionName === 'increment') {
      onStep(row.key, 1);
    } else if (actionName === 'decrement') {
      onStep(row.key, -1);
    }
  };
  const decrementDisabled = disabled || !row.canDecrement;
  const incrementDisabled = disabled || !row.canIncrement;

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={row.label}
      accessibilityValue={{ text: row.valueText }}
      accessibilityState={{ disabled }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={adjust}
      style={styles.row}
      testID={`custom-${row.key}`}
    >
      <View style={styles.rowText}>
        <Text style={styles.label}>{row.label}</Text>
        <Text style={styles.value} testID={`custom-${row.key}-value`}>
          {row.valueText}
        </Text>
      </View>
      <View style={styles.stepper}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={strings.custom.decrease(row.label)}
          disabled={decrementDisabled}
          onPress={() => onStep(row.key, -1)}
          testID={`custom-${row.key}-decrement`}
          style={({ pressed }) => [
            styles.stepButton,
            pressed ? styles.pressed : null,
            decrementDisabled ? styles.disabled : null,
          ]}
        >
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={strings.custom.increase(row.label)}
          disabled={incrementDisabled}
          onPress={() => onStep(row.key, 1)}
          testID={`custom-${row.key}-increment`}
          style={({ pressed }) => [
            styles.stepButton,
            pressed ? styles.pressed : null,
            incrementDisabled ? styles.disabled : null,
          ]}
        >
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.felt,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  hero: {
    gap: spacing.xs,
  },
  title: {
    color: colors.textOnDark,
    fontSize: typography.title.fontSize,
    fontWeight: '800',
  },
  subtitle: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 15,
  },
  list: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 64,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  label: {
    color: colors.textOnDark,
    fontSize: 16,
    fontWeight: '700',
  },
  value: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 13,
    fontWeight: '500',
  },
  stepper: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  stepButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  stepText: {
    color: colors.textOnDark,
    fontSize: 22,
    fontWeight: '700',
  },
  backButton: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
  },
  backText: {
    color: colors.gold,
    fontSize: 16,
    fontWeight: '700',
  },
  busyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  busyText: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 14,
  },
  errorBox: {
    gap: spacing.sm,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: 'rgba(192, 57, 43, 0.18)',
    padding: spacing.lg,
  },
  errorTitle: {
    color: colors.textOnDark,
    fontSize: 16,
    fontWeight: '700',
  },
  errorBody: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 13,
  },
  generateButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.lg,
    backgroundColor: colors.gold,
    paddingHorizontal: spacing.lg,
  },
  generateText: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.82,
  },
  disabled: {
    opacity: 0.5,
  },
});
