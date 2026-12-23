import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { Selection } from '../models/selection';
import { useResetOnChange } from './use-reset-on-change';

/**
 * What the next tap on the board acts on: the selected card, or the category Send back returns
 * (`docs/game-rules.md` §12.2). Never both.
 */
export type BoardPick =
  { readonly kind: 'card'; readonly selection: Selection } | { readonly kind: 'send-back' };

export type BoardPickHandle = {
  readonly pick: BoardPick | null;
  /** The pick as of now. Handlers use it, because two taps can come before React re-renders. */
  readonly getPick: () => BoardPick | null;
  readonly selectCard: (selection: Selection) => void;
  readonly startSendBack: () => void;
  readonly clearPick: () => void;
  /** Ends a Send back pick that is on, and says whether there was one. A selected card stays. */
  readonly endSendBack: () => boolean;
};

export function useBoardPick(sessionKey: string): BoardPickHandle {
  const [pick, setPickState] = useState<BoardPick | null>(null);
  const pickRef = useRef<BoardPick | null>(null);
  useResetOnChange(sessionKey, () => setPickState(null));
  // A ref must not change during render. A layout effect clears it before the next event.
  useLayoutEffect(() => {
    pickRef.current = null;
  }, [sessionKey]);

  const setPick = useCallback((next: BoardPick | null) => {
    pickRef.current = next;
    setPickState(next);
  }, []);
  const getPick = useCallback(() => pickRef.current, []);
  const selectCard = useCallback(
    (selection: Selection) => setPick({ kind: 'card', selection }),
    [setPick],
  );
  const startSendBack = useCallback(() => setPick({ kind: 'send-back' }), [setPick]);
  const clearPick = useCallback(() => setPick(null), [setPick]);
  const endSendBack = useCallback(() => {
    if (pickRef.current?.kind !== 'send-back') {
      return false;
    }
    setPick(null);
    return true;
  }, [setPick]);

  return { pick, getPick, selectCard, startSendBack, clearPick, endSendBack };
}
