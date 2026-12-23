import * as Haptics from 'expo-haptics';
import type { HapticStrength } from '@/presentation/options/presentation-options';

type Haptic = (strength: HapticStrength) => void;

export type HapticsController = {
  readonly select: Haptic;
  readonly move: Haptic;
  readonly success: Haptic;
  readonly warning: Haptic;
};

/** Start to start, so each must stay above the 60 ms a Heavy impact lasts on Android. */
const STRONG_SUCCESS_INTERVAL_MS = 140;
const STRONG_WARNING_INTERVAL_MS = 280;

let secondPulse: ReturnType<typeof setTimeout> | null = null;

function ignoreFailure(promise: Promise<void>): void {
  void promise.catch(() => undefined);
}

function selection(): void {
  ignoreFailure(Haptics.selectionAsync());
}

function impact(style: Haptics.ImpactFeedbackStyle): void {
  ignoreFailure(Haptics.impactAsync(style));
}

function notification(type: Haptics.NotificationFeedbackType): void {
  ignoreFailure(Haptics.notificationAsync(type));
}

function doubleHeavyImpact(intervalMs: number): void {
  impact(Haptics.ImpactFeedbackStyle.Heavy);
  secondPulse = setTimeout(() => {
    secondPulse = null;
    impact(Haptics.ImpactFeedbackStyle.Heavy);
  }, intervalMs);
}

/** One haptic per strength. A new one ends the double pulse still playing. */
function hapticOf(play: Readonly<Record<Exclude<HapticStrength, 'off'>, () => void>>): Haptic {
  return (strength) => {
    if (secondPulse !== null) {
      clearTimeout(secondPulse);
      secondPulse = null;
    }
    if (strength !== 'off') {
      play[strength]();
    }
  };
}

const mediumImpact = () => impact(Haptics.ImpactFeedbackStyle.Medium);
const heavyImpact = () => impact(Haptics.ImpactFeedbackStyle.Heavy);
const successNotification = () => notification(Haptics.NotificationFeedbackType.Success);
const warningNotification = () => notification(Haptics.NotificationFeedbackType.Warning);

/**
 * Thin wrapper around Expo Haptics (the levels are in `docs/game-rules.md` §12.4). Failures are
 * ignored: haptics are optional polish and must never interrupt a move.
 */
export const haptics: HapticsController = {
  select: hapticOf({ light: selection, medium: mediumImpact, strong: heavyImpact }),
  move: hapticOf({
    light: () => impact(Haptics.ImpactFeedbackStyle.Light),
    medium: mediumImpact,
    strong: heavyImpact,
  }),
  success: hapticOf({
    light: successNotification,
    medium: successNotification,
    strong: () => doubleHeavyImpact(STRONG_SUCCESS_INTERVAL_MS),
  }),
  warning: hapticOf({
    light: warningNotification,
    medium: warningNotification,
    strong: () => doubleHeavyImpact(STRONG_WARNING_INTERVAL_MS),
  }),
};
