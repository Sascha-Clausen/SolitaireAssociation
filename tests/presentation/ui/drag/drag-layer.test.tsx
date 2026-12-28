import { DEFAULT_DRAG_CONFIG } from '@/presentation/drag/drag-config';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { getAnimatedStyle } from 'react-native-reanimated';
import { act, render, screen, within } from '@testing-library/react-native';
import type { CardId } from '@/domain/value-objects/card-id';
import { DragLayer } from '@/presentation/drag/drag-layer';
import { DragProvider, useDrag, type ViewRef } from '@/presentation/drag/drag-context';
import type { Rect } from '@/presentation/drag/drop-zones';
import { tableauStripHeight } from '@/presentation/layout/card-layout';
import { closedCardStep, closedRunCenterY, RUN_FOLD_MS } from '@/presentation/layout/run-fold';
import type { CardViewModel } from '@/presentation/selectors/game-view-model';
import { DEFAULT_THEME } from '@/presentation/themes';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const A = 'card-a' as CardId;
const B = 'card-b' as CardId;
const W = 50;
const H = 70;
const SOURCE: Rect = { x: 100, y: 200, width: W, height: H };
const LAYER: Rect = { x: 10, y: 20, width: 400, height: 800 };

const makeCard = (id: CardId, label: string): CardViewModel => ({
  id,
  kind: 'word',
  label,
  faceUp: true,
  selected: false,
  draggable: true,
  dragStackCardIds: [A, B],
});
const cards = [makeCard(A, 'Apple'), makeCard(B, 'Banana')];

let drag!: ReturnType<typeof useDrag>;
let sourceRef!: ViewRef;

function Probe() {
  const dragApi = useDrag();
  const ref: ViewRef = useRef(null);
  useEffect(() => {
    drag = dragApi;
    sourceRef = ref;
  });
  return <View ref={ref} collapsable={false} testID="source" />;
}

/** A config away from the defaults, so the layer is seen to read it. */
const CONFIG = { ...DEFAULT_DRAG_CONFIG, minDistance: 7, snapBackMs: 400, ghostScale: 1.2 };

async function setup() {
  const measure = async (ref: ViewRef) => (ref === sourceRef ? SOURCE : LAYER);
  const onDrop = jest.fn(async () => 'rejected' as const);
  await render(
    <TestSafeArea>
      <DragProvider onDragStart={() => [A, B]} onDrop={onDrop} measure={measure} config={CONFIG}>
        <Probe />
        <DragLayer />
      </DragProvider>
    </TestSafeArea>,
  );
}

const start = async () => {
  await act(async () => {
    drag.startDrag({ cards, sourceRef, cardWidth: W, cardHeight: H });
  });
};

describe('DragLayer', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders the layer without a ghost when no drag is active', async () => {
    await setup();
    expect(screen.getByTestId('drag-layer')).toBeTruthy();
    expect(screen.queryByTestId('drag-ghost')).toBeNull();
  });

  it('renders every carried card in the ghost once the origin is measured', async () => {
    await setup();
    await start();
    expect(screen.getByTestId('drag-ghost')).toBeTruthy();
    expect(screen.getByText('Apple')).toBeTruthy();
    expect(screen.getByText('Banana')).toBeTruthy();
  });

  it('stacks the carried cards with the tableau strip and writes covered words in it', async () => {
    await setup();
    await start();
    const strip = tableauStripHeight(W);
    const coveredStrip = screen.getByTestId(`card-${A}-strip`);
    expect(StyleSheet.flatten(coveredStrip.props.style).height).toBe(strip);
    expect(within(coveredStrip).getByText('Apple')).toBeTruthy();
    expect(screen.queryByTestId(`card-${B}-strip`)).toBeNull();
    let node = screen.getByTestId(`card-${B}`).parent;
    while (node && StyleSheet.flatten(node.props.style)?.marginTop === undefined) {
      node = node.parent;
    }
    expect(node && StyleSheet.flatten(node.props.style).marginTop).toBe(
      -(H - tableauStripHeight(W)),
    );
  });

  it('casts one shadow at each end of the closed run, not one per card', async () => {
    const C = 'card-c' as CardId;
    await setup();
    await act(async () => {
      drag.startDrag({
        cards: [...cards, makeCard(C, 'Cherry')],
        sourceRef,
        cardWidth: W,
        cardHeight: H,
      });
    });
    expect(screen.getByTestId(`card-${A}`)).toHaveStyle(DEFAULT_THEME.shadows.card);
    expect(StyleSheet.flatten(screen.getByTestId(`card-${B}`).props.style).boxShadow).toBe(
      undefined,
    );
    expect(screen.getByTestId(`card-${C}`)).toHaveStyle(DEFAULT_THEME.shadows.card);
  });

  it('positions the ghost at the origin relative to the layer plus translation, scaled', async () => {
    jest.useFakeTimers();
    await setup();
    await start();
    await act(async () => {
      drag.translationX.set(15);
      drag.translationY.set(25);
    });
    // Let the lift spring settle, frame by frame.
    for (let frame = 0; frame < 300; frame += 1) {
      await act(async () => {
        jest.advanceTimersByTime(16);
      });
    }
    const style = (getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>)(
      screen.getByTestId('drag-ghost'),
    );
    expect(style).toEqual(
      expect.objectContaining({ left: SOURCE.x - LAYER.x, top: SOURCE.y - LAYER.y }),
    );
    expect(style.transform).toEqual([
      { translateX: 15 },
      { translateY: 25 },
      { rotate: '0deg' },
      { scale: expect.closeTo(CONFIG.ghostScale, 2) },
    ]);
  });

  it('lifts the ghost so a grabbed card in the middle of a run stays under the finger', async () => {
    await setup();
    await act(async () => {
      drag.startDrag({ cards, grabIndex: 1, sourceRef, cardWidth: W, cardHeight: H });
    });
    expect(screen.getByTestId('drag-ghost')).toHaveAnimatedStyle({
      left: SOURCE.x - LAYER.x,
      top: SOURCE.y - tableauStripHeight(W) - LAYER.y,
    });
  });

  it('lifts the ghost one tableau strip per card above the grabbed card', async () => {
    const C = 'card-c' as CardId;
    const run = [makeCard(A, 'Apple'), makeCard(B, 'Banana'), makeCard(C, 'Cherry')];
    await setup();
    await act(async () => {
      drag.startDrag({ cards: run, grabIndex: 2, sourceRef, cardWidth: W, cardHeight: H });
    });
    expect(screen.getByTestId('drag-ghost')).toHaveAnimatedStyle({
      left: SOURCE.x - LAYER.x,
      top: SOURCE.y - 2 * tableauStripHeight(W) - LAYER.y,
    });
  });

  it('snaps back animated over snapBackMs, then ends the return', async () => {
    jest.useFakeTimers();
    try {
      await setup();
      await start();
      await act(async () => {
        drag.translationX.set(40);
        drag.translationY.set(30);
      });
      await act(async () => {
        await drag.finishDrag({ x: 40, y: 30 });
      });
      expect(drag.activeDrag?.phase).toBe('returning');
      expect(screen.getByTestId('drag-ghost')).toBeTruthy();

      await act(async () => {
        jest.advanceTimersByTime(CONFIG.snapBackMs - 100);
      });
      expect(drag.activeDrag?.phase).toBe('returning');

      await act(async () => {
        jest.advanceTimersByTime(150);
      });
      await act(async () => {});

      expect(drag.translationX.get()).toBe(0);
      expect(drag.translationY.get()).toBe(0);
      expect(drag.activeDrag).toBeNull();
      expect(screen.queryByTestId('drag-ghost')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('resets translation and removes the ghost when the drag is cancelled', async () => {
    await setup();
    await start();
    await act(async () => {
      drag.translationX.set(40);
    });
    await act(async () => {
      drag.cancelDrag();
    });
    expect(drag.translationX.get()).toBe(0);
    expect(screen.queryByTestId('drag-ghost')).toBeNull();
  });
});

describe('DragLayer run fold', () => {
  const C = 'card-c' as CardId;
  const run = [makeCard(A, 'Apple'), makeCard(B, 'Banana'), makeCard(C, 'Cherry')];
  const closing = tableauStripHeight(W) - closedCardStep(tableauStripHeight(W), CONFIG.runSpacing);
  const animated = getAnimatedStyle as unknown as (element: unknown) => Record<string, unknown>;

  const offsetOf = (id: CardId): number => {
    const transform = animated(screen.getByTestId(`drag-ghost-card-${id}`)).transform;
    return (transform as { translateY: number }[])[0].translateY;
  };
  const opacityOf = (id: CardId): unknown =>
    animated(screen.getByTestId(`card-${id}-strip`)).opacity;

  const advance = async (ms: number) => {
    await act(async () => {
      jest.advanceTimersByTime(ms);
    });
    await act(async () => {});
  };

  async function startRun(grabIndex: number, config = CONFIG) {
    jest.useFakeTimers();
    const zoneRef: ViewRef = { current: null };
    const measure = async (ref: ViewRef) => {
      if (ref === sourceRef) return SOURCE;
      if (ref === zoneRef) return { x: 300, y: 200, width: W, height: H };
      return LAYER;
    };
    await render(
      <TestSafeArea>
        <DragProvider
          onDragStart={() => [A, B, C]}
          onDrop={async (destination) => (destination ? 'moved' : 'rejected')}
          measure={measure}
          config={config}
        >
          <Probe />
          <DragLayer />
        </DragProvider>
      </TestSafeArea>,
    );
    drag.registerZone({
      destination: { kind: 'tableau', columnIndex: 1 },
      ref: zoneRef,
      legalRef: { current: true },
    });
    await act(async () => {
      drag.startDrag({ cards: run, grabIndex, sourceRef, cardWidth: W, cardHeight: H });
    });
  }

  it.each([0, 1, 2])('closes the run around the card grabbed at index %i', async (grabIndex) => {
    await startRun(grabIndex);
    await advance(RUN_FOLD_MS + 20);

    run.forEach((card, index) => {
      expect(offsetOf(card.id)).toBeCloseTo((grabIndex - index) * closing);
    });
    expect(opacityOf(A)).toBeCloseTo(0);
    expect(opacityOf(B)).toBeCloseTo(0);
    // The front card keeps its word on its face.
    expect(screen.queryByTestId(`card-${C}-strip`)).toBeNull();
    expect(screen.getByText('Cherry')).toBeTruthy();
  });

  it('tilts and scales about the centre of the closed run', async () => {
    await startRun(1);
    const origin = StyleSheet.flatten(screen.getByTestId('drag-ghost').props.style).transformOrigin;
    expect(origin).toEqual([
      '50%',
      closedRunCenterY(3, 1, tableauStripHeight(W), H, CONFIG.runSpacing),
      0,
    ]);
  });

  it('opens the run again while it snaps back', async () => {
    await startRun(1);
    await advance(RUN_FOLD_MS + 20);
    // A translation that is already home would end the snap-back at once.
    await act(async () => {
      drag.translationY.set(500);
    });
    await act(async () => {
      await drag.finishDrag({ x: 0, y: 500 });
    });
    expect(drag.activeDrag?.phase).toBe('returning');

    await advance(CONFIG.snapBackMs - 20);

    run.forEach((card) => expect(offsetOf(card.id)).toBeCloseTo(0, 1));
    expect(opacityOf(A)).toBeCloseTo(1, 1);
  });

  it('opens the run again while it flies to a column', async () => {
    await startRun(1);
    await advance(RUN_FOLD_MS + 20);
    // Just right of the column, so the drop is forgiven and the run flies there.
    await act(async () => {
      await drag.finishDrag({ x: 260, y: 0 });
    });
    expect(drag.activeDrag?.phase).toBe('flying');

    // The landing dip keeps the ghost on screen a little after the flight.
    await advance(CONFIG.throwFlightMs + 40);

    run.forEach((card) => expect(offsetOf(card.id)).toBeCloseTo(0));
    expect(opacityOf(A)).toBeCloseTo(1);
  });

  const rotationOf = (): number =>
    Number.parseFloat(
      (animated(screen.getByTestId('drag-ghost')).transform as { rotate: string }[])[2].rotate,
    );
  const scaleOf = (): number =>
    (animated(screen.getByTestId('drag-ghost')).transform as { scale: number }[])[3].scale;

  const flyRight = async () => {
    await act(async () => {
      await drag.finishDrag({ x: 260, y: 0 });
    });
    expect(drag.activeDrag?.phase).toBe('flying');
  };

  it.each([0, 40])('spins the flying card by the configured %i degrees', async (spinDegrees) => {
    await startRun(1, { ...CONFIG, spinDegrees });
    await advance(RUN_FOLD_MS + 20);
    await flyRight();
    await advance(16);

    // The spin dies down over the flight, so just after release it is close to its start.
    expect(Math.abs(rotationOf())).toBeGreaterThanOrEqual(spinDegrees * 0.7);
    expect(Math.abs(rotationOf())).toBeLessThanOrEqual(spinDegrees);
  });

  it.each([0, 0.3])('dips the landing card by the configured %d', async (landingBounce) => {
    await startRun(1, { ...CONFIG, ghostScale: 1, landingBounce });
    await advance(RUN_FOLD_MS + 20);
    await flyRight();

    let smallest = 1;
    while (drag.activeDrag !== null) {
      await advance(8);
      if (drag.activeDrag !== null) smallest = Math.min(smallest, scaleOf());
    }
    expect(smallest).toBeCloseTo(1 - landingBounce, 1);
  });

  it('slows the flight and the bounce after a release by the slowdown', async () => {
    await startRun(1, { ...CONFIG, slowdown: 4 });
    await advance(RUN_FOLD_MS + 20);
    await flyRight();

    await advance(CONFIG.throwFlightMs + 200);
    expect(drag.activeDrag?.phase).toBe('flying');

    await advance(3 * (CONFIG.throwFlightMs + 200));
    expect(drag.activeDrag).toBeNull();
  });

  it('slows the snap-back by the slowdown', async () => {
    await startRun(1, { ...CONFIG, slowdown: 4 });
    await advance(RUN_FOLD_MS + 20);
    await act(async () => {
      drag.translationY.set(500);
    });
    await act(async () => {
      await drag.finishDrag({ x: 0, y: 500 });
    });

    await advance(CONFIG.snapBackMs * 2);
    expect(drag.activeDrag?.phase).toBe('returning');

    await advance(CONFIG.snapBackMs * 2 + 40);
    expect(drag.activeDrag).toBeNull();
  });

  it('neither moves nor fades anything at full spacing', async () => {
    await startRun(1, { ...CONFIG, runSpacing: 1 });
    await advance(RUN_FOLD_MS + 20);

    run.forEach((card) => expect(offsetOf(card.id)).toBeCloseTo(0));
    expect(opacityOf(A)).toBe(1);
    expect(opacityOf(B)).toBe(1);
  });
});
