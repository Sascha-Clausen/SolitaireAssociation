import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { tableauStripHeight } from '../layout/card-layout';

type StripOf = (cardWidth: number) => number;

const TableauStripContext = createContext<StripOf>(tableauStripHeight);

/** Hands the strip every covered tableau card shows (`BoardLayout.stripHeight`) to the board. */
export function TableauStripProvider({
  height,
  children,
}: {
  readonly height: number;
  readonly children: ReactNode;
}) {
  const stripOf = useCallback(() => height, [height]);
  return <TableauStripContext.Provider value={stripOf}>{children}</TableauStripContext.Provider>;
}

/** The strip for a card width that is only known later; outside a board, the regular one. */
export function useTableauStripOf(): StripOf {
  return useContext(TableauStripContext);
}

/** The strip of a covered tableau card, which is also how far apart the cards of a column lie. */
export function useTableauStrip(cardWidth: number): number {
  return useTableauStripOf()(cardWidth);
}
