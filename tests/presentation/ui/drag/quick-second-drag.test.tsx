import { useEffect } from 'react';
import { Text } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import type { CardId } from '@/domain/value-objects/card-id';
import { DragProvider, useDrag } from '@/presentation/drag/drag-context';
import { DraggableCard } from '@/presentation/drag/draggable-card';
import { DragLayer } from '@/presentation/drag/drag-layer';
import type { CardViewModel } from '@/presentation/selectors/game-view-model';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const A = 'card-a' as CardId;
const B = 'card-b' as CardId;

const makeCard = (id: CardId): CardViewModel => ({
  id,
  kind: 'word',
  label: id,
  faceUp: true,
  selected: false,
  draggable: true,
  dragStackCardIds: [id],
});

let drag!: ReturnType<typeof useDrag>;

function Probe() {
  const dragApi = useDrag();
  useEffect(() => {
    drag = dragApi;
  });
  return <Text testID="probe">{dragApi.activeDrag?.cardId ?? 'idle'}</Text>;
}

const probe = () => screen.getByTestId('probe').props.children;

async function setup() {
  const onDragStart = jest.fn((id: CardId): readonly CardId[] | null => [id]);
  await render(
    <TestSafeArea>
      <DragProvider
        onDragStart={onDragStart}
        onDrop={async () => 'rejected'}
        measure={async () => ({ x: 0, y: 0, width: 50, height: 70 })}
      >
        <Probe />
        {[A, B].map((id) => (
          <DraggableCard
            key={id}
            card={makeCard(id)}
            stackCards={[makeCard(id)]}
            cardWidth={50}
            cardHeight={70}
          >
            <Text>content</Text>
          </DraggableCard>
        ))}
        <DragLayer />
      </DragProvider>
    </TestSafeArea>,
  );
  return { onDragStart };
}

const start = async (id: CardId) => {
  let started = false;
  await act(async () => {
    const input = { cards: [makeCard(id)], sourceRef: { current: null } };
    started = drag.startDrag({ ...input, cardWidth: 50, cardHeight: 70 });
  });
  return started;
};

const moveTo = (x: number) =>
  act(async () => {
    drag.translationX.set(x);
    drag.translationY.set(x);
  });

const release = (x: number) =>
  act(async () => {
    await drag.finishDrag({ x, y: x });
  });

/** A whole pan of the card's own gesture; the drag provider refuses or accepts it. */
const pan = (id: CardId, x: number) =>
  act(async () => {
    fireGestureHandler(getByGestureTestId(`drag-card-${id}`), [
      { oldState: 0, state: 2 },
      { oldState: 2, state: 4 },
      { oldState: 4, state: 4, translationX: x, translationY: x },
      { oldState: 4, state: 5, translationX: x, translationY: x },
    ]);
  });

const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await act(async () => {});
};

describe('a second drag during the snap-back', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  const releaseA = async () => {
    await start(A);
    await moveTo(80);
    await release(80);
    await advance(60);
    expect(drag.activeDrag).toMatchObject({ cardId: A, phase: 'returning' });
  };

  it('takes over, stays with the finger, and snaps back on its own', async () => {
    await setup();
    await releaseA();

    expect(await start(B)).toBe(true);
    await moveTo(60);
    await advance(500);
    expect(probe()).toBe(B);
    expect(drag.translationX.get()).toBe(60);

    await release(60);
    await advance(500);
    expect(probe()).toBe('idle');
  });

  it('snaps back even when it starts and ends before the next render', async () => {
    await setup();
    await releaseA();

    await act(async () => {
      const input = { cards: [makeCard(B)], sourceRef: { current: null } };
      drag.startDrag({ ...input, cardWidth: 50, cardHeight: 70 });
      await drag.finishDrag({ x: 60, y: 60 });
    });
    await advance(500);

    expect(probe()).toBe('idle');
  });

  it('lets the returning card arrive when the second drag is refused', async () => {
    const { onDragStart } = await setup();
    await releaseA();
    onDragStart.mockReturnValue(null);

    await pan(B, 60);
    await advance(500);

    expect(probe()).toBe('idle');
  });

  it('does not move the card another finger is dragging', async () => {
    await setup();
    await start(A);
    await moveTo(80);

    await pan(B, 300);

    expect(probe()).toBe(A);
    expect(drag.translationX.get()).toBe(80);
  });
});
