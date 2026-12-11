import {
  createContext,
  createRef,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { AppState, ScrollView, View } from 'react-native';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import type { CardId } from '@/domain/value-objects/card-id';
import type { DropResult } from '@/presentation/hooks/use-game';
import type { Destination } from '@/presentation/models/destination';
import type { CardViewModel } from '@/presentation/selectors/game-view-model';
import { DEFAULT_DRAG_CONFIG, type DragConfig } from './drag-config';
import { findDropTarget, type DropZone, type Point, type Rect } from './drop-zones';

export type ViewRef = RefObject<ComponentRef<typeof View> | null>;
/** A scroll view ref; it is also usable wherever a `ViewRef` is expected, for measuring. */
export type ScrollRef = RefObject<ComponentRef<typeof ScrollView> | null>;

export type ActiveDrag = {
  readonly cardId: CardId;
  readonly carriedIds: readonly CardId[];
  readonly cards: readonly CardViewModel[];
  readonly grabIndex?: number;
  readonly origin: Rect | null;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly phase: 'dragging' | 'returning';
};

export type ZoneRegistration = {
  readonly destination: Destination;
  readonly ref: ViewRef;
  readonly clipRef?: ViewRef;
  readonly extendToClipBottom?: boolean;
};

export type StartDragInput = {
  readonly cards: readonly CardViewModel[];
  /** The index in `cards` of the card the player grabbed; defaults to the first card. */
  readonly grabIndex?: number;
  readonly sourceRef: ViewRef;
  readonly cardWidth: number;
  readonly cardHeight: number;
};

export type DragContextValue = {
  /** False outside a `DragProvider`, where cards render without gesture handling. */
  readonly isEnabled: boolean;
  readonly isDragging: boolean;
  readonly activeDrag: ActiveDrag | null;
  readonly translationX: SharedValue<number>;
  readonly translationY: SharedValue<number>;
  readonly isCarried: (id: CardId) => boolean;
  /** True for the cards of the last 'moved' drop, so they skip the enter animation. */
  readonly isLanded: (id: CardId) => boolean;
  readonly boardClipRef: ScrollRef;
  readonly measure: (ref: ViewRef) => Promise<Rect | null>;
  readonly registerZone: (zone: ZoneRegistration) => () => void;
  readonly startDrag: (input: StartDragInput) => boolean;
  readonly finishDrag: (translation: Point) => Promise<DropResult>;
  readonly endReturn: () => void;
  readonly cancelDrag: () => void;
  readonly config: DragConfig;
};

const inertSharedValue = (): SharedValue<number> =>
  ({ value: 0, get: () => 0, set: () => {} }) as unknown as SharedValue<number>;

const inertValue = (): DragContextValue => ({
  isEnabled: false,
  isDragging: false,
  activeDrag: null,
  translationX: inertSharedValue(),
  translationY: inertSharedValue(),
  isCarried: () => false,
  isLanded: () => false,
  boardClipRef: createRef<ScrollRef['current']>(),
  measure: async () => null,
  registerZone: () => () => {},
  startDrag: () => false,
  finishDrag: async () => 'cancelled',
  endReturn: () => {},
  cancelDrag: () => {},
  config: DEFAULT_DRAG_CONFIG,
});

const DragContext = createContext<DragContextValue>(inertValue());

export const useDrag = (): DragContextValue => useContext(DragContext);

const defaultMeasure = (ref: ViewRef): Promise<Rect | null> =>
  new Promise((resolve) => {
    const node = ref.current;
    if (!node) {
      resolve(null);
      return;
    }
    node.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });

const intersect = (a: Rect | null, b: Rect | null): Rect | undefined => {
  if (!a || !b) return a ?? b ?? undefined;
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  return { x, y, width: Math.max(0, right - x), height: Math.max(0, bottom - y) };
};

type Snapshot = {
  readonly source: Rect | null;
  readonly zones: readonly DropZone[];
};

type Props = {
  readonly children: ReactNode;
  readonly onDragStart: (cardId: CardId) => readonly CardId[] | null;
  readonly onDrop: (destination: Destination | null) => Promise<DropResult>;
  readonly onDragCancel?: () => void;
  readonly measure?: (ref: ViewRef) => Promise<Rect | null>;
  readonly blocked?: boolean;
  readonly resetKey?: string;
  /** Start distance, snap-back time and ghost scale; defaults to `DEFAULT_DRAG_CONFIG`. */
  readonly config?: DragConfig;
};

export function DragProvider({
  children,
  onDragStart,
  onDrop,
  onDragCancel,
  measure = defaultMeasure,
  blocked = false,
  resetKey,
  config = DEFAULT_DRAG_CONFIG,
}: Props) {
  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);
  const [landedIds, setLandedIds] = useState<readonly CardId[]>([]);
  const activeRef = useRef<ActiveDrag | null>(null);
  const zonesRef = useRef(new Set<ZoneRegistration>());
  const snapshotRef = useRef<Promise<Snapshot> | null>(null);
  const boardClipRef = useRef<ScrollRef['current']>(null);
  const translationX = useSharedValue(0);
  const translationY = useSharedValue(0);

  const update = useCallback((next: ActiveDrag | null) => {
    activeRef.current = next;
    setActiveDrag(next);
  }, []);

  const registerZone = useCallback((zone: ZoneRegistration) => {
    zonesRef.current.add(zone);
    return () => {
      zonesRef.current.delete(zone);
    };
  }, []);

  const takeSnapshot = useCallback(
    async (sourceRef: ViewRef, registrations: readonly ZoneRegistration[]): Promise<Snapshot> => {
      const board = await measure(boardClipRef);
      const source = await measure(sourceRef);
      const zones = await Promise.all(
        registrations.map(async (zone): Promise<DropZone> => {
          const measured = await measure(zone.ref);
          const ownClip = zone.clipRef ? await measure(zone.clipRef) : null;
          const clip = intersect(ownClip, board);
          let rect = measured ?? { x: 0, y: 0, width: 0, height: 0 };
          if (zone.extendToClipBottom && ownClip) {
            rect = { ...rect, height: ownClip.y + ownClip.height - rect.y };
          }
          return { destination: zone.destination, rect, clip };
        }),
      );
      return { source, zones };
    },
    [measure],
  );

  const startDrag = useCallback(
    (input: StartDragInput): boolean => {
      if (blocked || activeRef.current) return false;
      const grabIndex = input.grabIndex ?? 0;
      const grabbedId = input.cards[grabIndex].id;
      const carriedIds = onDragStart(grabbedId);
      if (!carriedIds) return false;
      translationX.set(0);
      translationY.set(0);
      setLandedIds([]);
      update({
        cardId: grabbedId,
        carriedIds,
        cards: input.cards,
        grabIndex,
        origin: null,
        cardWidth: input.cardWidth,
        cardHeight: input.cardHeight,
        phase: 'dragging',
      });
      const snapshot = takeSnapshot(input.sourceRef, [...zonesRef.current]);
      snapshotRef.current = snapshot;
      void snapshot.then(({ source }) => {
        const current = activeRef.current;
        if (snapshotRef.current === snapshot && current && current.origin === null) {
          update({ ...current, origin: source });
        }
      });
      return true;
    },
    [blocked, onDragStart, takeSnapshot, translationX, translationY, update],
  );

  const finishDrag = useCallback(
    async (translation: Point): Promise<DropResult> => {
      const drag = activeRef.current;
      const pending = snapshotRef.current;
      if (!drag || !pending) return 'cancelled';
      const { source, zones } = await pending;
      if (!source) {
        update({ ...drag, origin: source, phase: 'returning' });
        return 'cancelled';
      }
      const point = {
        x: source.x + source.width / 2 + translation.x,
        y: source.y + source.height / 2 + translation.y,
      };
      const result = await onDrop(findDropTarget(point, zones));
      if (result === 'moved') {
        setLandedIds(drag.carriedIds);
        update(null);
      } else {
        update({ ...drag, origin: source, phase: 'returning' });
      }
      return result;
    },
    [onDrop, update],
  );

  const endReturn = useCallback(() => update(null), [update]);

  const cancelDrag = useCallback(() => {
    onDragCancel?.();
    update(null);
  }, [onDragCancel, update]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (status) => {
      if (status !== 'active' && activeRef.current) cancelDrag();
    });
    return () => sub.remove();
  }, [cancelDrag]);

  const mountedKey = useRef(resetKey);
  useEffect(() => {
    const keyChanged = mountedKey.current !== resetKey;
    mountedKey.current = resetKey;
    if ((blocked || keyChanged) && activeRef.current) cancelDrag();
  }, [blocked, resetKey, cancelDrag]);

  const isCarried = useCallback(
    (id: CardId) => activeDrag?.carriedIds.includes(id) ?? false,
    [activeDrag],
  );

  const isLanded = useCallback((id: CardId) => landedIds.includes(id), [landedIds]);

  const value = useMemo<DragContextValue>(
    () => ({
      isEnabled: true,
      isDragging: activeDrag !== null,
      activeDrag,
      translationX,
      translationY,
      isCarried,
      isLanded,
      boardClipRef,
      measure,
      registerZone,
      startDrag,
      finishDrag,
      endReturn,
      cancelDrag,
      config,
    }),
    [
      config,
      measure,
      activeDrag,
      translationX,
      translationY,
      isCarried,
      isLanded,
      registerZone,
      startDrag,
      finishDrag,
      endReturn,
      cancelDrag,
    ],
  );

  return <DragContext.Provider value={value}>{children}</DragContext.Provider>;
}
