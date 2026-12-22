import { useEffect, useState } from 'react';
import {
  Easing,
  ReduceMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

export type WordTurn = {
  /** 0 is the word in the strip, 1 the word on the face. */
  readonly progress: SharedValue<number>;
  /** True while the word is on its way, when both texts are drawn. */
  readonly turning: boolean;
};

/**
 * Turns the word of a waste or tableau card between its visible strip and its face whenever `onFace`
 * changes. A change during a turn continues from where the word is. A newly mounted card is at rest,
 * and so is every card when `dealKey` changes (a restarted level).
 */
export function useWordTurn(onFace: boolean, durationMs: number, dealKey = 0): WordTurn {
  const progress = useSharedValue(onFace ? 1 : 0);
  const [turn, setTurn] = useState({ onFace, turning: false, durationMs, dealKey });
  // Set during render, so the first frame of a change already shows both words.
  if (turn.dealKey !== dealKey) {
    setTurn({ onFace, turning: false, durationMs, dealKey });
  } else if (turn.onFace !== onFace) {
    setTurn({ onFace, turning: true, durationMs, dealKey });
  }

  useEffect(() => {
    if (!turn.turning) {
      // Also stops a turn that a new deal interrupts, so the next one starts from the right end.
      progress.set(turn.onFace ? 1 : 0);
      return;
    }
    // Ignored when the direction has changed since this turn finished.
    const end = (reachedFace: boolean) =>
      setTurn((now) => (now.onFace === reachedFace ? { ...now, turning: false } : now));
    const { onFace: toFace, durationMs: duration } = turn;
    progress.set(
      withTiming(
        toFace ? 1 : 0,
        // The turn always plays (ADR-0025).
        { duration, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never },
        (finished) => {
          'worklet';
          if (finished) scheduleOnRN(end, toFace);
        },
      ),
    );
  }, [turn, progress]);

  return { progress, turning: turn.turning };
}
