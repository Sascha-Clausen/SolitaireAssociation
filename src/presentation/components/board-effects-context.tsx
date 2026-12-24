import { createContext, useContext } from 'react';
import type { CardId } from '@/domain/value-objects/card-id';

/** What the running effects ask of the real cards and slots. */
export type BoardEffects = {
  /** Cards drawn by the flight layer, so their real views are hidden. */
  readonly flyingCardIds: ReadonlySet<CardId>;
  /** Slots whose card or completion shows at the landing. */
  readonly hiddenSlots: ReadonlySet<number>;
};

export const NO_BOARD_EFFECTS: BoardEffects = {
  flyingCardIds: new Set(),
  hiddenSlots: new Set(),
};

export const BoardEffectsContext = createContext<BoardEffects>(NO_BOARD_EFFECTS);

export function useBoardEffects(): BoardEffects {
  return useContext(BoardEffectsContext);
}
