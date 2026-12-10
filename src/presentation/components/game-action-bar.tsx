import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing } from '../theme';
import { SoundPressable } from './sound-pressable';

/** One button in the bar under the board. The screen builds these; the bar holds no rules. */
export type GameActionBarItem = {
  readonly id: string;
  readonly label: string;
  readonly icon?: string;
  readonly disabled?: boolean;
  readonly onPress: () => void;
  readonly testID: string;
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
};

export type GameActionBarProps = {
  readonly items: readonly GameActionBarItem[];
  /** Blocks taps on every item without changing its look, for example while a card is dragged. */
  readonly blocked?: boolean;
};

/**
 * A centred row of pill buttons under the board. It wraps when more buttons are added, and the
 * board above shrinks to make room. An empty list renders nothing.
 */
export function GameActionBar({ items, blocked = false }: GameActionBarProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <View testID="game-action-bar" style={styles.bar}>
      {items.map((item) => {
        const itemDisabled = !!item.disabled;
        const inert = blocked || itemDisabled;
        return (
          <SoundPressable
            key={item.id}
            testID={item.testID}
            accessibilityRole="button"
            accessibilityLabel={item.accessibilityLabel ?? item.label}
            accessibilityHint={item.accessibilityHint}
            accessibilityState={{ disabled: inert }}
            disabled={inert}
            onPress={item.onPress}
            style={({ pressed }) => [
              styles.pill,
              pressed ? styles.pressed : null,
              itemDisabled ? styles.disabled : null,
            ]}
          >
            {item.icon ? (
              <Text style={styles.icon} importantForAccessibility="no">
                {item.icon}
              </Text>
            ) : null}
            <Text style={styles.label}>{item.label}</Text>
          </SoundPressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.feltDark,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
  },
  pill: {
    minHeight: 44,
    minWidth: 96,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  pressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
  },
  disabled: {
    opacity: 0.4,
  },
  icon: {
    color: colors.textOnDark,
    fontSize: 18,
  },
  label: {
    color: colors.textOnDark,
    fontSize: 16,
    fontWeight: '600',
  },
});
