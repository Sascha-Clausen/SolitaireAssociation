import { useSyncExternalStore } from 'react';
import { screenReaderStore } from '@/presentation/accessibility-store';

/** Tracks whether a screen reader (TalkBack or VoiceOver) is on: `null` until the platform has answered. */
export function useScreenReaderAnswer(): boolean | null {
  return useSyncExternalStore(
    screenReaderStore.subscribe,
    screenReaderStore.getSnapshot,
    screenReaderStore.getSnapshot,
  );
}

/** True while a screen reader is on. False until the platform answers. */
export function useScreenReader(): boolean {
  return useScreenReaderAnswer() === true;
}
