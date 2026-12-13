import { DEFAULT_DRAG_CONFIG } from '@/presentation/drag/drag-config';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { act, render, screen, within } from '@testing-library/react-native';
import type { CardId } from '@/domain/value-objects/card-id';
import { DragLayer } from '@/presentation/drag/drag-layer';
import { DragProvider, useDrag, type ViewRef } from '@/presentation/drag/drag-context';
import type { Rect } from '@/presentation/drag/drop-zones';
import { stackCardOffset, tableauStripHeight } from '@/presentation/layout/card-layout';
import type { CardViewModel } from '@/presentation/selectors/game-view-model';
import { TestSafeArea } from '@tests/support/ui/test-utils';

let mockReduced = false;
jest.mock('@/presentation/hooks/use-reduced-motion', () => ({
  useReducedMotion: () => mockReduced,
}));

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
  beforeEach(() => {
    mockReduced = false;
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
    expect(stackCardOffset(W, H)).toBe(H - strip);
    const coveredStrip = screen.getByTestId(`card-${A}-strip`);
    expect(StyleSheet.flatten(coveredStrip.props.style).height).toBe(strip);
    expect(within(coveredStrip).getByText('Apple')).toBeTruthy();
    expect(screen.queryByTestId(`card-${B}-strip`)).toBeNull();
    let node = screen.getByTestId(`card-${B}`).parent;
    while (node && StyleSheet.flatten(node.props.style)?.marginTop === undefined) {
      node = node.parent;
    }
    expect(node && StyleSheet.flatten(node.props.style).marginTop).toBe(-stackCardOffset(W, H));
  });

  it('positions the ghost at the origin relative to the layer plus translation, scaled', async () => {
    mockReduced = true; // the lift is instant; the spring would still be settling
    await setup();
    await start();
    await act(async () => {
      drag.translationX.set(15);
      drag.translationY.set(25);
    });
    expect(screen.getByTestId('drag-ghost')).toHaveAnimatedStyle({
      left: SOURCE.x - LAYER.x,
      top: SOURCE.y - LAYER.y,
      transform: [
        { translateX: 15 },
        { translateY: 25 },
        { rotate: '0deg' },
        { scale: CONFIG.ghostScale },
      ],
    });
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

  it('snaps back with Reduce Motion: resets translation and ends the return at once', async () => {
    mockReduced = true;
    await setup();
    await start();
    await act(async () => {
      drag.translationX.set(40);
      drag.translationY.set(30);
    });
    await act(async () => {
      await drag.finishDrag({ x: 40, y: 30 });
    });
    expect(drag.translationX.get()).toBe(0);
    expect(drag.translationY.get()).toBe(0);
    expect(drag.activeDrag).toBeNull();
    expect(screen.queryByTestId('drag-ghost')).toBeNull();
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
