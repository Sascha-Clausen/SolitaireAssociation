import { AccessibilityInfo } from 'react-native';

/** An external store (for `useSyncExternalStore`) holding one OS accessibility flag. */
export type AccessibilityFlagStore = {
  subscribe(listener: () => void): () => void;
  /** `null` until the platform has answered or sent a change. */
  getSnapshot(): boolean | null;
};

/**
 * One store per flag: the platform is asked and listened to once while anyone reads the flag,
 * however many components do. The OS listener is removed when the last reader goes away.
 */
export function createAccessibilityFlagStore(
  query: () => Promise<boolean>,
  eventName: 'reduceMotionChanged' | 'screenReaderChanged',
): AccessibilityFlagStore {
  let value: boolean | null = null;
  // A change event is newer than the first answer, so a late first answer must not undo it.
  let changed = false;
  let run = 0;
  let subscription: { remove(): void } | null = null;
  // One entry per subscription, so the same function may subscribe twice.
  const listeners = new Set<{ readonly notify: () => void }>();

  const set = (next: boolean) => {
    if (next === value) {
      return;
    }
    value = next;
    listeners.forEach((entry) => entry.notify());
  };

  const start = () => {
    const current = (run += 1);
    changed = false;
    void query().then((answer) => {
      if (run === current && !changed) {
        set(answer);
      }
    });
    subscription = AccessibilityInfo.addEventListener(eventName, (next) => {
      changed = true;
      set(next);
    });
  };

  const stop = () => {
    run += 1;
    subscription?.remove();
    subscription = null;
    value = null;
    changed = false;
  };

  return {
    subscribe(listener) {
      const wasEmpty = listeners.size === 0;
      const entry = { notify: listener };
      listeners.add(entry);
      if (wasEmpty) {
        start();
      }
      return () => {
        if (listeners.delete(entry) && listeners.size === 0) {
          stop();
        }
      };
    },
    getSnapshot: () => value,
  };
}

export const reducedMotionStore = createAccessibilityFlagStore(
  () => AccessibilityInfo.isReduceMotionEnabled(),
  'reduceMotionChanged',
);

export const screenReaderStore = createAccessibilityFlagStore(
  () => AccessibilityInfo.isScreenReaderEnabled(),
  'screenReaderChanged',
);

/** Starts both stores now, so the answers are ready before a game screen mounts. Returns a stop function. */
export function warmAccessibilityFlags(): () => void {
  const noop = () => undefined;
  const stops = [reducedMotionStore.subscribe(noop), screenReaderStore.subscribe(noop)];
  return () => stops.forEach((stop) => stop());
}
