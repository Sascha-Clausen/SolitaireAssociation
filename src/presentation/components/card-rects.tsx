import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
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

/** A place on the board that a card can travel from or to. */
export type BoardPlace =
  /** A tableau or waste card. */
  | { readonly kind: 'card'; readonly cardId: CardId }
  | { readonly kind: 'slot'; readonly slotIndex: number }
  | { readonly kind: 'drawPile' };

export type BoardRects = CardRects & {
  readonly registerPlace: (place: BoardPlace) => (node: ViewNode | null) => void;
  /** Synchronous; `null` when the place is not on the board or cannot be measured. */
  readonly measureNow: (place: BoardPlace) => Rect | null;
  /** Like `measureNow`, for any other view. */
  readonly measureViewNow: (ref: ViewRef) => Rect | null;
};

const NOWHERE: BoardRects = {
  register: () => () => undefined,
  measure: () => Promise.resolve(null),
  measureView: () => Promise.resolve(null),
  registerPlace: () => () => undefined,
  measureNow: () => null,
  measureViewNow: () => null,
};

const CardRectsContext = createContext<CardRects | BoardRects>(NOWHERE);

function keyOf(place: BoardPlace): string {
  switch (place.kind) {
    case 'card':
      return `card:${place.cardId}`;
    case 'slot':
      return `slot:${place.slotIndex}`;
    case 'drawPile':
      return 'drawPile';
  }
}

function measureNode(node: ViewNode): Promise<Rect | null> {
  return new Promise((resolve) => {
    node.measureInWindow((x, y, width, height) => {
      resolve(width > 0 && height > 0 ? { x, y, width, height } : null);
    });
  });
}

/** React Native 0.88 measures synchronously; the Jest view mock does not have the method. */
function measureNodeNow(node: ViewNode): Rect | null {
  const measurable = node as unknown as { getBoundingClientRect?: () => Rect };
  if (typeof measurable.getBoundingClientRect !== 'function') {
    return null;
  }
  const { x, y, width, height } = measurable.getBoundingClientRect();
  return width > 0 && height > 0 ? { x, y, width, height } : null;
}

/** Creates the registry of the board's places. */
export function useBoardRects(): BoardRects {
  const nodes = useRef(new Map<string, ViewNode>());
  // One callback per place: a new one on each render would make React detach and attach the view.
  const callbacks = useRef(new Map<string, (node: ViewNode | null) => void>());
  const [rects] = useState<BoardRects>(() => {
    const registerPlace: BoardRects['registerPlace'] = (place) => {
      const key = keyOf(place);
      let callback = callbacks.current.get(key);
      if (callback === undefined) {
        callback = (node: ViewNode | null) => {
          if (node === null) {
            nodes.current.delete(key);
          } else {
            nodes.current.set(key, node);
          }
        };
        callbacks.current.set(key, callback);
      }
      return callback;
    };
    return {
      registerPlace,
      register: (cardId) => registerPlace({ kind: 'card', cardId }),
      measure: (cardId) => {
        const node = nodes.current.get(keyOf({ kind: 'card', cardId }));
        return node ? measureNode(node) : Promise.resolve(null);
      },
      measureView: (ref) => (ref.current ? measureNode(ref.current) : Promise.resolve(null)),
      measureNow: (place) => {
        const node = nodes.current.get(keyOf(place));
        return node ? measureNodeNow(node) : null;
      },
      measureViewNow: (ref) => (ref.current ? measureNodeNow(ref.current) : null),
    };
  });
  return rects;
}

export type CardRectsProviderProps = {
  /** The registry to share with code outside the board; the provider makes its own without it. */
  readonly value?: BoardRects;
  readonly children: ReactNode;
};

/** Keeps the views of the board's places, so effects can travel between them. */
export function CardRectsProvider({ value, children }: CardRectsProviderProps) {
  const own = useBoardRects();
  return <CardRectsContext.Provider value={value ?? own}>{children}</CardRectsContext.Provider>;
}

export function useCardRects(): CardRects {
  return useContext(CardRectsContext);
}

/** The board's places. A context that only knows cards has no other places. */
export function useBoardPlaces(): BoardRects {
  const rects = useContext(CardRectsContext);
  const full = 'measureNow' in rects ? rects : null;
  const merged = useMemo(() => full ?? { ...NOWHERE, ...rects }, [full, rects]);
  return merged;
}

/** A ref callback that hands the node to both refs. */
export function useJoinedRef(
  ref: ViewRef,
  callback: (node: ViewNode | null) => void,
): (node: ViewNode | null) => void {
  return useCallback(
    (node: ViewNode | null) => {
      ref.current = node;
      callback(node);
    },
    [ref, callback],
  );
}

export { CardRectsContext };
