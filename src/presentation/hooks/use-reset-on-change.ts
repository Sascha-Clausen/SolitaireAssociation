import { useState } from 'react';

/**
 * Runs `reset` during the render in which `key` changes, so state set by it never shows for a
 * frame with the old key. `reset` may only set state of the calling component.
 */
export function useResetOnChange(key: string, reset: () => void): void {
  const [seen, setSeen] = useState(key);
  if (seen !== key) {
    setSeen(key);
    reset();
  }
}
