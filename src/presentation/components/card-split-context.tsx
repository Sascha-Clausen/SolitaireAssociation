import { createContext, useContext, type ReactNode } from 'react';
import { DEFAULT_CARD_SPLIT_SCALE } from '../layout/card-label';

const CardSplitContext = createContext(DEFAULT_CARD_SPLIT_SCALE);

/** Hands the **Break words below** option to every card below it (`docs/game-rules.md` §12.4). */
export function CardSplitProvider({ scale, children }: { scale: number; children: ReactNode }) {
  return <CardSplitContext.Provider value={scale}>{children}</CardSplitContext.Provider>;
}

/** The share of its size below which a card word splits; the default outside a provider. */
export function useCardSplitScale(): number {
  return useContext(CardSplitContext);
}
