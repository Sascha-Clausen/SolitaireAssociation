import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { act, render, screen, userEvent, within } from '@testing-library/react-native';
import { unsafeCardId, type CardId } from '@/domain/value-objects/card-id';
import { WastePile } from '@/presentation/components/waste-pile';
import { DragProvider, useDrag, type ViewRef } from '@/presentation/drag/drag-context';
import { DRAW_TURN_MS, drawTurnDistance } from '@/presentation/layout/draw-turn';
import { wasteStripWidth } from '@/presentation/layout/card-layout';
import type { WastePileViewModel } from '@/presentation/selectors/game-view-model';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const W = 70;
const H = 98;
const FRAME = 16;

/** A pile from oldest to newest; the last card is the top card. */
function pile(...labels: string[]): WastePileViewModel {
  const cards = labels.map((label, index) => {
    const id = unsafeCardId(label);
    const isTop = index === labels.length - 1;
    return {
      id,
      kind: 'word' as const,
      label,
      faceUp: true,
      selected: false,
      draggable: isTop,
      dragStackCardIds: isTop ? [id] : [],
      isTop,
    };
  });
  return { cards, isEmpty: cards.length === 0, topCardId: cards.at(-1)?.id ?? null };
}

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

const onCardPress = jest.fn();

const tree = (wastePile: WastePileViewModel, drawn: string | null) => (
  <TestSafeArea>
    <DragProvider
      onDragStart={(id: CardId) => [id]}
      onDrop={async () => 'rejected'}
      measure={async () => ({ x: 0, y: 0, width: W, height: H })}
    >
      <Probe />
      <WastePile
        wastePile={wastePile}
        cardWidth={W}
        cardHeight={H}
        onCardPress={onCardPress}
        drawnCardId={drawn === null ? null : unsafeCardId(drawn)}
      />
    </DragProvider>
  </TestSafeArea>
);

let rerenderTree: (element: React.ReactElement) => Promise<void>;

async function setup(wastePile: WastePileViewModel) {
  ({ rerender: rerenderTree } = await render(tree(wastePile, null)));
}

const update = (wastePile: WastePileViewModel, drawn: string | null = null) =>
  rerenderTree(tree(wastePile, drawn));

async function advance(ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += FRAME) {
    await act(async () => {
      jest.advanceTimersByTime(FRAME);
    });
  }
}

const turn = (label: string) => screen.queryByTestId(`draw-turn-${label}`);
const seat = (label: string) => screen.getByTestId(`waste-seat-${label}`);
const opacityOf = (label: string) => StyleSheet.flatten(seat(label).props.style)?.opacity ?? 1;

/** How far left of its place a card stands. */
function shiftOf(label: string): number {
  const style = StyleSheet.flatten(screen.getByTestId(`waste-place-${label}`).props.style);
  const entry = style.transform[0].translateX;
  return typeof entry === 'number' ? entry : entry.__getValue();
}

beforeEach(() => {
  onCardPress.mockClear();
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('a drawn card (docs/game-rules.md §7.1)', () => {
  it('turns over from the draw pile and ends on its face', async () => {
    await setup(pile('Apple'));

    await update(pile('Apple', 'Banana'), 'Banana');

    expect(turn('Banana')).toHaveAnimatedStyle({
      transform: [{ translateX: drawTurnDistance(W, 1) }, { scale: 1 }],
    });
    const back = screen.getByTestId('draw-turn-back-Banana');
    const face = screen.getByTestId('draw-turn-face-Banana');
    expect(back).toHaveAnimatedStyle({ opacity: 1 });
    expect(face).toHaveAnimatedStyle({ opacity: 0 });
    expect(opacityOf('Banana')).toBe(0);

    await advance(DRAW_TURN_MS * 0.7);
    expect(back).toHaveAnimatedStyle({ opacity: 0 });
    expect(face).toHaveAnimatedStyle({ opacity: 1 });
    expect(within(face).getByText('Banana')).toBeTruthy();

    await advance(DRAW_TURN_MS);
    expect(turn('Banana')).toBeNull();
    expect(opacityOf('Banana')).toBe(1);
  });

  it('replaces the usual entrance', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    await setup(pile());

    await update(pile('Apple'), 'Apple');

    expect(timing).not.toHaveBeenCalled();
  });

  it('is not played for a card that comes back or was there already', async () => {
    await setup(pile('Apple'));
    expect(turn('Apple')).toBeNull();

    await update(pile('Apple', 'Banana'));

    expect(turn('Banana')).toBeNull();
    expect(opacityOf('Banana')).toBe(1);
  });

  it('goes on when the cue is cleared', async () => {
    await setup(pile());
    await update(pile('Apple'), 'Apple');

    await update(pile('Apple'));

    expect(turn('Apple')).not.toBeNull();
  });

  it('can be tapped at its place at once, and the copy takes no touch', async () => {
    await setup(pile());
    await update(pile('Apple'), 'Apple');

    await userEvent
      .setup({ advanceTimers: jest.advanceTimersByTime })
      .press(screen.getByTestId('waste-card-Apple'));

    expect(onCardPress).toHaveBeenCalledWith('Apple');
    expect(turn('Apple')?.props.pointerEvents ?? 'none').toBe('none');
  });

  it('ends its turn when it is lifted, also after it snaps back', async () => {
    await setup(pile());
    await update(pile('Apple'), 'Apple');

    await act(async () => {
      drag.startDrag({ cards: pile('Apple').cards, sourceRef, cardWidth: W, cardHeight: H });
    });
    expect(turn('Apple')).toBeNull();

    await act(async () => drag.cancelDrag());
    expect(turn('Apple')).toBeNull();
    expect(opacityOf('Apple')).toBe(1);
  });

  it('keeps turning while the next card is drawn', async () => {
    await setup(pile());
    await update(pile('Apple'), 'Apple');
    await advance(100);

    await update(pile('Apple', 'Banana'), 'Banana');

    expect(turn('Apple')).not.toBeNull();
    expect(turn('Banana')).not.toBeNull();
    await advance(DRAW_TURN_MS + 2 * FRAME);
    expect(turn('Apple')).toBeNull();
    expect(turn('Banana')).toBeNull();
  });
});

describe('the older cards of a full fan', () => {
  const step = wasteStripWidth(W);

  it('slide to make room, and the oldest stays until it is covered', async () => {
    await setup(pile('Apple', 'Banana', 'Cherry'));

    await update(pile('Banana', 'Cherry', 'Damson'), 'Damson');

    expect(screen.getByTestId('waste-card-Apple')).toBeTruthy();
    expect(shiftOf('Apple')).toBe(0);
    expect(shiftOf('Banana')).toBeCloseTo(-step);
    expect(shiftOf('Cherry')).toBeCloseTo(-step);
    expect(shiftOf('Damson')).toBe(0);

    await advance(DRAW_TURN_MS + 2 * FRAME);
    expect(screen.queryByTestId('waste-card-Apple')).toBeNull();
    expect(shiftOf('Banana')).toBeCloseTo(0);
    expect(shiftOf('Cherry')).toBeCloseTo(0);
  });

  it('do not slide when a card is played or comes back', async () => {
    await setup(pile('Banana', 'Cherry', 'Damson'));

    await update(pile('Apple', 'Banana', 'Cherry'));
    expect(shiftOf('Banana')).toBe(0);

    await update(pile('Banana', 'Cherry', 'Damson'));
    expect(shiftOf('Banana')).toBe(0);
    expect(screen.queryByTestId('waste-card-Apple')).toBeNull();
  });

  it('drop the leaving card at once when the draw is undone', async () => {
    await setup(pile('Apple', 'Banana', 'Cherry'));
    await update(pile('Banana', 'Cherry', 'Damson'), 'Damson');

    await update(pile('Apple', 'Banana', 'Cherry'));

    expect(screen.getAllByTestId('waste-card-Apple')).toHaveLength(1);
    expect(shiftOf('Banana')).toBe(0);
  });
});
