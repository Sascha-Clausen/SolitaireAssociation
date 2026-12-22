import {
  act,
  render,
  renderHook,
  screen,
  userEvent,
  waitFor,
  within,
} from '@testing-library/react-native';
import { Animated, StyleSheet } from 'react-native';
import { GameScreen } from '@/presentation/screens/game-screen';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import type { GameState } from '@/domain/models/game-state';
import { TableauColumnView } from '@/presentation/components/tableau-column-view';
import { LandedCardPulse } from '@/presentation/components/landed-card-pulse';
import { DEFAULT_THEME } from '@/presentation/themes';
import { DragProvider, useDrag } from '@/presentation/drag/drag-context';
import { calculateCardSize, tableauStripHeight } from '@/presentation/layout/card-layout';
import type { CardId } from '@/domain/value-objects/card-id';
import { useGame, type UseGameResult } from '@/presentation/hooks/use-game';
import {
  selectGameViewModel,
  type CardViewModel,
  type TableauColumnViewModel,
} from '@/presentation/selectors/game-view-model';
import { en as strings } from '@/presentation/i18n/strings-en';
import {
  cardId,
  categoryCardId,
  createEngineFixture,
  createLevelFromSpec,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

const EMPTY_COLUMN: TableauColumnViewModel = {
  columnIndex: 0,
  cards: [],
  isEmpty: true,
  topCardId: null,
  validDestination: false,
  pulseKey: null,
  pulseCardIds: [],
};

describe('tableau column view', () => {
  it('empty column calls onColumnPress', async () => {
    const onColumnPress = jest.fn();
    await render(
      <TableauColumnView
        column={EMPTY_COLUMN}
        cardWidth={60}
        cardHeight={84}
        onColumnPress={onColumnPress}
      />,
    );

    await userEvent.press(screen.getByTestId('tableau-column-0'));

    expect(onColumnPress).toHaveBeenCalledWith(0);
  });

  it.each([4, 5, 6])('sizes an empty column to exactly one card with %i columns', async (count) => {
    const size = calculateCardSize(390, count);
    await render(
      <TableauColumnView column={EMPTY_COLUMN} cardWidth={size.width} cardHeight={size.height} />,
    );

    expect(screen.getByTestId('tableau-column-0')).toHaveStyle({
      width: size.width,
      height: size.height,
    });
  });

  it('lands a thrown card on the placeholder of an empty column', async () => {
    let dragApi!: ReturnType<typeof useDrag>;
    function Probe() {
      dragApi = useDrag();
      return null;
    }
    const sourceRef = { current: null };
    const thrown: CardViewModel = {
      id: cardId('word-a'),
      kind: 'word',
      label: 'Thrown',
      faceUp: true,
      selected: false,
      draggable: true,
      dragStackCardIds: [cardId('word-a')],
    };
    await render(
      <TestSafeArea>
        <DragProvider
          onDragStart={(id) => [id]}
          onDrop={async () => 'moved' as const}
          measure={async (ref) =>
            ref === sourceRef
              ? { x: 0, y: 0, width: 60, height: 84 }
              : { x: 300, y: 200, width: 60, height: 84 }
          }
        >
          <Probe />
          <TableauColumnView
            column={{ ...EMPTY_COLUMN, validDestination: true }}
            cardWidth={60}
            cardHeight={84}
          />
        </DragProvider>
      </TestSafeArea>,
    );

    await act(async () => {
      dragApi.startDrag({ cards: [thrown], sourceRef, cardWidth: 60, cardHeight: 84 });
    });
    await act(async () => {
      await dragApi.finishDrag({ x: 0, y: 0 }, { x: 1500, y: 1000 });
    });

    // From the source's top left corner to the placeholder's: the card covers it exactly.
    expect(dragApi.activeDrag).toMatchObject({ phase: 'flying', flight: { x: 300, y: 200 } });
  });

  it('face-down cards are not pressable', async () => {
    const onCardPress = jest.fn();
    const column: TableauColumnViewModel = {
      columnIndex: 1,
      cards: [
        {
          id: cardId('word-a'),
          kind: 'word',
          label: 'Hidden',
          faceUp: false,
          selected: false,
          draggable: false,
          dragStackCardIds: [],
        },
        {
          id: cardId('word-b'),
          kind: 'word',
          label: 'Shown',
          faceUp: true,
          selected: false,
          draggable: false,
          dragStackCardIds: [],
        },
      ],
      isEmpty: false,
      topCardId: cardId('word-b'),
      validDestination: false,
      pulseKey: null,
      pulseCardIds: [],
    };
    await render(
      <TableauColumnView
        column={column}
        cardWidth={60}
        cardHeight={84}
        onCardPress={onCardPress}
      />,
    );

    await userEvent.press(screen.getByTestId('tableau-card-word-a'));
    expect(onCardPress).not.toHaveBeenCalled();

    await userEvent.press(screen.getByTestId('tableau-card-word-b'));
    expect(onCardPress).toHaveBeenCalledWith('word-b');
  });

  const stripCard = (id: string, faceUp: boolean, kind: 'word' | 'category' = 'word') => ({
    id: cardId(id),
    kind,
    label: `Label ${id}`,
    faceUp,
    selected: false,
    draggable: false,
    dragStackCardIds: [] as readonly CardId[],
  });
  const stripColumn: TableauColumnViewModel = {
    columnIndex: 2,
    cards: [
      stripCard('down-a', false),
      stripCard('down-b', false),
      stripCard('up-c', true, 'category'),
      stripCard('up-d', true),
      stripCard('up-e', true),
    ],
    isEmpty: false,
    topCardId: cardId('up-e'),
    validDestination: false,
    pulseKey: null,
    pulseCardIds: [],
  };
  const STRIP_WIDTH = 60;
  const STRIP_HEIGHT = 84;
  const marginTopOf = (id: string): unknown => {
    let node = screen.getByTestId(`tableau-card-${id}`).parent;
    while (node && StyleSheet.flatten(node.props.style)?.marginTop === undefined) {
      node = node.parent;
    }
    return node ? StyleSheet.flatten(node.props.style).marginTop : undefined;
  };

  it('leaves the same strip showing on every covered card, face-up or face-down', async () => {
    await render(
      <TableauColumnView column={stripColumn} cardWidth={STRIP_WIDTH} cardHeight={STRIP_HEIGHT} />,
    );

    // One line of the 13-point word font at a 16-point line height, plus a 3-point border twice.
    expect(tableauStripHeight(STRIP_WIDTH)).toBe(22);
    const step = tableauStripHeight(STRIP_WIDTH) - STRIP_HEIGHT;
    expect(marginTopOf('down-a')).toBe(0);
    for (const id of ['down-b', 'up-c', 'up-d', 'up-e']) {
      expect(marginTopOf(id)).toBe(step);
    }
  });

  it('writes the word of each covered face-up card on one line in its top strip', async () => {
    await render(
      <TableauColumnView column={stripColumn} cardWidth={STRIP_WIDTH} cardHeight={STRIP_HEIGHT} />,
    );

    for (const id of ['up-c', 'up-d']) {
      const strip = screen.getByTestId(`tableau-card-${id}-strip`);
      expect(StyleSheet.flatten(strip.props.style).height).toBe(tableauStripHeight(STRIP_WIDTH));
      const text = within(strip).getByText(`Label ${id}`);
      expect(text.props.numberOfLines).toBe(1);
      expect(text.props.adjustsFontSizeToFit).toBe(true);
      expect(text.props.minimumFontScale).toBe(0.8);
      expect(text.props.ellipsizeMode).toBe('tail');
      // The word is written once, in the strip, not also in the middle of the face.
      expect(
        within(screen.getByTestId(`tableau-card-${id}`)).getAllByText(`Label ${id}`),
      ).toHaveLength(1);
    }
    expect(within(screen.getByTestId('tableau-card-up-c')).queryByText('CATEGORY')).toBeNull();
  });

  it('draws no strip on the top card or on face-down cards', async () => {
    await render(
      <TableauColumnView column={stripColumn} cardWidth={STRIP_WIDTH} cardHeight={STRIP_HEIGHT} />,
    );

    for (const id of ['down-a', 'down-b', 'up-e']) {
      expect(screen.queryByTestId(`tableau-card-${id}-strip`)).toBeNull();
    }
    expect(screen.getByText('Label up-e')).toBeTruthy();
  });

  it('shows the full face of the card below a run while that run is carried', async () => {
    const runColumn: TableauColumnViewModel = {
      ...stripColumn,
      cards: stripColumn.cards.map((card) =>
        card.id === cardId('up-e')
          ? { ...card, draggable: true, dragStackCardIds: [cardId('up-e')] }
          : card,
      ),
    };
    let dragApi!: ReturnType<typeof useDrag>;
    function Probe() {
      dragApi = useDrag();
      return null;
    }
    const sourceRef = { current: null };
    await render(
      <TestSafeArea>
        <DragProvider
          onDragStart={(id) => [id]}
          onDrop={async () => 'rejected' as const}
          measure={async () => ({ x: 0, y: 0, width: STRIP_WIDTH, height: STRIP_HEIGHT })}
        >
          <Probe />
          <TableauColumnView column={runColumn} cardWidth={STRIP_WIDTH} cardHeight={STRIP_HEIGHT} />
        </DragProvider>
      </TestSafeArea>,
    );
    expect(screen.getByTestId('tableau-card-up-d-strip')).toBeTruthy();

    await act(async () => {
      dragApi.startDrag({
        cards: [runColumn.cards[4]],
        sourceRef,
        cardWidth: STRIP_WIDTH,
        cardHeight: STRIP_HEIGHT,
      });
    });

    // The word slides to the centre first.
    await waitFor(() => expect(screen.queryByTestId('tableau-card-up-d-strip')).toBeNull());
    expect(within(screen.getByTestId('tableau-card-up-d')).getByText('Label up-d')).toBeTruthy();
    expect(screen.getByTestId('tableau-card-up-c-strip')).toBeTruthy();
  });
});

const TULIP = wordCardId('flowers', 'Tulip');
const ROSE = wordCardId('flowers', 'Rose');
const LILY = wordCardId('flowers', 'Lily');
const DOG = wordCardId('pets', 'Dog');
const CAT = wordCardId('pets', 'Cat');
const RED = wordCardId('colors', 'Red');

/**
 * Column 0 holds a face-up flowers stack (Tulip, Rose) over a face-down Dog. Column 1 ends in a
 * face-up Lily, column 2 is empty, and column 3 holds a lone Red.
 */
const TABLEAU_SPEC: LevelSpec = {
  id: 'level-tableau',
  name: 'Tableau Level',
  moves: 20,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose', 'Lily'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
    { id: 'colors', name: 'Colors', words: ['Red', 'Blue'] },
  ],
  tableau: [[DOG, TULIP, ROSE], [CAT, LILY], [], [RED]],
  drawPile: [
    categoryCardId('flowers'),
    categoryCardId('pets'),
    categoryCardId('colors'),
    wordCardId('colors', 'Blue'),
  ],
  faceUp: { [TULIP]: true },
};

type GameResult = { readonly current: UseGameResult };

async function renderTableauGame() {
  const level = createLevelFromSpec(TABLEAU_SPEC);
  const services = makeServices([level]);
  const rendered = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(rendered.result.current.phase).toBe('ready'));
  return rendered;
}

function currentState(result: GameResult): GameState {
  const state = result.current.state;
  if (state === null) {
    throw new Error('Expected a loaded game state.');
  }
  return state;
}

async function press(result: GameResult, id: string) {
  await act(async () => {
    result.current.pressCard(cardId(id));
  });
  await waitFor(() => expect(result.current.busy).toBe(false));
}

describe('useGame tableau moves', () => {
  it('stack moves to another column', async () => {
    const { result } = await renderTableauGame();
    const before = currentState(result);

    await press(result, TULIP);
    await press(result, LILY);

    const after = currentState(result);
    expect(after.movesRemaining).toBe(before.movesRemaining - 1);
    expect(after.tableau[1]).toEqual([CAT, LILY, TULIP, ROSE]);
    expect(after.tableau[0]).toEqual([DOG]);
    expect(result.current.selectedCardId).toBeNull();
  });

  it('same column re-selects', async () => {
    const { result } = await renderTableauGame();
    const before = currentState(result);

    await press(result, TULIP);
    await press(result, ROSE);

    expect(result.current.selectedCardId).toBe(ROSE);
    expect(currentState(result).movesRemaining).toBe(before.movesRemaining);
    expect(currentState(result).tableau).toEqual(before.tableau);
  });

  it('empty column destination', async () => {
    const { result } = await renderTableauGame();
    const before = currentState(result);

    await press(result, TULIP);
    await act(async () => {
      result.current.pressColumn(2);
    });
    await waitFor(() => expect(result.current.busy).toBe(false));

    const after = currentState(result);
    expect(after.movesRemaining).toBe(before.movesRemaining - 1);
    expect(after.tableau[2]).toEqual([TULIP, ROSE]);
    expect(result.current.selectedCardId).toBeNull();
  });

  it('invalid destination costs zero moves', async () => {
    const { result } = await renderTableauGame();
    const before = currentState(result);

    await press(result, RED);
    await press(result, LILY);

    const after = currentState(result);
    expect(after.movesRemaining).toBe(before.movesRemaining);
    expect(after.tableau).toEqual(before.tableau);
    expect(result.current.feedback?.message).toBe(strings.feedback.invalidMove);
    expect(result.current.selectedCardId).toBeNull();
  });

  it('a word stack dropped on its own category card is rejected with the cap message', async () => {
    const level = createLevelFromSpec({
      ...TABLEAU_SPEC,
      id: 'level-tableau-cap',
      tableau: [[DOG, TULIP, ROSE], [CAT, categoryCardId('flowers')], [], [RED]],
      drawPile: [
        LILY,
        categoryCardId('pets'),
        categoryCardId('colors'),
        wordCardId('colors', 'Blue'),
      ],
    });
    const services = makeServices([level]);
    const { result } = await renderHook(() => useGame(level.id), {
      wrapper: makeWrapper(services),
    });
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    const before = currentState(result);

    await press(result, TULIP);
    await press(result, categoryCardId('flowers'));

    const after = currentState(result);
    expect(after.movesRemaining).toBe(before.movesRemaining);
    expect(after.tableau).toEqual(before.tableau);
    expect(result.current.feedback?.message).toBe(strings.feedback.categoryCapped);
    expect(strings.feedback.categoryCapped).toBe(
      'Words join a category only in a foundation slot.',
    );
  });
});

describe('GameScreen tableau taps', () => {
  it('taps move a stack onto a card and into an empty column', async () => {
    const user = userEvent.setup();
    const level = createLevelFromSpec(TABLEAU_SPEC);
    const Wrapper = makeWrapper(makeServices([level]));
    await render(
      <TestSafeArea>
        <Wrapper>
          <GameScreen levelId={level.id} />
        </Wrapper>
      </TestSafeArea>,
    );
    await screen.findByText('Tableau Level');

    await user.press(screen.getByTestId(`tableau-card-${TULIP}`));
    await user.press(screen.getByTestId('tableau-column-2'));

    const emptyColumn = await screen.findByTestId('tableau-column-2');
    expect(within(emptyColumn).getByTestId(`tableau-card-${TULIP}`)).toBeTruthy();
    expect(within(emptyColumn).getByTestId(`tableau-card-${ROSE}`)).toBeTruthy();

    await user.press(screen.getByTestId(`tableau-card-${TULIP}`));
    await user.press(screen.getByTestId(`tableau-card-${LILY}`));

    const lilyColumn = await screen.findByTestId('tableau-column-1');
    expect(within(lilyColumn).getByTestId(`tableau-card-${TULIP}`)).toBeTruthy();
    expect(screen.getByText('18')).toBeTruthy();
  });
});

describe('tableau column landed pulse', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  const dipRuns = (timing: jest.SpyInstance) =>
    timing.mock.calls.filter(([, config]) => config.duration === 300).length;

  async function renderColumn(pulseKey: number | null) {
    const { level, state } = createEngineFixture();
    const Wrapper = makeWrapper(makeServices([level]));
    const base = selectGameViewModel(state, level).tableauColumns[1];
    const landed = base.cards[base.cards.length - 1].id;
    const element = (key: number | null) => (
      <Wrapper>
        <TableauColumnView
          column={{ ...base, pulseKey: key, pulseCardIds: key === null ? [] : [landed] }}
          cardWidth={60}
          cardHeight={84}
        />
      </Wrapper>
    );
    const timing = jest.spyOn(Animated, 'timing');
    timing.mockClear();
    const view = await render(element(pulseKey));
    await act(async () => {});
    return { ...view, element, timing };
  }

  it('dips the landed card once when the column gets a new pulse key', async () => {
    const { rerender, element, timing } = await renderColumn(null);
    timing.mockClear();

    await rerender(element(5));

    expect(dipRuns(timing)).toBe(1);
    expect(screen.getAllByTestId('landed-pulse')).toHaveLength(1);
  });

  it('does not replay an old pulse when the board is rebuilt', async () => {
    const { timing } = await renderColumn(5);

    expect(dipRuns(timing)).toBe(0);
  });
});

describe('landed card glow', () => {
  it('flashes in its own color, not the selection ring’s', async () => {
    await render(
      <LandedCardPulse
        progress={new Animated.Value(0)}
        joinAnimation="glow"
        active
        runOffset={0}
        radius={8}
      >
        {null}
      </LandedCardPulse>,
    );

    const { landedGlow, selection } = DEFAULT_THEME.colors;
    expect(screen.getByTestId('landed-pulse-glow', { includeHiddenElements: true })).toHaveStyle({
      borderColor: landedGlow,
    });
    expect(landedGlow).not.toBe(selection);
  });
});
