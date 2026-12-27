import { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';
import type { CardId } from '@/domain/value-objects/card-id';
import { DRAW_TURN_MS } from '../layout/draw-turn';
import type { WasteCardViewModel, WastePileViewModel } from '../selectors/game-view-model';

export type WasteFan = {
  /** The oldest card a draw pushed out of the fan, shown until the next one covers it. */
  readonly leaving: WasteCardViewModel | null;
  /** 0 to 1 while the older cards slide to make room, else `null`. */
  readonly slide: Animated.Value | null;
  /** The card that came back into the fan after a draw was undone; the others slide back. */
  readonly returned: CardId | null;
};

type FanState = WasteFan & { readonly pile: WastePileViewModel };

/** The card that a draw pushed out of a full fan. */
function pushedOut(before: WastePileViewModel, after: WastePileViewModel, drawnCardId: CardId) {
  const oldest = before.cards[0];
  return after.topCardId === drawnCardId &&
    oldest !== undefined &&
    after.cards.every((card) => card.id !== oldest.id)
    ? oldest
    : null;
}

/** The card that shows again when the top card of a full fan goes back to the draw pile. */
function cameBack(before: WastePileViewModel, after: WastePileViewModel, undrawn: CardId) {
  return before.topCardId === undrawn
    ? (after.cards.find((card) => before.cards.every((old) => old.id !== card.id))?.id ?? null)
    : null;
}

/** How the older waste cards make room for a card drawn onto a full fan, and close up again. */
export function useWasteFan(
  pile: WastePileViewModel,
  drawnCardId: CardId | null,
  undrawnCardId: CardId | null = null,
): WasteFan {
  const [fan, setFan] = useState<FanState>({ pile, leaving: null, slide: null, returned: null });
  // Set during render, so the first frame already shows the cards where they come from.
  if (fan.pile.topCardId !== pile.topCardId) {
    const leaving = drawnCardId === null ? null : pushedOut(fan.pile, pile, drawnCardId);
    const returned = undrawnCardId === null ? null : cameBack(fan.pile, pile, undrawnCardId);
    const slides = leaving !== null || returned !== null;
    setFan({ pile, leaving, returned, slide: slides ? new Animated.Value(0) : null });
  }

  const { slide } = fan;
  useEffect(() => {
    if (slide === null) {
      return;
    }
    const animation = Animated.timing(slide, {
      toValue: 1,
      duration: DRAW_TURN_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) {
        setFan((now) =>
          now.slide === slide ? { ...now, leaving: null, returned: null, slide: null } : now,
        );
      }
    });
    return () => animation.stop();
  }, [slide]);

  return fan;
}
