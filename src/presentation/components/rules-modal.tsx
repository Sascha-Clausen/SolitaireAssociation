import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from '../theme';
import type { AssociationCost } from '@/application/association-cost';
import { selectRulesSections } from '../selectors/rules-view-model';
import { strings } from '../strings';
import { DialogButton } from './dialog-button';
import { OverlayFrame } from './overlay-frame';

export type RulesModalProps = {
  readonly visible: boolean;
  readonly onClose: () => void;
  /** The Wrong association option; the "Moves" text follows it. Defaults to `charge`. */
  readonly associationCost?: AssociationCost;
};

/**
 * The static rules reference. The canonical rules live in `docs/game-rules.md`; this is the
 * short player-facing summary.
 */
export function RulesModal({ visible, onClose, associationCost = 'charge' }: RulesModalProps) {
  return (
    <OverlayFrame visible={visible} onClose={onClose} testID="rules-modal">
      <Text style={styles.title}>{strings.rules.title}</Text>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.sections}>
        {selectRulesSections(associationCost).map((section) => (
          <View key={section.heading} style={styles.section}>
            <Text style={styles.heading}>{section.heading}</Text>
            <Text style={styles.body}>{section.body}</Text>
          </View>
        ))}
      </ScrollView>
      <DialogButton label={strings.rules.close} tone="primary" onPress={onClose} />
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
  scroll: {
    maxHeight: 360,
  },
  sections: {
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  section: {
    gap: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: radii.md,
    padding: spacing.md,
  },
  heading: {
    color: colors.gold,
    fontSize: 14,
    fontWeight: '700',
  },
  body: {
    color: colors.textOnDark,
    fontSize: 13,
    lineHeight: 19,
  },
});
