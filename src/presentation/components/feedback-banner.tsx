import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing } from '../theme';

export type FeedbackTone = 'info' | 'success' | 'error';

export type FeedbackViewModel = {
  readonly message: string;
  readonly tone: FeedbackTone;
};

export type FeedbackBannerProps = {
  readonly feedback: FeedbackViewModel | null;
};

/**
 * A slim, non-blocking banner for association feedback and other short messages.
 */
export function FeedbackBanner({ feedback }: FeedbackBannerProps) {
  if (feedback === null) {
    return null;
  }

  const toneStyle =
    feedback.tone === 'success'
      ? styles.success
      : feedback.tone === 'error'
        ? styles.error
        : styles.info;

  return (
    <View
      testID="feedback-banner"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.container, toneStyle]}
    >
      <Text style={styles.text}>{feedback.message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: spacing.md,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  info: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderColor: 'rgba(255, 255, 255, 0.24)',
  },
  success: {
    backgroundColor: 'rgba(46, 125, 50, 0.9)',
    borderColor: colors.success,
  },
  error: {
    backgroundColor: 'rgba(192, 57, 43, 0.92)',
    borderColor: colors.danger,
  },
  text: {
    color: colors.textOnDark,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
});
