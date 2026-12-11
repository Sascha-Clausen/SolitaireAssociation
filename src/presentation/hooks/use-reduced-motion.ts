import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Tracks the OS Reduce Motion setting: `null` until the platform has answered, then true or false.
 */
export function useReducedMotionAnswer(): boolean | null {
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;

    // A change event is newer than the first answer, so a late first answer must not undo it.
    let changed = false;

    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active && !changed) {
        setReduceMotion(enabled);
      }
    });

    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (next) => {
      changed = true;
      setReduceMotion(next);
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reduceMotion;
}

/**
 * Animations should become instant when Reduce Motion is on. False until the platform answers.
 */
export function useReducedMotion(): boolean {
  return useReducedMotionAnswer() === true;
}
