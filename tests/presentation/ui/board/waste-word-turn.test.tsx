import { useEffect, useRef } from 'react';
import { Animated as NativeAnimated, StyleSheet, View } from 'react-native';
import { getAnimatedStyle } from 'react-native-reanimated';
import { act, render, screen, within } from '@testing-library/react-native';
import { unsafeCardId, type CardId } from '@/domain/value-objects/card-id';
import { WastePile } from '@/presentation/components/waste-pile';
import { DEFAULT_DRAG_CONFIG, type DragConfig } from '@/presentation/drag/drag-config';
import { DragProvider, useDrag, type ViewRef } from '@/presentation/drag/drag-context';
import { DragLayer } from '@/presentation/drag/drag-layer';
import type { Rect } from '@/presentation/drag/drop-zones';
import type {
  WasteCardViewModel,
  WastePileViewModel,
} from '@/presentation/selectors/game-view-model';
import type { DropResult } from '@/presentation/hooks/use-game';
import { wasteStripFontSize, wasteStripWidth } from '@/presentation/layout/card-layout';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const W = 70;
const H = 98;
const FRAME = 16;
/** Longer than any turn or snap-back. */
const SETTLE = 400;
const SOURCE: Rect = { x: 100, y: 200, width: W, height: H };
const LAYER: Rect = { x: 0, y: 0, width: 400, height: 800 };

type CardInput = Partial<WasteCardViewModel> & { readonly label: string };

/** A pile from oldest to newest; the last card is the top card. */
function pile(...inputs: CardInput[]): WastePileViewModel {
  const cards = inputs.map((input, index): WasteCardViewModel => {
    const id = unsafeCardId(input.label);
    const isTop = index === inputs.length - 1;
    return {
      id,
      kind: 'word',
      faceUp: true,
      selected: false,
      draggable: isTop,
      dragStackCardIds: isTop ? [id] : [],
      isTop,
      ...input,
    };
  });
  return { cards, isEmpty: cards.length === 0, topCardId: cards.at(-1)?.id ?? null };
}

const apple = { label: 'Apple' };
const banana = { label: 'Banana' };
const cherry = { label: 'Cherry' };
const damson = { label: 'Damson' };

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

let dropResult: DropResult = 'rejected';
let carried: CardId;
let config: DragConfig = DEFAULT_DRAG_CONFIG;

function tree(wastePile: WastePileViewModel) {
  return (
    <TestSafeArea>
      <DragProvider
        onDragStart={() => [carried]}
        onDrop={async () => dropResult}
        measure={async (ref) => (ref === sourceRef ? SOURCE : LAYER)}
        config={config}
      >
        <Probe />
        <WastePile wastePile={wastePile} cardWidth={W} cardHeight={H} />
        <DragLayer />
      </DragProvider>
    </TestSafeArea>
  );
}

let rerenderTree: (element: React.ReactElement) => Promise<void>;

async function setup(wastePile: WastePileViewModel) {
  ({ rerender: rerenderTree } = await render(tree(wastePile)));
}

const update = (wastePile: WastePileViewModel) => rerenderTree(tree(wastePile));

async function advance(ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += FRAME) {
    await act(async () => {
      jest.advanceTimersByTime(FRAME);
    });
  }
}

async function lift(label: string) {
  carried = unsafeCardId(label);
  await act(async () => {
    drag.startDrag({
      cards: pile({ label }).cards,
      sourceRef,
      cardWidth: W,
      cardHeight: H,
    });
  });
}

async function release(result: DropResult = 'rejected') {
  dropResult = result;
  // The ghost has left its card, so a snap-back has a way to fly.
  await act(async () => {
    drag.translationX.set(40);
    drag.translationY.set(30);
  });
  await act(async () => {
    await drag.finishDrag({ x: 40, y: 30 });
  });
}

type Style = {
  readonly opacity?: number;
  readonly transform?: readonly Record<string, number | string>[];
};

type Element = ReturnType<typeof screen.getByTestId>;

const animatedStyle = getAnimatedStyle as unknown as (element: Element) => Style;

function styleOf(element: Element): Style {
  return element.props.jestAnimatedStyle
    ? animatedStyle(element)
    : (StyleSheet.flatten(element.props.style) as Style);
}

const transformOf = (element: Element, key: string) =>
  styleOf(element).transform?.find((entry) => key in entry)?.[key];

const angleOf = (element: Element) => parseFloat(String(transformOf(element, 'rotate') ?? '0'));

const strip = (label: string) => screen.queryByTestId(`waste-strip-${label}`);
const faceWord = (label: string) =>
  within(screen.getByTestId(`waste-card-${label}`)).queryByText(label);

/** Both words of a turning card, checked to read as one: same angle, opacities adding to 1. */
function turningAngle(label: string): number {
  const stripElement = strip(label);
  const face = faceWord(label);
  expect(stripElement).not.toBeNull();
  expect(face).not.toBeNull();
  expect(angleOf(stripElement!)).toBeCloseTo(angleOf(face!));
  expect(styleOf(stripElement!).opacity! + styleOf(face!).opacity!).toBeCloseTo(1);
  return angleOf(face!);
}

function expectInStrip(label: string) {
  expect(faceWord(label)).toBeNull();
  expect(angleOf(strip(label)!)).toBe(90);
  expect(styleOf(strip(label)!).opacity).toBeUndefined();
}

function expectOnFace(label: string) {
  expect(strip(label)).toBeNull();
  expect(faceWord(label)).not.toBeNull();
  expect(styleOf(faceWord(label)!).transform).toBeUndefined();
  expect(styleOf(faceWord(label)!).opacity).toBeUndefined();
}

/** A turn that is under way: past its start and short of both ends. */
async function expectTurning(label: string) {
  await advance(2 * FRAME);
  const angle = turningAngle(label);
  expect(angle).toBeGreaterThan(0);
  expect(angle).toBeLessThan(90);
  return angle;
}

beforeEach(() => {
  config = DEFAULT_DRAG_CONFIG;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('the word of a waste card under a dragged card', () => {
  it('turns from the strip to the face when the drag starts', async () => {
    await setup(pile(apple, banana));
    expectInStrip('Apple');

    await lift('Banana');
    expect(turningAngle('Apple')).toBe(90);
    await expectTurning('Apple');

    await advance(SETTLE);
    expectOnFace('Apple');
  });

  it('turns back while the dragged card snaps back', async () => {
    await setup(pile(apple, banana));
    await lift('Banana');
    await advance(SETTLE);

    await release();
    expect(drag.activeDrag?.phase).toBe('returning');
    await expectTurning('Apple');
    expect(drag.activeDrag?.phase).toBe('returning');

    await advance(SETTLE);
    expectInStrip('Apple');
  });

  it('reads as one word in every frame of a turn', async () => {
    await setup(pile(apple, banana));
    await lift('Banana');

    let angle = turningAngle('Apple');
    let frames = 0;
    while (strip('Apple')) {
      const next = turningAngle('Apple');
      expect(next).toBeLessThanOrEqual(angle);
      angle = next;
      frames += 1;
      expect(frames).toBeLessThan(SETTLE / FRAME);
      await advance(FRAME);
    }

    expect(frames).toBeGreaterThan(5);
    expectOnFace('Apple');
  });

  it('starts the face word of a long word at the size its strip word is drawn at', async () => {
    const label = 'Schreibtischlampe';
    await setup(pile({ label }, banana));
    await lift('Banana');

    const stripWord = StyleSheet.flatten(within(strip(label)!).getByText(label).props.style);
    const face = faceWord(label)!;
    const faceFont = StyleSheet.flatten(face.props.style).fontSize as number;

    expect(stripWord.fontSize).toBeLessThan(wasteStripFontSize(wasteStripWidth(W)));
    expect(Number(transformOf(face, 'scale')) * faceFont).toBeCloseTo(stripWord.fontSize);
  });

  it('is back in the strip when a short snap-back lands', async () => {
    config = { ...DEFAULT_DRAG_CONFIG, snapBackMs: 80 };
    await setup(pile(apple, banana));
    await lift('Banana');
    await advance(SETTLE);

    await release();
    await advance(80 + 2 * FRAME);

    expect(drag.activeDrag).toBeNull();
    expectInStrip('Apple');
  });

  it('keeps its own speed while a card from elsewhere snaps back', async () => {
    config = { ...DEFAULT_DRAG_CONFIG, snapBackMs: 80 };
    await setup(pile(apple));
    await lift('Damson');
    await release();
    expect(drag.activeDrag?.phase).toBe('returning');

    await update(pile(apple, banana));
    await advance(80 + 2 * FRAME);

    expect(turningAngle('Apple')).toBeLessThan(90);
    await advance(SETTLE);
    expectInStrip('Apple');
  });

  it('turns back from where it is when released during the turn', async () => {
    await setup(pile(apple, banana));
    await lift('Banana');
    const before = await expectTurning('Apple');

    await release();

    expect(turningAngle('Apple')).toBeCloseTo(before);
    await advance(SETTLE);
    expectInStrip('Apple');
  });

  it('finishes its turn without a new entrance when the dragged card is played', async () => {
    await setup(pile(apple, banana));
    await lift('Banana');
    const before = await expectTurning('Apple');
    const entrance = jest.spyOn(NativeAnimated, 'timing');

    await update(pile(apple));
    await release('moved');

    expect(angleOf(faceWord('Apple')!)).toBeCloseTo(before);
    await advance(SETTLE);
    expectOnFace('Apple');
    expect(entrance).not.toHaveBeenCalled();
  });

  it('ends in the strip when the drag is cancelled', async () => {
    await setup(pile(apple, banana));
    await lift('Banana');
    await expectTurning('Apple');

    await act(async () => {
      drag.cancelDrag();
    });

    await advance(SETTLE);
    expectInStrip('Apple');
  });
});

describe('the word of a waste card covered or uncovered without a drag', () => {
  it('turns into the strip on a draw and keeps turning through a second draw', async () => {
    await setup(pile(apple));
    expectOnFace('Apple');

    await update(pile(apple, banana));
    const before = await expectTurning('Apple');

    await update(pile(apple, banana, cherry));
    expect(turningAngle('Apple')).toBeCloseTo(before);
    await expectTurning('Banana');

    await advance(SETTLE);
    expectInStrip('Apple');
    expectInStrip('Banana');
    expectOnFace('Cherry');
  });

  it('turns to the face when the top card is moved by a tap', async () => {
    await setup(pile(apple, banana));

    await update(pile(apple));
    await expectTurning('Apple');

    await advance(SETTLE);
    expectOnFace('Apple');
  });

  it('turns back from where it is when an undo reverses it', async () => {
    await setup(pile(apple, banana));
    await update(pile(apple));
    const before = await expectTurning('Apple');

    await update(pile(apple, banana));

    expect(turningAngle('Apple')).toBeCloseTo(before);
    expectOnFace('Banana');
    await advance(SETTLE);
    expectInStrip('Apple');
  });

  it('shows no strip for a card grabbed while its word is still turning', async () => {
    await setup(pile(apple, banana, cherry));
    await update(pile(apple, banana));
    await expectTurning('Banana');

    await lift('Banana');

    expect(strip('Banana')).toBeNull();
  });
});

describe('cards that newly appear on the waste pile', () => {
  it('shows them at rest on the first render', async () => {
    await setup(pile(apple, banana));

    expectInStrip('Apple');
    expectOnFace('Banana');
  });

  it('does not turn the drawn card', async () => {
    await setup(pile(apple));

    await update(pile(apple, banana));

    expectOnFace('Banana');
  });

  it('does not turn an older card that comes back into the fan', async () => {
    await setup(pile(banana, cherry, damson));

    await update(pile(apple, banana, cherry));

    expectInStrip('Apple');
  });
});

describe('a covered category card', () => {
  const tools = {
    label: 'Tools',
    kind: 'category' as const,
    wordCount: { current: 0, total: 4 },
    stackMark: true,
  };
  const fullFaceExtras = () => [
    within(screen.getByTestId('waste-row')).queryByText('CATEGORY'),
    screen.queryByTestId('waste-card-Tools-word-count'),
    screen.queryByTestId('waste-card-Tools-stack-mark'),
  ];

  it('fades its kicker, count and stack mark with the turn', async () => {
    await setup(pile(tools, banana));
    for (const extra of fullFaceExtras()) expect(extra).toBeNull();

    await lift('Banana');
    await expectTurning('Tools');
    for (const extra of fullFaceExtras()) expect(extra).not.toBeNull();

    await advance(SETTLE);
    expectOnFace('Tools');
    for (const extra of fullFaceExtras()) expect(extra).not.toBeNull();

    await release();
    await advance(SETTLE);
    expectInStrip('Tools');
    for (const extra of fullFaceExtras()) expect(extra).toBeNull();
  });
});
