import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Tracks whether a screen reader (TalkBack or VoiceOver) is on. */
export function useScreenReader(): boolean {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      if (active && on) {
        setEnabled(true);
      }
    });
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setEnabled);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return enabled;
}
