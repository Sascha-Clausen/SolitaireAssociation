import { createContext, useContext } from 'react';
import type { CardId } from '@/domain/value-objects/card-id';
import type { Refusal } from '../models/refusal';

/** What the running effects ask of the real cards and slots. */
export type BoardEffects = {
  /** Cards drawn by the flight layer, so their real views are hidden. */
  readonly flyingCardIds: ReadonlySet<CardId>;
  /** Slots whose card or completion shows at the landing. */
  readonly hiddenSlots: ReadonlySet<number>;
  /** True while cards fly onto an empty draw pile, which shows its empty place until one lands. */
  readonly pileWaiting: boolean;
  readonly refusal: Refusal | null;
  /** The selected card and every card it would carry. */
  readonly liftedCardIds: ReadonlySet<CardId>;
};

export const NO_BOARD_EFFECTS: BoardEffects = {
  flyingCardIds: new Set(),
  hiddenSlots: new Set(),
  pileWaiting: false,
  refusal: null,
  liftedCardIds: new Set(),
};

export const BoardEffectsContext = createContext<BoardEffects>(NO_BOARD_EFFECTS);

export function useBoardEffects(): BoardEffects {
  return useContext(BoardEffectsContext);
}
