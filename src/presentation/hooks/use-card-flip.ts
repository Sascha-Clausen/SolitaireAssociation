import { useEffect, useState } from 'react';
import {
  Easing,
  ReduceMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useTableMotionPhase } from '../components/table-motion-context';
import { CARD_FLIP_MS } from '../layout/card-travel-timing';
import type { CardViewModel } from '../selectors/game-view-model';

export type CardSides = {
  /** 0 shows the back, 1 the face. */
  readonly progress: SharedValue<number>;
  readonly flipping: boolean;
  readonly back: CardViewModel;
  readonly face: CardViewModel;
};

/**
 * Turns a card over whenever its `faceUp` changes: to its face when it is uncovered or its lock
 * opens, and back on an undo. A new `dealKey` or a table that is not at rest shows the resting side
 * at once. It must sit above `DraggableCard`, which remounts its content when a card becomes
 * draggable.
 */
export function useCardFlip(card: CardViewModel, dealKey: number): CardSides {
  const { phase } = useTableMotionPhase();
  const progress = useSharedValue(card.faceUp ? 1 : 0);
  const [turn, setTurn] = useState({ card, other: card, flipping: false, dealKey });
  // Set during render, so the first frame of a change already shows both sides.
  if (turn.dealKey !== dealKey || (phase !== 'rest' && turn.flipping)) {
    setTurn({ card, other: card, flipping: false, dealKey });
  } else if (turn.card !== card) {
    const turns = turn.card.faceUp !== card.faceUp && phase === 'rest';
    setTurn({
      card,
      other: turns ? turn.card : turn.other,
      flipping: turns || turn.flipping,
      dealKey,
    });
  }

  const { flipping } = turn;
  const faceUp = card.faceUp;
  useEffect(() => {
    if (!flipping) {
      progress.set(faceUp ? 1 : 0);
      return;
    }
    // Ignored when the card has turned round again since this turn finished.
    const end = (reachedFace: boolean) =>
      setTurn((now) => (now.card.faceUp === reachedFace ? { ...now, flipping: false } : now));
    progress.set(
      withTiming(
        faceUp ? 1 : 0,
        // The flip always plays (ADR-0025).
        {
          duration: CARD_FLIP_MS,
          easing: Easing.out(Easing.quad),
          reduceMotion: ReduceMotion.Never,
        },
        (finished) => {
          'worklet';
          if (finished) scheduleOnRN(end, faceUp);
        },
      ),
    );
  }, [flipping, faceUp, progress]);

  return {
    progress,
    flipping,
    back: card.faceUp ? turn.other : card,
    face: card.faceUp ? card : turn.other,
  };
}
