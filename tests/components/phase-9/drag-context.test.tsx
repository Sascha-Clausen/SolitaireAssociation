import { act, renderHook } from '@testing-library/react-native';
import { createRef, type ReactNode } from 'react';
import type { CardId } from '@/domain/value-objects/card-id';
import { DragProvider, useDrag, type ViewRef } from '@/presentation/drag/drag-context';
import { dragConfig } from '@/presentation/drag/drag-config';
import type { Rect } from '@/presentation/drag/drop-zones';
import type { DropResult } from '@/presentation/hooks/use-game';
import type { Destination } from '@/presentation/models/destination';
import type { CardViewModel } from '@/presentation/selectors/game-view-model';
import { TestSafeArea } from '../test-utils';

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
  const measure = jest.fn(async (ref: ViewRef) => rects.get(ref) ?? null);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <TestSafeArea>
      <DragProvider
        onDragStart={onDragStart}
        onDrop={onDrop}
        onDragCancel={onDragCancel}
        measure={measure}
      >
        {children}
      </DragProvider>
    </TestSafeArea>
  );
  const sourceRef = createRef<ViewRef['current']>();
  rects.set(sourceRef, SOURCE);
  return { rects, onDragStart, onDrop, onDragCancel, wrapper, sourceRef };
}

const startInput = (sourceRef: ViewRef) => ({
  cards: [card(CARD_A), card(CARD_B)],
  sourceRef,
  cardWidth: 50,
  cardHeight: 70,
});

describe('dragConfig', () => {
  it('holds the drag tunables in one place', () => {
    expect(dragConfig).toEqual({ minDistance: 7, snapBackMs: 180, ghostScale: 1.05 });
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
