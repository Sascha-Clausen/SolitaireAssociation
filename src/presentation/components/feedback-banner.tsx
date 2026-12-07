import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing } from '../theme';

export type FeedbackViewModel = {
  readonly message: string;
};

export type FeedbackBannerProps = {
  readonly feedback: FeedbackViewModel | null;
};

/**
 * A small floating hint over the board for association feedback and other short messages.
 * It ignores touches, so it never blocks a card underneath.
 */
export function FeedbackBanner({ feedback }: FeedbackBannerProps) {
  if (feedback === null) {
    return null;
  }

  return (
    <View
      testID="feedback-banner"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      pointerEvents="none"
      style={styles.container}
    >
      <Text style={styles.text}>{feedback.message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    bottom: spacing.lg,
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  text: {
    color: colors.textOnDark,
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
});
