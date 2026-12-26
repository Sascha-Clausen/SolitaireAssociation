import { useEffect, useRef } from 'react';
import { Animated as NativeAnimated, StyleSheet, View } from 'react-native';
import { getAnimatedStyle } from 'react-native-reanimated';
import { act, render, screen, within } from '@testing-library/react-native';
import { unsafeCardId, type CardId } from '@/domain/value-objects/card-id';
import { Tableau } from '@/presentation/components/tableau';
import { DragProvider, useDrag, type ViewRef } from '@/presentation/drag/drag-context';
import { DragLayer } from '@/presentation/drag/drag-layer';
import type { Rect } from '@/presentation/drag/drop-zones';
import type { DropResult } from '@/presentation/hooks/use-game';
import { WORD_LABEL_MAX_LINES } from '@/presentation/layout/card-label';
import { tableauStripHeight } from '@/presentation/layout/card-layout';
import { WORD_TURN_MS } from '@/presentation/layout/word-turn';
import type {
  CardViewModel,
  TableauColumnViewModel,
} from '@/presentation/selectors/game-view-model';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const W = 60;
const H = 84;
const FRAME = 16;
/** Longer than any slide, snap-back or flight. */
const SETTLE = 600;
/** How far a word moves: from the card centre up to the centre of the strip, below the border. */
const OFFSET = 1 + tableauStripHeight(W) / 2 - H / 2;
const SOURCE: Rect = { x: 100, y: 200, width: W, height: H };
/** Where every column and the drag layer are measured. */
const ZONE: Rect = { x: 300, y: 200, width: W, height: H };

/** A card is known by its label, which is also its ID. */
type CardInput = Partial<CardViewModel> & { readonly label: string };

const apple = { label: 'Apple' };
const banana = { label: 'Banana' };
const cherry = { label: 'Cherry' };
const damson = { label: 'Damson' };
const fruit = { label: 'Fruit', kind: 'category' as const };

/** One column from bottom to top; every face-up card drags the run above it. */
function column(columnIndex: number, ...inputs: CardInput[]): TableauColumnViewModel {
  const cards = inputs.map((input, index): CardViewModel => {
    const faceUp = input.faceUp ?? true;
    return {
      id: unsafeCardId(input.label),
      kind: 'word',
      faceUp,
      selected: false,
      draggable: faceUp,
      dragStackCardIds: faceUp ? inputs.slice(index).map((card) => unsafeCardId(card.label)) : [],
      ...input,
    };
  });
  return {
    columnIndex,
    cards,
    isEmpty: cards.length === 0,
    topCardId: cards.at(-1)?.id ?? null,
    validDestination: false,
    pulseKey: null,
    pulseCardIds: [],
  };
}

const columnsOf = (...piles: CardInput[][]) => piles.map((cards, index) => column(index, ...cards));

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

let carried: readonly CardId[] = [];
let resolveDrop!: (result: DropResult) => void;

function tree(columns: readonly TableauColumnViewModel[], dealKey: number) {
  return (
    <TestSafeArea>
      <DragProvider
        onDragStart={() => carried}
        onDrop={() =>
          new Promise<DropResult>((resolve) => {
            resolveDrop = resolve;
          })
        }
        measure={async (ref) => {
          if (ref === sourceRef) return SOURCE;
          return ref.current ? ZONE : null;
        }}
      >
        <Probe />
        <Tableau columnGap={6} columns={columns} cardWidth={W} cardHeight={H} dealKey={dealKey} />
        <DragLayer />
      </DragProvider>
    </TestSafeArea>
  );
}

let rerenderTree: (element: React.ReactElement) => Promise<void>;

async function setup(columns: readonly TableauColumnViewModel[]) {
  ({ rerender: rerenderTree } = await render(tree(columns, 0)));
}

const update = (columns: readonly TableauColumnViewModel[], dealKey = 0) =>
  rerenderTree(tree(columns, dealKey));

async function advance(ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += FRAME) {
    await act(async () => {
      jest.advanceTimersByTime(FRAME);
    });
  }
}

/** Drags a run, bottom card first. */
async function lift(...labels: string[]) {
  const cards = column(0, ...labels.map((label) => ({ label }))).cards;
  carried = cards.map((card) => card.id);
  await act(async () => {
    drag.startDrag({ cards, sourceRef, cardWidth: W, cardHeight: H });
  });
}

/**
 * Releases the dragged cards. As in the game, a move renders the new columns before the drop
 * resolves, while the cards still count as being in the hand.
 */
async function release(
  result: DropResult,
  moved?: readonly TableauColumnViewModel[],
  { velocity = { x: 0, y: 0 }, whileInHand = () => {} } = {},
) {
  // The ghost has left its card, so a snap-back has a way to fly.
  await act(async () => {
    drag.translationX.set(40);
  });
  let finished!: Promise<DropResult>;
  await act(async () => {
    finished = drag.finishDrag({ x: 40, y: 0 }, velocity);
  });
  if (moved) await update(moved);
  whileInHand();
  await act(async () => {
    resolveDrop(result);
    await finished;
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

const shiftOf = (element: Element) =>
  Number(styleOf(element).transform?.find((entry) => 'translateY' in entry)?.translateY ?? 0);

const strip = (label: string) => screen.queryByTestId(`tableau-card-${label}-strip`);
const faceWord = (label: string) =>
  within(screen.getByTestId(`tableau-card-${label}`))
    .queryAllByText(label)
    .find((element) => element.props.numberOfLines === WORD_LABEL_MAX_LINES) ?? null;

/**
 * How far a sliding word is above the card centre, checked to read as one word: both texts at the
 * same height, opacities adding to 1.
 */
function slide(label: string): number {
  const stripElement = strip(label);
  const face = faceWord(label);
  expect(stripElement).not.toBeNull();
  expect(face).not.toBeNull();
  // The strip text starts in the strip, `OFFSET` above the face text.
  expect(shiftOf(stripElement!) + OFFSET).toBeCloseTo(shiftOf(face!));
  expect(styleOf(stripElement!).opacity! + styleOf(face!).opacity!).toBeCloseTo(1);
  return shiftOf(face!);
}

function expectInStrip(label: string) {
  expect(faceWord(label)).toBeNull();
  expect(styleOf(strip(label)!).transform).toBeUndefined();
  expect(styleOf(strip(label)!).opacity).toBeUndefined();
}

function expectOnFace(label: string) {
  expect(strip(label)).toBeNull();
  expect(faceWord(label)).not.toBeNull();
  expect(styleOf(faceWord(label)!).transform).toBeUndefined();
  expect(styleOf(faceWord(label)!).opacity).toBeUndefined();
}

/** A slide that is under way: past its start and short of both ends. */
async function expectSliding(label: string) {
  await advance(2 * FRAME);
  const shift = slide(label);
  expect(shift).toBeLessThan(0);
  expect(shift).toBeGreaterThan(OFFSET);
  return shift;
}

beforeEach(() => {
  carried = [];
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('the word of a tableau card that is covered or uncovered', () => {
  const before = columnsOf([apple, banana], [cherry]);
  const after = columnsOf([apple, banana, cherry], []);

  it('slides into the strip when a card lands on it', async () => {
    await setup(before);
    expectOnFace('Banana');

    await update(after);
    expect(slide('Banana')).toBeCloseTo(0);
    await expectSliding('Banana');
    expectInStrip('Apple');
    expectOnFace('Cherry');

    await advance(SETTLE);
    expectInStrip('Apple');
    expectInStrip('Banana');
    expectOnFace('Cherry');
  });

  it('keeps the strip out of the layout, so the centred word does not jump down', async () => {
    await setup(before);
    await update(after);

    expect(StyleSheet.flatten(strip('Banana')!.props.style)).toMatchObject({
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
    });

    await advance(SETTLE);
    expect(StyleSheet.flatten(strip('Banana')!.props.style).position).toBeUndefined();
  });

  it('slides back to the centre on an undo', async () => {
    await setup(before);
    await update(after);
    await advance(SETTLE);

    await update(before);
    expect(slide('Banana')).toBeCloseTo(OFFSET);
    await expectSliding('Banana');

    await advance(SETTLE);
    expectOnFace('Banana');
  });

  it('turns back from where it is when an undo comes during the slide', async () => {
    await setup(before);
    await update(after);
    const shift = await expectSliding('Banana');

    await update(before);

    expect(slide('Banana')).toBeCloseTo(shift);
    await advance(SETTLE);
    expectOnFace('Banana');
  });

  it('keeps sliding while a second card lands on the column', async () => {
    await setup(columnsOf([apple], [banana], [cherry]));
    await update(columnsOf([apple, banana], [], [cherry]));
    const shift = await expectSliding('Apple');

    await update(columnsOf([apple, banana, cherry], [], []));

    expect(slide('Apple')).toBeCloseTo(shift);
    await expectSliding('Banana');
    await advance(SETTLE);
    expectInStrip('Apple');
    expectInStrip('Banana');
    expectOnFace('Cherry');
  });

  it('reads as one word in every frame of a slide', async () => {
    await setup(before);
    await update(after);

    let shift = slide('Banana');
    let frames = 0;
    while (faceWord('Banana')) {
      const next = slide('Banana');
      expect(next).toBeLessThanOrEqual(shift);
      shift = next;
      frames += 1;
      expect(frames).toBeLessThan(SETTLE / FRAME);
      await advance(FRAME);
    }

    expect(frames).toBeGreaterThan(5);
    expectInStrip('Banana');
  });

  it('slides under a category card that caps the run', async () => {
    await setup(columnsOf([apple], [fruit]));

    await update(columnsOf([apple, fruit], []));
    await expectSliding('Apple');

    await advance(SETTLE);
    expectInStrip('Apple');
  });

  it('plays no entrance again for the covered card', async () => {
    await setup(before);
    await advance(SETTLE);
    const entrance = jest.spyOn(NativeAnimated, 'timing');

    await update(after);
    await advance(SETTLE);

    // Only the card that is new in its column enters.
    expect(entrance).toHaveBeenCalledTimes(1);
  });
});

describe('the word of a tableau card under a dragged card', () => {
  const before = columnsOf([apple], [banana, cherry]);
  const after = columnsOf([apple, banana, cherry], []);

  it('moves only once the dropped stack has left the hand', async () => {
    await setup(before);
    await lift('Banana', 'Cherry');
    await advance(SETTLE);
    expectOnFace('Apple');
    expectInStrip('Banana');

    await release('moved', after, { whileInHand: () => expectOnFace('Apple') });

    await expectSliding('Apple');
    // The cards inside the stack keep their word in the strip.
    expectInStrip('Banana');
    await advance(SETTLE);
    expectInStrip('Apple');
    expectInStrip('Banana');
    expectOnFace('Cherry');
  });

  it('moves no word when a stack snaps back', async () => {
    await setup(before);
    await lift('Banana', 'Cherry');

    await release('rejected');
    expect(drag.activeDrag?.phase).toBe('returning');

    for (let elapsed = 0; elapsed < SETTLE; elapsed += FRAME) {
      expectOnFace('Apple');
      expect(styleOf(strip('Banana')!).transform).toBeUndefined();
      await advance(FRAME);
    }
    expect(drag.activeDrag).toBeNull();
    expectInStrip('Banana');
  });

  it('slides during the flight of a redirected card', async () => {
    const [target, source] = before;
    await setup([{ ...target, validDestination: true }, source]);
    await lift('Banana', 'Cherry');

    await release('moved', after, { velocity: { x: 1500, y: 0 } });
    expect(drag.activeDrag?.phase).toBe('flying');

    await expectSliding('Apple');
    await advance(WORD_TURN_MS);
    expect(drag.activeDrag?.phase).toBe('flying');
    expectInStrip('Apple');
    await advance(SETTLE);
    expect(drag.activeDrag).toBeNull();
    expectInStrip('Apple');
  });

  it('takes both words along when a card is grabbed during the slide', async () => {
    await setup(columnsOf([apple, banana], [cherry]));
    await update(columnsOf([apple, banana, cherry], []));
    await expectSliding('Banana');

    await lift('Apple', 'Banana', 'Cherry');

    const hidden = { includeHiddenElements: true };
    const card = screen.getByTestId('tableau-card-Banana', hidden);
    expect(styleOf(card).opacity).toBe(0);
    expect(within(card).getAllByText('Banana', hidden)).toHaveLength(2);
  });
});

describe('tableau words that do not slide', () => {
  it('shows the resting state on the first render', async () => {
    await setup(columnsOf([apple, banana]));

    expectInStrip('Apple');
    expectOnFace('Banana');
  });

  it('covers nothing in an empty column', async () => {
    await setup(columnsOf([], [apple]));

    await update(columnsOf([apple], []));

    expectOnFace('Apple');
  });

  it('keeps a flipped card in the centre', async () => {
    const down = { ...damson, faceUp: false };
    await setup(columnsOf([down, apple], []));

    await update(columnsOf([damson], [apple]));

    expectOnFace('Damson');
    expectOnFace('Apple');
  });

  it('shows a new deal at rest at once', async () => {
    await setup(columnsOf([apple, banana], []));

    await update(columnsOf([apple], [banana]), 1);

    expectOnFace('Apple');
    await advance(SETTLE);
    expectOnFace('Apple');
  });

  it('stops a slide at a new deal and starts the next one from the right end', async () => {
    const before = columnsOf([apple], [banana]);
    const after = columnsOf([apple, banana], []);
    await setup(before);
    await update(after);
    await expectSliding('Apple');

    await update(before, 1);
    expectOnFace('Apple');
    await advance(SETTLE);
    expectOnFace('Apple');

    await update(after, 1);
    expect(slide('Apple')).toBeCloseTo(0);
    await advance(SETTLE);
    expectInStrip('Apple');
  });
});
