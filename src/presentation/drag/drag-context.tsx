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
import { useTableauStripOf } from '../components/tableau-strip-context';
import { RUN_FOLD_MS } from '../layout/run-fold';
import { findDropTarget, type DropZone, type Point, type Rect } from './drop-zones';
import { explainAim, type AimReport } from './throw-aim';

export type ViewNode = ComponentRef<typeof View>;
export type ViewRef = RefObject<ViewNode | null>;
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
  readonly phase: 'dragging' | 'returning' | 'flying';
  /** For a flying card: the translation, from where it was picked up, where it lands. */
  readonly flight?: Point;
};

export type ZoneRegistration = {
  readonly destination: Destination;
  readonly ref: ViewRef;
  readonly clipRef?: ViewRef;
  readonly extendToClipBottom?: boolean;
  /** Whether the dragged cards may legally move here, read when the card is released. */
  readonly legalRef?: RefObject<boolean>;
  /** Whether the column holds no cards, read when a drag starts: a card lands on its top. */
  readonly emptyRef?: RefObject<boolean>;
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
  /** The sideways speed of the finger, in points per second; the ghost tilts with it. */
  readonly velocityX: SharedValue<number>;
  readonly isCarried: (id: CardId) => boolean;
  /** True for the cards of the last 'moved' drop, so they skip the enter animation. */
  readonly isLanded: (id: CardId) => boolean;
  /** The run just dropped on a column, while it spreads out; bottom to top, else empty. */
  readonly landingRun: readonly CardId[];
  readonly boardClipRef: ScrollRef;
  readonly measure: (ref: ViewRef) => Promise<Rect | null>;
  readonly registerZone: (zone: ZoneRegistration) => () => void;
  readonly startDrag: (input: StartDragInput) => boolean;
  /** Releases the card with the finger's translation and velocity (points, points/second). */
  readonly finishDrag: (translation: Point, velocity?: Point) => Promise<DropResult>;
  readonly endReturn: () => void;
  readonly cancelDrag: () => void;
  readonly config: DragConfig;
};

const inertSharedValue = (): SharedValue<number> =>
  ({ value: 0, get: () => 0, set: () => {} }) as unknown as SharedValue<number>;

const NO_CARDS: readonly CardId[] = [];

const inertValue = (): DragContextValue => ({
  isEnabled: false,
  isDragging: false,
  activeDrag: null,
  translationX: inertSharedValue(),
  translationY: inertSharedValue(),
  velocityX: inertSharedValue(),
  isCarried: () => false,
  isLanded: () => false,
  landingRun: NO_CARDS,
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
  readonly registrations: readonly ZoneRegistration[];
};

type Props = {
  readonly children: ReactNode;
  readonly onDragStart: (cardId: CardId) => readonly CardId[] | null;
  readonly onDrop: (destination: Destination | null) => Promise<DropResult>;
  readonly onDragCancel?: () => void;
  /** Hears how each release was aimed, before the drop (the Throw lab's overlay). */
  readonly onAim?: (report: AimReport) => void;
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
  onAim,
  measure = defaultMeasure,
  blocked = false,
  resetKey,
  config = DEFAULT_DRAG_CONFIG,
}: Props) {
  const tableauStripOf = useTableauStripOf();
  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);
  const [landedIds, setLandedIds] = useState<readonly CardId[]>([]);
  const [landingRun, setLandingRun] = useState<readonly CardId[]>(NO_CARDS);
  const activeRef = useRef<ActiveDrag | null>(null);
  const zonesRef = useRef(new Set<ZoneRegistration>());
  const snapshotRef = useRef<Promise<Snapshot> | null>(null);
  const boardClipRef = useRef<ScrollRef['current']>(null);
  const translationX = useSharedValue(0);
  const translationY = useSharedValue(0);
  const velocityX = useSharedValue(0);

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
    async (
      sourceRef: ViewRef,
      registrations: readonly ZoneRegistration[],
      cardWidth: number,
      cardHeight: number,
    ): Promise<Snapshot> => {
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
          // An empty column measures one card, like a column of one card, so only `emptyRef` tells
          // them apart: a card lands on the placeholder, or one strip below the last card.
          const lastCardCenterY = (measured?.y ?? 0) + (measured?.height ?? 0) - cardHeight / 2;
          const columnLandY = zone.emptyRef?.current
            ? (measured?.y ?? 0) + cardHeight / 2
            : lastCardCenterY + tableauStripOf(cardWidth);
          const land: Point = {
            x: (measured?.x ?? 0) + (measured?.width ?? 0) / 2,
            y: zone.extendToClipBottom ? columnLandY : rect.y + rect.height / 2,
          };
          return { destination: zone.destination, rect, clip, land };
        }),
      );
      return { source, zones, registrations };
    },
    [measure, tableauStripOf],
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
      setLandingRun(NO_CARDS);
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
      const snapshot = takeSnapshot(
        input.sourceRef,
        [...zonesRef.current],
        input.cardWidth,
        input.cardHeight,
      );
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
    async (translation: Point, velocity: Point = { x: 0, y: 0 }): Promise<DropResult> => {
      const drag = activeRef.current;
      const pending = snapshotRef.current;
      if (!drag || !pending) return 'cancelled';
      const { source, zones: measured, registrations } = await pending;
      if (!source) {
        update({ ...drag, origin: source, phase: 'returning' });
        return 'cancelled';
      }
      const center = { x: source.x + source.width / 2, y: source.y + source.height / 2 };
      const point = { x: center.x + translation.x, y: center.y + translation.y };
      const zones = measured.map((zone, index) => ({
        ...zone,
        legal: registrations[index]?.legalRef?.current ?? false,
      }));
      const report = explainAim(point, velocity, zones, findDropTarget(center, zones), {
        minSpeed: config.throwSpeed,
        coneDegrees: config.throwAngle,
        nearRadius: config.nearMiss * drag.cardWidth,
        help: config.help,
      });
      const { destination, redirected } = report.aim;
      onAim?.(report);
      const result = await onDrop(destination);
      if (result === 'moved') {
        const land = zones.find((zone) => zone.destination === destination)?.land;
        // A foundation slot plays its own join or completion animation, so the ghost must not
        // linger over it: only a tableau landing flies.
        if (redirected && land && destination?.kind === 'tableau') {
          // `land` is for the first carried card; the grabbed card sits `grabIndex` strips lower.
          const grabOffset = (drag.grabIndex ?? 0) * tableauStripOf(drag.cardWidth);
          update({
            ...drag,
            origin: source,
            phase: 'flying',
            flight: { x: land.x - center.x, y: land.y + grabOffset - center.y },
          });
        } else {
          setLandedIds(drag.carriedIds);
          if (destination?.kind === 'tableau' && drag.carriedIds.length > 1) {
            setLandingRun(drag.carriedIds);
          }
          update(null);
        }
      } else {
        update({ ...drag, origin: source, phase: 'returning' });
      }
      return result;
    },
    [onDrop, onAim, update, config, tableauStripOf],
  );

  const endReturn = useCallback(() => {
    const drag = activeRef.current;
    if (drag?.phase === 'flying') setLandedIds(drag.carriedIds);
    update(null);
  }, [update]);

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

  useEffect(() => {
    if (landingRun.length === 0) return;
    const timeout = setTimeout(() => setLandingRun(NO_CARDS), RUN_FOLD_MS);
    return () => clearTimeout(timeout);
  }, [landingRun]);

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
      velocityX,
      isCarried,
      isLanded,
      landingRun,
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
      velocityX,
      isCarried,
      isLanded,
      landingRun,
      registerZone,
      startDrag,
      finishDrag,
      endReturn,
      cancelDrag,
    ],
  );

  return <DragContext.Provider value={value}>{children}</DragContext.Provider>;
}
