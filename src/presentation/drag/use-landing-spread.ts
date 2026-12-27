import { useEffect, useRef, useState } from 'react';
import {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import type { CardId } from '@/domain/value-objects/card-id';
import { closedCardOffset, RUN_FOLD_MS } from '../layout/run-fold';
import { useTableauStrip } from '../components/tableau-strip-context';
import { useDrag } from './drag-context';

/**
 * The style that slides a tableau card out of a run that was just dropped: the lowest card is in
 * its place at once and the others spread from it.
 */
export function useLandingSpread(cardId: CardId, cardWidth: number) {
  const { activeDrag, landingRun, config } = useDrag();
  const stripHeight = useTableauStrip(cardWidth);
  const landing = landingRun.includes(cardId);
  // The new board may render before the drop ends the drag: the card then mounts hidden and still
  // carried, and waits closed for `landingRun`.
  const inHand = activeDrag?.phase === 'dragging' && activeDrag.carriedIds.includes(cardId);
  // Decided once at mount: a dropped card always mounts anew in its column.
  const [offset] = useState(() => {
    const run = landing ? landingRun : inHand ? activeDrag.carriedIds : [];
    return closedCardOffset(Math.max(0, run.indexOf(cardId)), 0, stripHeight, config.runSpacing);
  });
  const fold = useSharedValue(landing || inHand ? 1 : 0);
  const spreading = useRef(false);

  useEffect(() => {
    if (landing) {
      spreading.current = true;
      fold.set(
        withTiming(0, {
          duration: RUN_FOLD_MS,
          easing: Easing.out(Easing.cubic),
          reduceMotion: ReduceMotion.Never,
        }),
      );
    } else if (!inHand && !spreading.current) {
      // The drop flew or was rejected, so nothing spreads. A spread that has started runs to its
      // end by itself, also when the next drag clears `landingRun` early.
      fold.set(0);
    }
  }, [landing, inHand, fold]);

  return useAnimatedStyle(() => ({ transform: [{ translateY: offset * fold.get() }] }));
}
