import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Speaks `message` through the screen reader each time it changes to a new text. Live regions
 * (`accessibilityLiveRegion`) are Android-only, so an explicit announcement is needed.
 */
export function useAnnouncement(message: string | null): void {
  useEffect(() => {
    if (message !== null) {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [message]);
}
