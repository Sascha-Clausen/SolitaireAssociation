import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { act, render, screen, within } from '@testing-library/react-native';
import { unsafeCardId } from '@/domain/value-objects/card-id';
import { TableauColumnView } from '@/presentation/components/tableau-column-view';
import { DragProvider, useDrag, type ViewRef } from '@/presentation/drag/drag-context';
import type {
  CardViewModel,
  TableauColumnViewModel,
} from '@/presentation/selectors/game-view-model';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const W = 60;
const H = 84;

const card = (label: string, faceUp = true): CardViewModel => ({
  id: unsafeCardId(label),
  kind: 'word',
  label,
  faceUp,
  selected: false,
  draggable: faceUp,
  dragStackCardIds: faceUp ? [unsafeCardId(label)] : [],
});

const apple = card('Apple');
const banana = card('Banana');
const buried = card('Buried', false);

const columnOf = (...cards: CardViewModel[]): TableauColumnViewModel => ({
  columnIndex: 0,
  cards,
  isEmpty: cards.length === 0,
  topCardId: cards.at(-1)?.id ?? null,
  validDestination: false,
  pulseKey: null,
  pulseCardIds: [],
});

let drag!: ReturnType<typeof useDrag>;
let sourceRef!: ViewRef;

function Probe() {
  const dragApi = useDrag();
  const ref: ViewRef = useRef(null);
  useEffect(() => {
    drag = dragApi;
    sourceRef = ref;
  });
  return <View ref={ref} collapsable={false} />;
}

/** Shows a column and starts a drag of `carried`, bottom card first. */
async function lift(column: TableauColumnViewModel, ...carried: CardViewModel[]) {
  await render(
    <TestSafeArea>
      <DragProvider
        onDragStart={() => carried.map(({ id }) => id)}
        onDrop={async () => 'cancelled'}
        measure={async () => ({ x: 0, y: 0, width: W, height: H })}
      >
        <Probe />
        <TableauColumnView column={column} cardWidth={W} cardHeight={H} />
      </DragProvider>
    </TestSafeArea>,
  );
  expect(marker()).toBeNull();
  await act(async () => {
    drag.startDrag({ cards: carried, sourceRef, cardWidth: W, cardHeight: H });
  });
}

const marker = () => screen.queryByTestId('tableau-emptied-0');

describe('a column whose cards are dragged away', () => {
  it('shows the empty column marker as soon as its only card is dragged', async () => {
    await lift(columnOf(apple), apple);

    expect(within(marker()!).getByText('+')).toBeOnTheScreen();
  });

  it('shows the marker when a run of all its cards is dragged', async () => {
    await lift(columnOf(apple, banana), apple, banana);

    expect(marker()).toBeOnTheScreen();
  });

  it('shows no marker while a card stays in the column', async () => {
    await lift(columnOf(buried, apple), apple);

    expect(marker()).toBeNull();
  });

  it('keeps the marker during the snap-back and removes it when the card is back', async () => {
    await lift(columnOf(apple), apple);

    await act(async () => {
      await drag.finishDrag({ x: 0, y: 0 });
    });
    expect(marker()).toBeOnTheScreen();

    await act(async () => {
      drag.endReturn();
    });
    expect(marker()).toBeNull();
  });

  it('keeps the marker in an empty column until a card thrown at it lands', async () => {
    function ThrowBoard() {
      const [column, setColumn] = useState({ ...columnOf(), validDestination: true });
      return (
        <DragProvider
          onDragStart={() => [apple.id]}
          onDrop={async () => {
            setColumn({ ...columnOf(apple), validDestination: true });
            return 'moved';
          }}
          // The card starts well to the left of the column.
          measure={async (ref) => ({ x: ref === sourceRef ? 0 : 300, y: 0, width: W, height: H })}
        >
          <Probe />
          <TableauColumnView column={column} cardWidth={W} cardHeight={H} />
        </DragProvider>
      );
    }
    await render(
      <TestSafeArea>
        <ThrowBoard />
      </TestSafeArea>,
    );
    await act(async () => {
      drag.startDrag({ cards: [apple], sourceRef, cardWidth: W, cardHeight: H });
    });
    await act(async () => {
      await drag.finishDrag({ x: 50, y: 0 }, { x: 5000, y: 0 });
    });
    expect(drag.activeDrag?.phase).toBe('flying');
    expect(marker()).toBeOnTheScreen();

    await act(async () => {
      drag.endReturn();
    });
    expect(marker()).toBeNull();
    expect(screen.getByTestId(`tableau-card-${apple.id}`)).toBeOnTheScreen();
  });

  it('keeps the marker out of the layout and out of the way of touches', async () => {
    await lift(columnOf(apple), apple);

    expect(marker()!.props.pointerEvents).toBe('none');
    expect(StyleSheet.flatten(marker()!.props.style)).toMatchObject({
      position: 'absolute',
      top: 0,
      left: 0,
    });
  });
});
