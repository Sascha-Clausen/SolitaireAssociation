import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Tracks whether a screen reader (TalkBack or VoiceOver) is on: `null` until the platform has answered. */
export function useScreenReaderAnswer(): boolean | null {
  const [screenReader, setScreenReader] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      if (active) {
        setScreenReader(on);
      }
    });
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setScreenReader);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return screenReader;
}

/** True while a screen reader is on. False until the platform answers. */
export function useScreenReader(): boolean {
  return useScreenReaderAnswer() === true;
}
