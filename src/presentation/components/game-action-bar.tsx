import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radii, raisedEdge, spacing } from '../theme';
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
 * A centred row of raised cream buttons under the board; a disabled one is an outline. It wraps when more buttons are added, and the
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
              itemDisabled ? styles.disabled : pressed ? styles.pressed : null,
            ]}
          >
            {item.icon ? (
              <Text
                style={[styles.icon, itemDisabled ? styles.disabledText : null]}
                importantForAccessibility="no"
              >
                {item.icon}
              </Text>
            ) : null}
            <Text style={[styles.label, itemDisabled ? styles.disabledText : null]}>
              {item.label}
            </Text>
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
    minHeight: 48,
    minWidth: 120,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.pill,
    backgroundColor: colors.paper,
    ...raisedEdge(colors.buttonEdge),
  },
  pressed: {
    borderBottomWidth: 1,
    transform: [{ translateY: 2 }],
  },
  disabled: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderBottomWidth: 2,
    borderColor: 'rgba(255, 251, 242, 0.3)',
    borderBottomColor: 'rgba(255, 251, 242, 0.3)',
  },
  icon: {
    color: colors.feltDark,
    fontSize: 20,
    fontFamily: fonts.display,
  },
  label: {
    color: colors.feltDark,
    fontSize: 19,
    fontFamily: fonts.display,
  },
  disabledText: {
    color: '#A9C9BA',
  },
});
