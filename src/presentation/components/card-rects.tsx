import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from 'react';
import type { CardId } from '@/domain/value-objects/card-id';
import type { ViewNode, ViewRef } from '../drag/drag-context';
import type { Rect } from '../drag/drop-zones';

/** Where a card is on the screen, for effects that travel between two cards. */
export type CardRects = {
  /** The ref callback of the view that holds a card; pass it as `ref`. */
  readonly register: (cardId: CardId) => (node: ViewNode | null) => void;
  /** The card's rectangle in window coordinates, or `null` when it is not on the board. */
  readonly measure: (cardId: CardId) => Promise<Rect | null>;
  /** The rectangle of any other view, in window coordinates. */
  readonly measureView: (ref: ViewRef) => Promise<Rect | null>;
};

const NOWHERE: CardRects = {
  register: () => () => undefined,
  measure: () => Promise.resolve(null),
  measureView: () => Promise.resolve(null),
};

const CardRectsContext = createContext<CardRects>(NOWHERE);

function measureNode(node: ViewNode): Promise<Rect | null> {
  return new Promise((resolve) => {
    node.measureInWindow((x, y, width, height) => {
      resolve(width > 0 && height > 0 ? { x, y, width, height } : null);
    });
  });
}

/** Keeps the views of the cards on the board, so a key can fly from its card to its lock. */
export function CardRectsProvider({ children }: { readonly children: ReactNode }) {
  const nodes = useRef(new Map<CardId, ViewNode>());
  // One callback per card: a new one on each render would make React detach and attach the view.
  const callbacks = useRef(new Map<CardId, (node: ViewNode | null) => void>());
  const register = useCallback((cardId: CardId) => {
    let callback = callbacks.current.get(cardId);
    if (callback === undefined) {
      callback = (node: ViewNode | null) => {
        if (node === null) {
          nodes.current.delete(cardId);
        } else {
          nodes.current.set(cardId, node);
        }
      };
      callbacks.current.set(cardId, callback);
    }
    return callback;
  }, []);
  const measure = useCallback((cardId: CardId): Promise<Rect | null> => {
    const node = nodes.current.get(cardId);
    return node ? measureNode(node) : Promise.resolve(null);
  }, []);
  const measureView = useCallback(
    (ref: ViewRef): Promise<Rect | null> =>
      ref.current ? measureNode(ref.current) : Promise.resolve(null),
    [],
  );
  const value = useMemo(
    () => ({ register, measure, measureView }),
    [register, measure, measureView],
  );
  return <CardRectsContext.Provider value={value}>{children}</CardRectsContext.Provider>;
}

export function useCardRects(): CardRects {
  return useContext(CardRectsContext);
}

export { CardRectsContext };
