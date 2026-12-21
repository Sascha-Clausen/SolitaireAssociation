import { useCallback, useRef, useState } from 'react';

/** The Send back pick: whether the next tap on a slot sends it back (`docs/game-rules.md` §12.2). */
export type SendBackPick = {
  readonly picking: boolean;
  /** Read in handlers, before React re-renders. */
  readonly pickingRef: { readonly current: boolean };
  readonly setPicking: (next: boolean) => void;
  /** Ends a pick that is on, and says whether there was one. */
  readonly cancelPick: () => boolean;
  /** Clears React pick state during a session-key render reset without mutating refs. */
  readonly resetPickState: () => void;
  /** Clears the synchronous pick ref when a new session takes over. */
  readonly clearPickingRef: () => void;
};

export function useSendBackPick(): SendBackPick {
  const [picking, setPickingState] = useState(false);
  const pickingRef = useRef(false);
  const setPicking = useCallback((next: boolean) => {
    pickingRef.current = next;
    setPickingState(next);
  }, []);
  const cancelPick = useCallback(() => {
    if (!pickingRef.current) {
      return false;
    }
    setPicking(false);
    return true;
  }, [setPicking]);
  const resetPickState = useCallback(() => setPickingState(false), []);
  const clearPickingRef = useCallback(() => {
    pickingRef.current = false;
  }, []);
  return { picking, pickingRef, setPicking, cancelPick, resetPickState, clearPickingRef };
}
