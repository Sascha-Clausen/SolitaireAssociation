import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useAnnouncement } from '../hooks/use-announcement';
import { useReducedMotion } from '../hooks/use-reduced-motion';
import { spacing } from '../theme';
import { useThemedStyles, type Theme } from '../themes';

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
  const styles = useThemedStyles(makeStyles);
  const reduceMotion = useReducedMotion();
  useAnnouncement(feedback?.message ?? null);
  const [opacity] = useState(() => new Animated.Value(0));
  // The message still on screen. It outlives `feedback` while the banner fades out.
  const [shown, setShown] = useState<FeedbackViewModel | null>(feedback);

  if (feedback !== null && feedback !== shown) {
    setShown(feedback);
  }
  if (feedback === null && reduceMotion && shown !== null) {
    setShown(null);
  }

  useEffect(() => {
    if (feedback !== null) {
      if (reduceMotion) {
        opacity.setValue(1);
        return;
      }

      opacity.setValue(0);
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
      return;
    }

    // Under Reduce Motion the render above already cleared `shown`, so there is nothing to fade.
    if (shown === null || reduceMotion) {
      return;
    }

    let cancelled = false;
    Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(
      ({ finished }) => {
        if (finished && !cancelled) {
          setShown(null);
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [feedback, opacity, reduceMotion, shown]);

  if (shown === null) {
    return null;
  }

  return (
    <Animated.View
      testID="feedback-banner"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      pointerEvents="none"
      style={[styles.container, { opacity }]}
    >
      <View testID="feedback-pill" style={styles.pill}>
        <Text style={styles.text}>{shown.message}</Text>
      </View>
    </Animated.View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: spacing.lg,
      alignItems: 'center',
      paddingHorizontal: spacing.xl,
    },
    pill: {
      maxWidth: 360,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.banner,
    },
    text: {
      color: theme.colors.bannerText,
      fontSize: 13,
      ...theme.fonts.regular,
      textAlign: 'center',
    },
  });
