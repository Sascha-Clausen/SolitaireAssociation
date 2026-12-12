import { useSyncExternalStore } from 'react';
import { reducedMotionStore } from '@/presentation/accessibility-store';

/**
 * Tracks the OS Reduce Motion setting: `null` until the platform has answered, then true or false.
 */
export function useReducedMotionAnswer(): boolean | null {
  return useSyncExternalStore(
    reducedMotionStore.subscribe,
    reducedMotionStore.getSnapshot,
    reducedMotionStore.getSnapshot,
  );
}

/**
 * Animations should become instant when Reduce Motion is on. False until the platform answers.
 */
export function useReducedMotion(): boolean {
  return useReducedMotionAnswer() === true;
}
