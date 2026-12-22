import { createContext, useContext } from 'react';
import type { TablePhase } from '../models/table-motion';

export type TableContextValue = {
  readonly phase: TablePhase;
  /** True for a deal that follows a shuffle: the deck covers the draw pile until it ends. */
  readonly fromCentre: boolean;
};

const AT_REST: TableContextValue = { phase: 'rest', fromCentre: false };

/** The table phase of the classic board. At rest outside a provider. */
export const TableMotionContext = createContext<TableContextValue>(AT_REST);

export function useTableMotionPhase(): TableContextValue {
  return useContext(TableMotionContext);
}
