import { createContext, useContext } from 'react';
import type { TablePhase } from '../models/table-motion';

/** The table phase of the classic board. At rest outside a provider. */
export const TablePhaseContext = createContext<TablePhase>('rest');

export function useTablePhase(): TablePhase {
  return useContext(TablePhaseContext);
}
