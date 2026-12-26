import { act, render, screen } from '@testing-library/react-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { getAnimatedStyle } from 'react-native-reanimated';
import type { CardId } from '@/domain/value-objects/card-id';
import { TableauColumnView } from '@/presentation/components/tableau-column-view';
import { DragProvider, useDrag, type ViewRef } from '@/presentation/drag/drag-context';
import type { Rect } from '@/presentation/drag/drop-zones';
import { useDropZone } from '@/presentation/drag/use-drop-zone';
import type { DropResult } from '@/presentation/hooks/use-game';
import { tableauStripHeight } from '@/presentation/layout/card-layout';
import { closedCardStep, RUN_FOLD_MS } from '@/presentation/layout/run-fold';
import type { Destination } from '@/presentation/models/destination';
import type {
  CardViewModel,
  TableauColumnViewModel,
} from '@/presentation/selectors/game-view-model';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const A = 'card-a' as CardId;
const B = 'card-b' as CardId;
const C = 'card-c' as CardId;
const X = 'card-x' as CardId;
const RUN = [A, B, C] as const;
const W = 50;
const H = 70;
const SOURCE: Rect = { x: 0, y: 300, width: W, height: H };
const CLOSING = tableauStripHeight(W) - closedCardStep(tableauStripHeight(W), 0.25);
/** The spread's first offsets: the lowest card is in place, the others lie closed on it. */
const CLOSED = [0, -CLOSING, -2 * CLOSING];

const card = (id: CardId, run: readonly CardId[]): CardViewModel => ({
  id,
  kind: 'word',
  label: id,
  faceUp: true,
  selected: false,
  draggable: true,
  dragStackCardIds: run,
});

const column = (columnIndex: number, ids: readonly CardId[]): TableauColumnViewModel => ({
  columnIndex,
  cards: ids.map((id) => card(id, ids.includes(A) ? RUN : [id])),
  isEmpty: ids.length === 0,
  topCardId: ids.at(-1) ?? null,
  validDestination: true,
  pulseKey: null,
  pulseCardIds: [],
});

type Board = readonly (readonly CardId[])[];
const BEFORE: Board = [RUN, [X], []];
const AFTER: Board = [[], [X, ...RUN], []];

const rectFor = (testID: string | undefined): Rect | null => {
  if (testID === 'foundation') return { x: 0, y: 0, width: 90, height: 100 };
  const match = /^tableau-column-(\d+)$/.exec(testID ?? '');
  return match ? { x: Number(match[1]) * 100, y: 300, width: 90, height: 200 } : null;
};

const measure = async (ref: ViewRef): Promise<Rect | null> => {
  const node = ref.current as unknown as { props?: { testID?: string } } | null;
  if (!node) return null;
  return node.props?.testID === 'source' ? SOURCE : rectFor(node.props?.testID);
};

let drag!: ReturnType<typeof useDrag>;
let sourceRef!: ViewRef;
let setBoard!: (board: Board) => void;

function Harness() {
  const [board, set] = useState<Board>(BEFORE);
  const api = useDrag();
  const ref: ViewRef = useRef(null);
  const foundationRef = useDropZone({ kind: 'foundation', slotIndex: 0 }, { legal: true });
  useEffect(() => {
    drag = api;
    sourceRef = ref;
    setBoard = set;
  }, [api]);
  return (
    <>
      <View ref={ref} testID="source" collapsable={false} />
      <View ref={foundationRef} testID="foundation" collapsable={false} />
      {board.map((ids, index) => (
        <TableauColumnView key={index} column={column(index, ids)} cardWidth={W} cardHeight={H} />
      ))}
    </>
  );
}

const animated = getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>;
const offsets = (ids: readonly CardId[] = RUN): number[] =>
  ids.map((id) => {
    const transform = animated(screen.getByTestId(`landing-spread-${id}`)).transform;
    // `+ 0` turns -0 into 0.
    return (transform as { translateY: number }[])[0].translateY + 0;
  });

const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await act(async () => {});
};

async function setup(onDrop: (destination: Destination | null) => Promise<DropResult>) {
  await render(
    <TestSafeArea>
      <DragProvider onDragStart={(id) => (id === X ? [X] : RUN)} onDrop={onDrop} measure={measure}>
        <Harness />
      </DragProvider>
    </TestSafeArea>,
  );
}

const start = async (ids: readonly CardId[] = RUN) => {
  await act(async () => {
    drag.startDrag({
      cards: ids.map((id) => card(id, ids)),
      sourceRef,
      cardWidth: W,
      cardHeight: H,
    });
  });
};

const finish = async (x: number, y = 0) => {
  await act(async () => {
    await drag.finishDrag({ x, y });
  });
};

/** From the source centre (25, 335) into column 1. */
const INTO_COLUMN = 100;

describe('landing spread', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('starts closed around the lowest card when the board re-renders with the drop', async () => {
    await setup(async () => {
      setBoard(AFTER);
      return 'moved';
    });
    await start();
    await finish(INTO_COLUMN);

    expect(offsets()).toEqual(CLOSED);

    await advance(RUN_FOLD_MS + 20);
    offsets().forEach((offset) => expect(offset).toBeCloseTo(0));
  });

  it('starts closed when the board re-renders before the drop resolves', async () => {
    let resolve!: (result: DropResult) => void;
    await setup(
      () =>
        new Promise<DropResult>((done) => {
          resolve = done;
        }),
    );
    await start();
    let pending!: Promise<DropResult>;
    await act(async () => {
      pending = drag.finishDrag({ x: INTO_COLUMN, y: 0 });
    });

    await act(async () => setBoard(AFTER));
    expect(offsets()).toEqual(CLOSED);
    await advance(RUN_FOLD_MS * 2);
    // Still hidden and carried, so it waits closed.
    expect(offsets()).toEqual(CLOSED);

    await act(async () => {
      resolve('moved');
      await pending;
    });
    await advance(RUN_FOLD_MS + 20);
    offsets().forEach((offset) => expect(offset).toBeCloseTo(0));
  });

  it('finishes the spread when another drag starts meanwhile', async () => {
    await setup(async () => {
      setBoard(AFTER);
      return 'moved';
    });
    await start();
    await finish(INTO_COLUMN);
    await advance(48);

    await start([X]);
    expect(drag.landingRun).toEqual([]);
    await advance(16);
    const front = offsets()[2];
    expect(front).toBeLessThan(-1);
    expect(front).toBeGreaterThan(CLOSED[2]);

    await advance(RUN_FOLD_MS);
    offsets().forEach((offset) => expect(offset).toBeCloseTo(0));
  });

  it('does not spread after a drop that flies to its column', async () => {
    await setup(async () => 'moved');
    await start();
    // Just below column 1, so the drop is forgiven and the run flies.
    await finish(INTO_COLUMN, 190);
    expect(drag.activeDrag?.phase).toBe('flying');
    await act(async () => setBoard(AFTER));
    await advance(1000);
    // No ghost here to end the flight.
    await act(async () => drag.endReturn());

    expect(drag.landingRun).toEqual([]);
    offsets().forEach((offset) => expect(offset).toBeCloseTo(0));
  });

  it('keeps no landing run after a foundation drop', async () => {
    await setup(async () => 'moved');
    await start();
    await finish(0, -285);

    expect(drag.activeDrag).toBeNull();
    expect(drag.landingRun).toEqual([]);
  });

  it('keeps the landing run empty for a single card', async () => {
    await setup(async () => 'moved');
    await start([X]);
    await finish(0);

    expect(drag.activeDrag).toBeNull();
    expect(drag.landingRun).toEqual([]);
  });

  it('does not spread after a tap move', async () => {
    await setup(async () => 'moved');

    await act(async () => setBoard(AFTER));

    expect(offsets()).toEqual([0, 0, 0]);
  });

  it('does not spread again on an undo after the spread has finished', async () => {
    await setup(async () => {
      setBoard(AFTER);
      return 'moved';
    });
    await start();
    await finish(INTO_COLUMN);
    await advance(RUN_FOLD_MS + 20);
    expect(drag.landingRun).toEqual([]);

    await act(async () => setBoard(BEFORE));

    expect(offsets()).toEqual([0, 0, 0]);
  });
});
