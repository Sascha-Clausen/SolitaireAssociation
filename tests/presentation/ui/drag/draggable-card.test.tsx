import { useLayoutEffect } from 'react';
import { Text, View } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import type { CardId } from '@/domain/value-objects/card-id';
import { DragProvider, useDrag, type ViewRef } from '@/presentation/drag/drag-context';
import { DraggableCard } from '@/presentation/drag/draggable-card';
import type { Rect } from '@/presentation/drag/drop-zones';
import { useDropZone } from '@/presentation/drag/use-drop-zone';
import type { Destination } from '@/presentation/models/destination';
import type { CardViewModel } from '@/presentation/selectors/game-view-model';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const CARD_A = 'card-a' as CardId;
const COL_0: Destination = { kind: 'tableau', columnIndex: 0 };

const makeCard = (draggable = true): CardViewModel => ({
  id: CARD_A,
  kind: 'word',
  label: 'Apple',
  faceUp: true,
  selected: false,
  draggable,
  dragStackCardIds: [CARD_A],
});

const rects = new Map<ViewRef, Rect>();

function Zone() {
  const ref = useDropZone(COL_0);
  useLayoutEffect(() => {
    rects.set(ref, { x: 0, y: 0, width: 200, height: 300 });
  }, [ref]);
  return <View ref={ref} collapsable={false} testID="zone" />;
}

function Probe() {
  const drag = useDrag();
  return <Text testID="probe">{drag.isDragging ? 'dragging' : 'idle'}</Text>;
}

async function setup(options?: {
  carried?: readonly CardId[] | null;
  draggable?: boolean;
  pendingDrop?: boolean;
}) {
  rects.clear();
  const onDragStart = jest.fn((_id: CardId) =>
    options?.carried === undefined ? ([CARD_A] as readonly CardId[]) : options.carried,
  );
  const onDrop = jest.fn((_d: Destination | null) =>
    options?.pendingDrop ? new Promise<'moved'>(() => {}) : Promise.resolve('moved' as const),
  );
  const onDragCancel = jest.fn();
  // Unregistered refs (the card's own source ref, the board clip) get a huge rect
  // centred on (25, 35): the source is measurable and the board clip never clips a zone.
  const fallback: Rect = { x: -975, y: -965, width: 2000, height: 2000 };
  const measure = async (ref: ViewRef) => rects.get(ref) ?? fallback;
  const card = makeCard(options?.draggable ?? true);
  await render(
    <TestSafeArea>
      <DragProvider
        onDragStart={onDragStart}
        onDrop={onDrop}
        onDragCancel={onDragCancel}
        measure={measure}
      >
        <Zone />
        <Probe />
        <DraggableCard card={card} stackCards={[card]} cardWidth={50} cardHeight={70}>
          <Text>card-content</Text>
        </DraggableCard>
      </DragProvider>
    </TestSafeArea>,
  );
  return { onDragStart, onDrop, onDragCancel };
}

const pan = () => getByGestureTestId(`drag-card-${CARD_A}`);

const fire = async (events: Record<string, number>[]) => {
  await act(async () => {
    fireGestureHandler(pan(), events);
  });
};

const lift = { oldState: 0, state: 2 };
const activate = { oldState: 2, state: 4 };

describe('DraggableCard', () => {
  it('renders its children', async () => {
    await setup();
    expect(screen.getByText('card-content')).toBeTruthy();
  });

  it('lifts: calls onDragStart with the card id and marks the drag active', async () => {
    const t = await setup({ pendingDrop: true });

    await fire([lift, activate]);

    expect(t.onDragStart).toHaveBeenCalledWith(CARD_A);
    expect(screen.getByTestId('probe').props.children).toBe('dragging');
  });

  it('drops on the zone under the release point', async () => {
    const t = await setup();

    await fire([
      lift,
      activate,
      { oldState: 4, state: 4, translationX: 60, translationY: 40 },
      { oldState: 4, state: 5, translationX: 60, translationY: 40 },
    ]);

    expect(t.onDrop).toHaveBeenCalledTimes(1);
    expect(t.onDrop).toHaveBeenCalledWith(COL_0);
  });

  it('drops with null when released over no zone', async () => {
    const t = await setup();

    await fire([
      lift,
      activate,
      { oldState: 4, state: 4, translationX: 900, translationY: 900 },
      { oldState: 4, state: 5, translationX: 900, translationY: 900 },
    ]);

    expect(t.onDrop).toHaveBeenCalledWith(null);
  });

  it('does not start a drag when onDragStart returns null', async () => {
    const t = await setup({ carried: null });

    await fire([
      lift,
      activate,
      { oldState: 4, state: 4, translationX: 60, translationY: 40 },
      { oldState: 4, state: 5, translationX: 60, translationY: 40 },
    ]);

    expect(t.onDragStart).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('probe').props.children).toBe('idle');
    expect(t.onDrop).not.toHaveBeenCalled();
    expect(t.onDragCancel).not.toHaveBeenCalled();
  });

  it('cannot start a drag from a non-draggable card', async () => {
    const t = await setup({ draggable: false });

    expect(screen.getByText('card-content')).toBeTruthy();
    await fire([lift, activate, { oldState: 4, state: 5, translationX: 60, translationY: 40 }]);

    expect(t.onDragStart).not.toHaveBeenCalled();
    expect(t.onDrop).not.toHaveBeenCalled();
    expect(screen.getByTestId('probe').props.children).toBe('idle');
  });

  it('cancels a canceled gesture: calls onDragCancel and clears the drag', async () => {
    const t = await setup();

    await fire([lift, activate, { oldState: 4, state: 3, translationX: 60, translationY: 40 }]);

    expect(t.onDragCancel).toHaveBeenCalledTimes(1);
    expect(t.onDrop).not.toHaveBeenCalled();
    expect(screen.getByTestId('probe').props.children).toBe('idle');
  });
});
