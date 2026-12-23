import { StyleSheet, Text, View } from 'react-native';
import { spacing, typography } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';
import type { AssociationCost } from '@/application/association-cost';
import { selectRulesSections } from '../selectors/rules-view-model';
import { useStrings } from '../i18n/strings-context';
import { DialogButton } from './dialog-button';
import { FadingScrollView } from './fading-scroll-view';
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
  const strings = useStrings();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <OverlayFrame visible={visible} onClose={onClose} testID="rules-modal">
      <Text style={styles.title}>{strings.rules.title}</Text>
      <FadingScrollView
        testID="rules-scroll"
        fadeColor={theme.colors.dialog}
        contentContainerStyle={styles.sections}
      >
        {selectRulesSections(associationCost, strings).map((section) => (
          <View key={section.heading} style={styles.section}>
            <Text style={styles.heading}>{section.heading}</Text>
            <Text style={styles.body}>{section.body}</Text>
          </View>
        ))}
      </FadingScrollView>
      <DialogButton label={strings.rules.close} tone="primary" onPress={onClose} />
    </OverlayFrame>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    title: {
      color: theme.colors.dialogText,
      fontSize: typography.heading.fontSize,
      ...theme.fonts.bold,
      textAlign: 'center',
    },
    sections: {
      gap: spacing.md,
      paddingVertical: spacing.xs,
    },
    section: {
      gap: 2,
      backgroundColor: theme.colors.panel,
      borderRadius: theme.radii.md,
      padding: spacing.md,
    },
    heading: {
      color: theme.colors.accent,
      fontSize: 14,
      ...theme.fonts.bold,
    },
    body: {
      color: theme.colors.dialogText,
      fontSize: 13,
      lineHeight: 19,
    },
  });
