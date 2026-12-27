import { act, renderHook } from '@testing-library/react-native';
import { createRef, type ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import type { CardId } from '@/domain/value-objects/card-id';
import { DragProvider, useDrag, type ViewRef } from '@/presentation/drag/drag-context';
import { DEFAULT_APP_OPTIONS } from '@/presentation/options/app-options';
import {
  DEFAULT_DRAG_CONFIG,
  dragConfigOf,
  type DragConfig,
} from '@/presentation/drag/drag-config';
import type { Rect } from '@/presentation/drag/drop-zones';
import type { AimReport } from '@/presentation/drag/throw-aim';
import type { DropResult } from '@/presentation/hooks/use-game';
import type { Destination } from '@/presentation/models/destination';
import type { CardViewModel } from '@/presentation/selectors/game-view-model';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const CARD_A = 'card-a' as CardId;
const CARD_B = 'card-b' as CardId;
const COL_0: Destination = { kind: 'tableau', columnIndex: 0 };
const COL_1: Destination = { kind: 'tableau', columnIndex: 1 };

const card = (id: CardId): CardViewModel => ({
  id,
  kind: 'word',
  label: id,
  faceUp: true,
  selected: true,
  draggable: true,
  dragStackCardIds: [id],
});

// Source centre is (125, 135).
const SOURCE: Rect = { x: 100, y: 100, width: 50, height: 70 };

function setup(options?: { carried?: readonly CardId[] | null; dropResult?: DropResult }) {
  const rects = new Map<ViewRef, Rect>();
  const onDragStart = jest.fn((_id: CardId) =>
    options?.carried === undefined ? ([CARD_A] as readonly CardId[]) : options.carried,
  );
  const onDrop = jest.fn(async (_d: Destination | null) => options?.dropResult ?? 'moved');
  const onDragCancel = jest.fn();
  const measure = jest.fn(async (ref: ViewRef): Promise<Rect | null> => rects.get(ref) ?? null);
  const providerProps: {
    blocked?: boolean;
    resetKey?: string;
    config?: DragConfig;
    onAim?: (report: AimReport) => void;
  } = {};
  const wrapper = ({ children }: { children: ReactNode }) => (
    <TestSafeArea>
      <DragProvider
        onDragStart={onDragStart}
        onDrop={onDrop}
        onDragCancel={onDragCancel}
        measure={measure}
        {...providerProps}
      >
        {children}
      </DragProvider>
    </TestSafeArea>
  );
  const sourceRef = createRef<ViewRef['current']>();
  rects.set(sourceRef, SOURCE);
  return { rects, onDragStart, onDrop, onDragCancel, measure, wrapper, sourceRef, providerProps };
}

const startInput = (sourceRef: ViewRef) => ({
  cards: [card(CARD_A), card(CARD_B)],
  sourceRef,
  cardWidth: 50,
  cardHeight: 70,
});

describe('drag config', () => {
  it('takes the drag tunables from the options', () => {
    expect(dragConfigOf({ ...DEFAULT_APP_OPTIONS, dragMinDistance: 12 })).toEqual({
      minDistance: 12,
      snapBackMs: 180,
      ghostScale: 1.05,
      throwSpeed: 900,
      throwAngle: 30,
      nearMiss: 1,
      throwFlightMs: 260,
      tiltDegrees: 10,
      spinDegrees: 15,
      landingBounce: 0.08,
      slowdown: 1,
      runSpacing: 0.25,
      help: true,
    });
    expect(dragConfigOf(DEFAULT_APP_OPTIONS, false).help).toBe(false);
    expect(DEFAULT_DRAG_CONFIG.minDistance).toBe(7);
  });

  it('is the default config unless the provider is given one', async () => {
    const t = setup({});
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    expect(result.current.config).toEqual(DEFAULT_DRAG_CONFIG);

    const config = { ...DEFAULT_DRAG_CONFIG, minDistance: 3, snapBackMs: 400, ghostScale: 1.2 };
    const u = setup({});
    u.providerProps.config = config;
    const { result: configured } = await renderHook(() => useDrag(), { wrapper: u.wrapper });
    expect(configured.current.config).toEqual(config);
  });
});

describe('DragProvider', () => {
  it('refuses to start when onDragStart returns null', async () => {
    const t = setup({ carried: null });
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });

    let started = true;
    await act(async () => {
      started = result.current.startDrag(startInput(t.sourceRef));
    });

    expect(started).toBe(false);
    expect(t.onDragStart).toHaveBeenCalledWith(CARD_A);
    expect(result.current.isDragging).toBe(false);
    expect(result.current.activeDrag).toBeNull();
  });

  it('starts a drag and marks the carried cards', async () => {
    const t = setup({ carried: [CARD_A, CARD_B] });
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });

    let started = false;
    await act(async () => {
      started = result.current.startDrag(startInput(t.sourceRef));
    });

    expect(started).toBe(true);
    expect(result.current.isDragging).toBe(true);
    expect(result.current.isCarried(CARD_A)).toBe(true);
    expect(result.current.isCarried(CARD_B)).toBe(true);
    expect(result.current.isCarried('other' as CardId)).toBe(false);
    expect(result.current.activeDrag).toMatchObject({
      cardId: CARD_A,
      carriedIds: [CARD_A, CARD_B],
      cardWidth: 50,
      cardHeight: 70,
      phase: 'dragging',
    });
  });

  it('refuses a second drag while one is active', async () => {
    const t = setup();
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });

    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });
    let second = true;
    await act(async () => {
      second = result.current.startDrag(startInput(t.sourceRef));
    });

    expect(second).toBe(false);
    expect(t.onDragStart).toHaveBeenCalledTimes(1);
  });

  it.each([
    { motion: 'snap-back', phase: 'returning', dropResult: 'rejected' as const, landed: false },
    { motion: 'flight', phase: 'flying', dropResult: 'moved' as const, landed: true },
  ])('ends a running $motion when a new drag starts', async ({ phase, dropResult, landed }) => {
    const t = setup({ dropResult });
    t.onDragStart.mockImplementation((id) => [id]);
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    const zone = createRef<ViewRef['current']>();
    t.rects.set(zone, { x: 200, y: 100, width: 50, height: 70 });
    await act(async () => {
      result.current.registerZone({ destination: COL_1, ref: zone, legalRef: { current: true } });
    });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });
    await act(async () => {
      await result.current.finishDrag({ x: 50, y: 0 }); // a near miss: redirected to the zone
    });
    expect(result.current.activeDrag?.phase).toBe(phase);

    let started = false;
    await act(async () => {
      started = result.current.startDrag({ ...startInput(t.sourceRef), grabIndex: 1 });
    });

    expect(started).toBe(true);
    expect(result.current.activeDrag).toMatchObject({ cardId: CARD_B, phase: 'dragging' });
    expect(result.current.isCarried(CARD_A)).toBe(false);
    expect(result.current.isLanded(CARD_A)).toBe(landed);

    // The end of the old motion can still arrive; it must not end the new drag.
    await act(async () => {
      result.current.endReturn();
    });
    expect(result.current.activeDrag).toMatchObject({ cardId: CARD_B, phase: 'dragging' });
  });

  it('keeps a running snap-back when the new drag is refused', async () => {
    const t = setup({ dropResult: 'rejected' });
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });
    await act(async () => {
      await result.current.finishDrag({ x: 0, y: 0 });
    });
    t.onDragStart.mockReturnValue(null);

    let started = true;
    await act(async () => {
      started = result.current.startDrag(startInput(t.sourceRef));
    });

    expect(started).toBe(false);
    expect(result.current.activeDrag).toMatchObject({ cardId: CARD_A, phase: 'returning' });
  });

  describe('a drag cancelled between its release and its drop', () => {
    /** Releases A while its measuring still waits, then cancels it, as a new level does. */
    async function cancelReleased() {
      const t = setup({ dropResult: 'rejected' });
      t.onDragStart.mockImplementation((id) => [id]);
      let finishMeasuring = () => {};
      const measuring = new Promise<null>((resolve) => {
        finishMeasuring = () => resolve(null);
      });
      const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
      // The first measurement of a drag is the board clip.
      t.measure.mockReturnValueOnce(measuring);
      let released!: Promise<DropResult>;
      await act(async () => {
        result.current.startDrag(startInput(t.sourceRef));
      });
      await act(async () => {
        released = result.current.finishDrag({ x: 0, y: 0 });
      });
      await act(async () => result.current.cancelDrag());
      const settle = async () => {
        let dropped: DropResult | undefined;
        await act(async () => {
          finishMeasuring();
          dropped = await released;
        });
        return dropped;
      };
      return { t, result, settle };
    }

    it('drops nothing and does not bring the card back', async () => {
      const { t, result, settle } = await cancelReleased();

      expect(await settle()).toBe('cancelled');

      expect(t.onDrop).not.toHaveBeenCalled();
      expect(result.current.activeDrag).toBeNull();
    });

    it('leaves the next drag alone', async () => {
      const { t, result, settle } = await cancelReleased();
      await act(async () => {
        result.current.startDrag({ ...startInput(t.sourceRef), grabIndex: 1 });
      });

      await settle();

      expect(t.onDrop).not.toHaveBeenCalled();
      expect(result.current.activeDrag).toMatchObject({ cardId: CARD_B, phase: 'dragging' });
    });
  });

  it('leaves the next drag alone when a drop settles after its drag was cancelled', async () => {
    const t = setup();
    t.onDragStart.mockImplementation((id) => [id]);
    let settleDrop: (result: DropResult) => void = () => {};
    t.onDrop.mockReturnValueOnce(
      new Promise((resolve) => {
        settleDrop = resolve;
      }),
    );
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });
    let released!: Promise<DropResult>;
    await act(async () => {
      released = result.current.finishDrag({ x: 0, y: 0 });
    });
    expect(t.onDrop).toHaveBeenCalledTimes(1);
    await act(async () => result.current.cancelDrag());
    await act(async () => {
      result.current.startDrag({ ...startInput(t.sourceRef), grabIndex: 1 });
    });

    await act(async () => {
      settleDrop('moved');
      await released;
    });

    expect(result.current.activeDrag).toMatchObject({ cardId: CARD_B, phase: 'dragging' });
  });

  it('drops onto the registered zone under the centre of the dragged card', async () => {
    const t = setup();
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    const zone0 = createRef<ViewRef['current']>();
    const zone1 = createRef<ViewRef['current']>();
    t.rects.set(zone0, { x: 0, y: 0, width: 200, height: 300 });
    t.rects.set(zone1, { x: 200, y: 0, width: 200, height: 300 });
    await act(async () => {
      result.current.registerZone({ destination: COL_0, ref: zone0 });
      result.current.registerZone({ destination: COL_1, ref: zone1 });
    });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });

    let outcome: DropResult = 'cancelled';
    await act(async () => {
      outcome = await result.current.finishDrag({ x: 100, y: 0 }); // centre -> (225, 135)
    });

    expect(t.onDrop).toHaveBeenCalledWith(COL_1);
    expect(outcome).toBe('moved');
  });

  it('reports a release once, before the drop', async () => {
    const t = setup();
    const calls: string[] = [];
    const reports: AimReport[] = [];
    t.providerProps.onAim = (report) => {
      calls.push('aim');
      reports.push(report);
    };
    t.onDrop.mockImplementation(async () => {
      calls.push('drop');
      return 'moved';
    });
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });

    await act(async () => {
      await result.current.finishDrag({ x: 100, y: 0 }, { x: 2000, y: 0 });
    });

    expect(calls).toEqual(['aim', 'drop']);
    expect(reports[0]).toMatchObject({
      point: { x: 225, y: 135 },
      velocity: { x: 2000, y: 0 },
      fast: true,
    });
  });

  it('reports nothing for a cancelled drag', async () => {
    const t = setup();
    const onAim = jest.fn();
    t.providerProps.onAim = onAim;
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });

    await act(async () => result.current.cancelDrag());

    expect(onAim).not.toHaveBeenCalled();
  });

  it('stops hit-testing a zone after it unregisters', async () => {
    const t = setup();
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    const zone0 = createRef<ViewRef['current']>();
    t.rects.set(zone0, { x: 0, y: 0, width: 200, height: 300 });
    let unregister = () => {};
    await act(async () => {
      unregister = result.current.registerZone({ destination: COL_0, ref: zone0 });
    });
    await act(async () => unregister());
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });

    await act(async () => {
      await result.current.finishDrag({ x: 0, y: 0 });
    });

    expect(t.onDrop).toHaveBeenCalledWith(null);
  });

  it('dispatches null when the drop is over no zone', async () => {
    const t = setup();
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    const zone0 = createRef<ViewRef['current']>();
    t.rects.set(zone0, { x: 0, y: 0, width: 50, height: 50 });
    await act(async () => {
      result.current.registerZone({ destination: COL_0, ref: zone0 });
    });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });

    await act(async () => {
      await result.current.finishDrag({ x: 0, y: 0 });
    });

    expect(t.onDrop).toHaveBeenCalledWith(null);
  });

  it('ignores the part of a zone that is clipped out by its clip view', async () => {
    const t = setup();
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    const zone0 = createRef<ViewRef['current']>();
    const clip = createRef<ViewRef['current']>();
    t.rects.set(zone0, { x: 0, y: 0, width: 200, height: 300 });
    t.rects.set(clip, { x: 0, y: 200, width: 200, height: 100 }); // excludes y=135
    t.rects.set(result.current.boardClipRef, { x: 0, y: 0, width: 400, height: 800 });
    await act(async () => {
      result.current.registerZone({ destination: COL_0, ref: zone0, clipRef: clip });
    });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });

    await act(async () => {
      await result.current.finishDrag({ x: 0, y: 0 });
    });

    expect(t.onDrop).toHaveBeenCalledWith(null);
  });

  it('extends a zone down to the bottom of its clip when extendToClipBottom is set', async () => {
    const t = setup();
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    const zone0 = createRef<ViewRef['current']>();
    const clip = createRef<ViewRef['current']>();
    t.rects.set(zone0, { x: 0, y: 0, width: 200, height: 50 }); // too short to reach y=135
    t.rects.set(clip, { x: 0, y: 0, width: 400, height: 600 });
    t.rects.set(result.current.boardClipRef, { x: 0, y: 0, width: 400, height: 800 });
    await act(async () => {
      result.current.registerZone({
        destination: COL_0,
        ref: zone0,
        clipRef: clip,
        extendToClipBottom: true,
      });
    });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });

    await act(async () => {
      await result.current.finishDrag({ x: 0, y: 0 });
    });

    expect(t.onDrop).toHaveBeenCalledWith(COL_0);
  });

  it('clears the drag at once after a moved drop', async () => {
    const t = setup({ dropResult: 'moved' });
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });

    await act(async () => {
      await result.current.finishDrag({ x: 0, y: 0 });
    });

    expect(result.current.activeDrag).toBeNull();
    expect(result.current.isDragging).toBe(false);
    expect(result.current.isCarried(CARD_A)).toBe(false);
  });

  it.each(['incorrect', 'rejected', 'cancelled'] as const)(
    'returns the card after a %s drop until endReturn',
    async (dropResult) => {
      const t = setup({ dropResult });
      const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
      await act(async () => {
        result.current.startDrag(startInput(t.sourceRef));
      });

      let outcome: DropResult = 'moved';
      await act(async () => {
        outcome = await result.current.finishDrag({ x: 0, y: 0 });
      });

      expect(outcome).toBe(dropResult);
      expect(result.current.isDragging).toBe(true);
      expect(result.current.activeDrag?.phase).toBe('returning');

      await act(async () => result.current.endReturn());

      expect(result.current.activeDrag).toBeNull();
      expect(result.current.isDragging).toBe(false);
    },
  );

  it('cancels the drop without calling onDrop when the source cannot be measured', async () => {
    const t = setup();
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    const zone0 = createRef<ViewRef['current']>();
    t.rects.set(zone0, { x: 0, y: 0, width: 200, height: 300 });
    t.rects.delete(t.sourceRef);
    await act(async () => {
      result.current.registerZone({ destination: COL_0, ref: zone0 });
    });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });

    let outcome: DropResult = 'moved';
    await act(async () => {
      outcome = await result.current.finishDrag({ x: 10, y: 10 });
    });

    expect(outcome).toBe('cancelled');
    expect(t.onDrop).not.toHaveBeenCalled();
    expect(result.current.activeDrag?.phase).toBe('returning');

    await act(async () => result.current.endReturn());

    expect(result.current.activeDrag).toBeNull();
  });

  it('excludes a zone that cannot be measured from hit-testing', async () => {
    const t = setup();
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    const unmeasured = createRef<ViewRef['current']>();
    const zone1 = createRef<ViewRef['current']>();
    t.rects.set(zone1, { x: 100, y: 100, width: 100, height: 100 });
    await act(async () => {
      result.current.registerZone({ destination: COL_0, ref: unmeasured });
      result.current.registerZone({ destination: COL_1, ref: zone1 });
    });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });

    await act(async () => {
      await result.current.finishDrag({ x: 0, y: 0 });
    });

    expect(t.onDrop).toHaveBeenCalledWith(COL_1);
  });

  it('returns cancelled without calling onDrop when no drag is active', async () => {
    const t = setup();
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });

    let outcome: DropResult = 'moved';
    await act(async () => {
      outcome = await result.current.finishDrag({ x: 0, y: 0 });
    });

    expect(outcome).toBe('cancelled');
    expect(t.onDrop).not.toHaveBeenCalled();
  });

  it('cancels immediately, notifies onDragCancel and never drops', async () => {
    const t = setup();
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });

    await act(async () => result.current.cancelDrag());

    expect(t.onDragCancel).toHaveBeenCalledTimes(1);
    expect(t.onDrop).not.toHaveBeenCalled();
    expect(result.current.activeDrag).toBeNull();
    expect(result.current.isDragging).toBe(false);
  });
});

describe('DragProvider blocked and resetKey', () => {
  it('cancels an active drag when blocked flips to true', async () => {
    const t = setup();
    const { result, rerender } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });
    expect(result.current.isDragging).toBe(true);

    t.providerProps.blocked = true;
    await rerender(undefined);

    expect(t.onDragCancel).toHaveBeenCalledTimes(1);
    expect(t.onDrop).not.toHaveBeenCalled();
    expect(result.current.activeDrag).toBeNull();
    expect(result.current.isDragging).toBe(false);
  });

  it('does not cancel when blocked flips to true with no active drag', async () => {
    const t = setup();
    const { rerender } = await renderHook(() => useDrag(), { wrapper: t.wrapper });

    t.providerProps.blocked = true;
    await rerender(undefined);

    expect(t.onDragCancel).not.toHaveBeenCalled();
  });

  it('refuses to start while blocked and starts again once unblocked', async () => {
    const t = setup();
    t.providerProps.blocked = true;
    const { result, rerender } = await renderHook(() => useDrag(), { wrapper: t.wrapper });

    let started = true;
    await act(async () => {
      started = result.current.startDrag(startInput(t.sourceRef));
    });

    expect(started).toBe(false);
    expect(t.onDragStart).not.toHaveBeenCalled();
    expect(result.current.isDragging).toBe(false);

    t.providerProps.blocked = false;
    await rerender(undefined);
    await act(async () => {
      started = result.current.startDrag(startInput(t.sourceRef));
    });

    expect(started).toBe(true);
    expect(t.onDragStart).toHaveBeenCalledTimes(1);
  });

  it('cancels an active drag when resetKey changes', async () => {
    const t = setup();
    t.providerProps.resetKey = 'level-1';
    const { result, rerender } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });

    t.providerProps.resetKey = 'level-2';
    await rerender(undefined);

    expect(t.onDragCancel).toHaveBeenCalledTimes(1);
    expect(result.current.activeDrag).toBeNull();
    expect(result.current.isDragging).toBe(false);
  });

  it('keeps an active drag when a rerender leaves resetKey unchanged', async () => {
    const t = setup();
    t.providerProps.resetKey = 'level-1';
    const { result, rerender } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });

    await rerender(undefined);

    expect(t.onDragCancel).not.toHaveBeenCalled();
    expect(result.current.isDragging).toBe(true);
  });
});

describe('DragProvider AppState', () => {
  let handlers: ((status: AppStateStatus) => void)[];
  let remove: jest.Mock;

  beforeEach(() => {
    handlers = [];
    remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _event: string,
      handler: (status: AppStateStatus) => void,
    ) => {
      handlers.push(handler);
      return { remove };
    }) as never);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const emit = async (status: AppStateStatus) => {
    await act(async () => {
      handlers.forEach((handler) => handler(status));
    });
  };

  it.each(['background', 'inactive'] as const)(
    'cancels an active drag when the app becomes %s',
    async (status) => {
      const t = setup();
      const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
      await act(async () => {
        result.current.startDrag(startInput(t.sourceRef));
      });

      await emit(status);

      expect(t.onDragCancel).toHaveBeenCalledTimes(1);
      expect(t.onDrop).not.toHaveBeenCalled();
      expect(result.current.activeDrag).toBeNull();
      expect(result.current.isDragging).toBe(false);
    },
  );

  it('does nothing when no drag is active or the app becomes active', async () => {
    const t = setup();
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });

    await emit('background');
    expect(t.onDragCancel).not.toHaveBeenCalled();

    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });
    await emit('active');

    expect(t.onDragCancel).not.toHaveBeenCalled();
    expect(result.current.isDragging).toBe(true);
  });

  it('removes the AppState listener on unmount', async () => {
    const t = setup();
    const { unmount } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    expect(handlers.length).toBeGreaterThan(0);

    await unmount();

    expect(remove).toHaveBeenCalled();
  });
});

describe('useDrag outside a DragProvider', () => {
  it('gives translation values that support get and set', async () => {
    const { result } = await renderHook(() => useDrag());

    expect(result.current.translationX.get()).toBe(0);
    expect(() => result.current.translationY.set(5)).not.toThrow();
  });
});

describe('DragProvider throw and near miss', () => {
  // Source centre (125, 135). Column 0 sits to the left, column 1 to the right and is legal.
  async function setupThrow(help = true) {
    const t = setup();
    t.providerProps.config = { ...DEFAULT_DRAG_CONFIG, help };
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    const zone0 = createRef<ViewRef['current']>();
    const zone1 = createRef<ViewRef['current']>();
    t.rects.set(zone0, { x: 0, y: 300, width: 100, height: 300 });
    t.rects.set(zone1, { x: 400, y: 100, width: 100, height: 300 });
    await act(async () => {
      result.current.registerZone({ destination: COL_0, ref: zone0, legalRef: { current: false } });
      result.current.registerZone({ destination: COL_1, ref: zone1, legalRef: { current: true } });
    });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });
    return { t, result };
  }

  it('sends a fast flick over empty felt to the legal column in its direction', async () => {
    const { t, result } = await setupThrow();
    await act(async () => {
      await result.current.finishDrag({ x: 20, y: 0 }, { x: 2000, y: 0 });
    });
    expect(t.onDrop).toHaveBeenCalledWith(COL_1);
    expect(result.current.activeDrag).toMatchObject({
      phase: 'flying',
      flight: { x: 325, y: 115 },
    });
  });

  it('snaps back when nothing legal lies in the flick direction', async () => {
    const { t, result } = await setupThrow();
    await act(async () => {
      await result.current.finishDrag({ x: 20, y: 0 }, { x: -2000, y: 0 });
    });
    expect(t.onDrop).toHaveBeenCalledWith(null);
  });

  it('forgives a slow drop just beside a legal column', async () => {
    const { t, result } = await setupThrow();
    await act(async () => {
      await result.current.finishDrag({ x: 240, y: 0 }); // centre (365, 135): 35 pt left of the legal column
    });
    expect(t.onDrop).toHaveBeenCalledWith(COL_1);
  });

  it('does nothing special with Drag help off', async () => {
    const { t, result } = await setupThrow(false);
    await act(async () => {
      await result.current.finishDrag({ x: 20, y: 0 }, { x: 2000, y: 0 });
    });
    expect(t.onDrop).toHaveBeenCalledWith(null);
  });

  // Column 1 is one card tall (50 × 70) at (400, 100), either empty or holding a single card. The
  // strip of a 50-point card is 20 points.
  async function throwOntoOneCardColumn(empty: boolean, grabIndex: number) {
    const t = setup();
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    const zone = createRef<ViewRef['current']>();
    t.rects.set(zone, { x: 400, y: 100, width: 50, height: 70 });
    await act(async () => {
      result.current.registerZone({
        destination: COL_1,
        ref: zone,
        extendToClipBottom: true,
        legalRef: { current: true },
        emptyRef: { current: empty },
      });
    });
    await act(async () => {
      result.current.startDrag({ ...startInput(t.sourceRef), grabIndex });
    });
    await act(async () => {
      await result.current.finishDrag({ x: 20, y: 0 }, { x: 2000, y: 0 });
    });
    return result.current.activeDrag;
  }

  it.each([
    { where: 'on the placeholder of an empty column', empty: true, grabIndex: 0, y: 0 },
    { where: 'one strip below the last card of a column', empty: false, grabIndex: 0, y: 20 },
    { where: 'as a whole stack on an empty column', empty: true, grabIndex: 1, y: 20 },
    { where: 'as a whole stack below the last card', empty: false, grabIndex: 1, y: 40 },
  ])('lands a thrown card $where', async ({ empty, grabIndex, y }) => {
    expect(await throwOntoOneCardColumn(empty, grabIndex)).toMatchObject({
      phase: 'flying',
      flight: { x: 300, y },
    });
  });

  it('does not fly a thrown card onto a foundation slot; the slot animates itself', async () => {
    const t = setup();
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    const slot = createRef<ViewRef['current']>();
    t.rects.set(slot, { x: 400, y: 100, width: 100, height: 100 });
    await act(async () => {
      result.current.registerZone({
        destination: { kind: 'foundation', slotIndex: 0 },
        ref: slot,
        legalRef: { current: true },
      });
    });
    await act(async () => {
      result.current.startDrag(startInput(t.sourceRef));
    });
    await act(async () => {
      await result.current.finishDrag({ x: 20, y: 0 }, { x: 2000, y: 0 });
    });
    expect(t.onDrop).toHaveBeenCalledWith({ kind: 'foundation', slotIndex: 0 });
    expect(result.current.activeDrag).toBeNull();
  });
});
