import * as Haptics from 'expo-haptics';

export type HapticsController = {
  readonly select: () => void;
  readonly move: () => void;
  readonly success: () => void;
  readonly warning: () => void;
};

function ignoreFailure(promise: Promise<void>): void {
  void promise.catch(() => undefined);
}

/**
 * Thin wrapper around Expo Haptics. Failures are ignored: haptics are optional polish and must
 * never interrupt a move.
 */
export const haptics: HapticsController = {
  select: () => ignoreFailure(Haptics.selectionAsync()),
  move: () => ignoreFailure(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  success: () => ignoreFailure(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => ignoreFailure(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
