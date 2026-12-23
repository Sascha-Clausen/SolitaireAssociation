import { useCallback, useEffect, useRef, useState } from 'react';
import { DEAL_CAP_MS, FADE_MS } from '../layout/deal-timing';
import {
  tableMotionReducer,
  type DealKind,
  type TableMotionEvent,
  type TableMotionState,
  type TablePhase,
} from '../models/table-motion';
import { useSound } from './use-sound';

export type UseTableMotionResult = {
  readonly phase: TablePhase;
  readonly holding: boolean;
  readonly kind: DealKind;
  /** True for a deal that follows a shuffle. */
  readonly fromCentre: boolean;
  /** Fades the old cards, then calls `onFaded`. Ignored unless the table is at rest. */
  readonly fade: (kind: DealKind, onFaded: () => void) => void;
  /** Shuffles the deck while the next level is searched for. Only from a covered table. */
  readonly shuffle: () => void;
  /** The next board exists now; the deal may start. */
  readonly release: () => void;
  /** Back to rest. Stops a pending fade, so its `onFaded` never runs. */
  readonly reset: () => void;
  /** Ends a deal at once: the skip tap, the end of the animation and the time cap. */
  readonly finish: () => void;
};

/** Drives the table phases of dealing (`docs/game-rules.md` §12.9). */
export function useTableMotion({
  animated,
  initial,
  ready,
}: {
  /** False for the 3D board. */
  readonly animated: boolean;
  /** Read once, at mount. */
  readonly initial: TableMotionState;
  /** The game is loaded and the screen has finished sliding in. */
  readonly ready: boolean;
}): UseTableMotionResult {
  const playSound = useSound();
  const [state, setState] = useState(initial);
  // The newest state, so two calls in one frame see each other.
  const stateRef = useRef(state);
  const fadeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const send = useCallback((event: TableMotionEvent) => {
    stateRef.current = tableMotionReducer(stateRef.current, event);
    setState(stateRef.current);
  }, []);

  const fade = useCallback(
    (kind: DealKind, onFaded: () => void) => {
      if (stateRef.current.phase !== 'rest') {
        return;
      }
      send({ type: 'FADE', kind, animated });
      if (!animated) {
        onFaded();
        return;
      }
      fadeTimer.current = setTimeout(() => {
        send({ type: 'FADED' });
        onFaded();
      }, FADE_MS);
    },
    [animated, send],
  );
  const shuffle = useCallback(() => send({ type: 'SHUFFLE' }), [send]);
  const release = useCallback(() => send({ type: 'RELEASE' }), [send]);
  const reset = useCallback(() => {
    clearTimeout(fadeTimer.current);
    send({ type: 'RESET' });
  }, [send]);
  const finish = useCallback(() => send({ type: 'DEALT' }), [send]);

  useEffect(() => () => clearTimeout(fadeTimer.current), []);

  const { phase, holding, kind, fromCentre } = state;

  useEffect(() => {
    const current = stateRef.current;
    const waiting = current.phase === 'covered' || current.phase === 'shuffling';
    if (!ready || !waiting || current.holding) {
      return;
    }
    // The only place that plays Deal, for both boards.
    if (current.kind === 'new') {
      playSound('deal');
    }
    send({ type: 'READY', animated });
  }, [phase, holding, ready, animated, playSound, send]);

  useEffect(() => {
    if (phase !== 'dealing') {
      return undefined;
    }
    const cap = setTimeout(finish, DEAL_CAP_MS);
    return () => clearTimeout(cap);
  }, [phase, finish]);

  return { phase, holding, kind, fromCentre, fade, shuffle, release, reset, finish };
}
