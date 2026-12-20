import { act, render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import type { ViewRef } from '@/presentation/drag/drag-context';
import type { Rect } from '@/presentation/drag/drop-zones';
import { GameScreen } from '@/presentation/screens/game-screen';
import { en as strings } from '@/presentation/i18n/strings-en';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { TEST_CARD_IDS, createValidLevel } from '@tests/support/fixtures/levels';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const level = createValidLevel();

/**
 * Column 0 is a two-card flowers category stack ([Tulip, Flowers cap]); column 1 is a lone Rose,
 * a legal landing spot for that whole stack (docs/game-rules.md §6.3).
 */
function createStackLevel(): LevelDefinition {
  const base = createValidLevel();
  const { categoryFlowers, tulip, rose, categoryPets, dog, cat } = TEST_CARD_IDS;
  return {
    ...base,
    id: 'level-stack',
    cards: base.cards.map((card) =>
      card.id === tulip || card.id === categoryFlowers || card.id === rose
        ? { ...card, faceUp: true }
        : card,
    ),
    tableau: [[tulip, categoryFlowers], [rose], [categoryPets, cat]],
    drawPile: [dog],
  };
}

/**
 * Column 0 is a two-word face-up stack ([Tulip, Rose], Rose on top); column 1 is empty, a legal
 * landing spot for that whole stack. The Flowers card waits in the draw pile.
 */
function createWordStackLevel(): LevelDefinition {
  const base = createValidLevel();
  const { categoryFlowers, tulip, rose, categoryPets, cat, dog } = TEST_CARD_IDS;
  return {
    ...base,
    id: 'level-word-stack-drag',
    cards: base.cards.map((card) =>
      card.id === tulip || card.id === rose ? { ...card, faceUp: true } : card,
    ),
    tableau: [[tulip, rose], [], [categoryPets, cat]],
    drawPile: [dog, categoryFlowers],
  };
}

/**
 * Column 0 is a whole flowers category stack ([Tulip, Rose, Flowers cap]); column 1 is empty.
 */
function createMixedRunLevel(): LevelDefinition {
  const base = createValidLevel();
  const { categoryFlowers, tulip, rose, categoryPets, cat, dog } = TEST_CARD_IDS;
  return {
    ...base,
    id: 'level-mixed-run-drag',
    cards: base.cards.map((card) =>
      card.id === categoryFlowers || card.id === tulip || card.id === rose
        ? { ...card, faceUp: true }
        : card,
    ),
    tableau: [[tulip, rose, categoryFlowers], [], [categoryPets, cat]],
    drawPile: [dog],
  };
}

const SOURCE_RECT: Rect = { x: 0, y: 300, width: 50, height: 70 };
const BOARD_RECT: Rect = { x: 0, y: 0, width: 1000, height: 1000 };

const rectFor = (testID: string | undefined): Rect | null => {
  if (testID === 'foundation-scroll') return { x: 0, y: 0, width: 1000, height: 150 };
  if (testID === 'tableau-scroll') return { x: 0, y: 200, width: 1000, height: 600 };
  const slot = /^foundation-slot-(\d+)$/.exec(testID ?? '');
  if (slot) return { x: Number(slot[1]) * 100, y: 0, width: 90, height: 100 };
  const column = /^tableau-column-(\d+)$/.exec(testID ?? '');
  if (column) return { x: Number(column[1]) * 100, y: 300, width: 90, height: 200 };
  return null;
};

const dragMeasure = async (ref: ViewRef): Promise<Rect | null> => {
  const node = ref.current as unknown as { props?: { testID?: string; collapsable?: boolean } };
  const known = rectFor(node?.props?.testID);
  if (known) return known;
  return node?.props?.collapsable === false ? SOURCE_RECT : BOARD_RECT;
};

async function renderDragGame(gameLevel: LevelDefinition) {
  const Wrapper = makeWrapper(makeServices([gameLevel]));
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={gameLevel.id} dragMeasure={dragMeasure} />
      </Wrapper>
    </TestSafeArea>,
  );
  await screen.findByText(gameLevel.name);
}

/** Drags a card by (translationX, translationY) from its source centre (25, 335) and drops it. */
async function dragCard(id: string, translationX: number, translationY: number) {
  await act(async () => {
    fireGestureHandler(getByGestureTestId(`drag-card-${id}`), [
      { oldState: 0, state: 2 },
      { oldState: 2, state: 4 },
      { oldState: 4, state: 4, translationX, translationY },
      { oldState: 4, state: 5, translationX, translationY },
    ]);
  });
}

describe('GameScreen drag', () => {
  it('dragging a card onto a foundation slot applies the move and spends one move', async () => {
    await renderDragGame(level);
    expect(within(screen.getByTestId('moves-pill')).getByText(String(level.moves))).toBeTruthy();

    // Source centre is (25, 335); +100 x, -300 y lands in foundation slot 1.
    await dragCard(TEST_CARD_IDS.categoryPets, 100, -300);

    await waitFor(() =>
      expect(
        within(screen.getByTestId('moves-pill')).getByText(String(level.moves - 1)),
      ).toBeTruthy(),
    );
  });

  it('dragging a face-up card carries the cards above it to another column in one move', async () => {
    const stackLevel = createStackLevel();
    await renderDragGame(stackLevel);

    // Source centre is (25, 335); +100 x, +65 y lands in column 1 (x 100-190, y 300-500).
    await dragCard(TEST_CARD_IDS.categoryFlowers, 100, 65);

    await waitFor(() =>
      expect(
        within(screen.getByTestId('moves-pill')).getByText(String(stackLevel.moves - 1)),
      ).toBeTruthy(),
    );
    // Both stack cards left column 0 together: one move, one drop, order kept.
    const column1 = screen.getByTestId('tableau-column-1');
    expect(within(column1).getByTestId(`tableau-card-${TEST_CARD_IDS.rose}`)).toBeTruthy();
    expect(
      within(column1).getByTestId(`tableau-card-${TEST_CARD_IDS.categoryFlowers}`),
    ).toBeTruthy();
    expect(within(column1).getByTestId(`tableau-card-${TEST_CARD_IDS.tulip}`)).toBeTruthy();
    expect(
      within(screen.getByTestId('tableau-column-0')).queryByTestId(
        `tableau-card-${TEST_CARD_IDS.tulip}`,
      ),
    ).toBeNull();
  });

  it('dragging the bottom word of a word stack carries the words above it in one move', async () => {
    const stackLevel = createWordStackLevel();
    await renderDragGame(stackLevel);

    // Source centre is (25, 335); +100 x, +65 y lands in column 1 (x 100-190, y 300-500).
    await dragCard(TEST_CARD_IDS.tulip, 100, 65);

    await waitFor(() =>
      expect(
        within(screen.getByTestId('moves-pill')).getByText(String(stackLevel.moves - 1)),
      ).toBeTruthy(),
    );
    const column1 = screen.getByTestId('tableau-column-1');
    expect(within(column1).getByTestId(`tableau-card-${TEST_CARD_IDS.tulip}`)).toBeTruthy();
    expect(within(column1).getByTestId(`tableau-card-${TEST_CARD_IDS.rose}`)).toBeTruthy();
    expect(
      within(screen.getByTestId('tableau-column-0')).queryByTestId(
        `tableau-card-${TEST_CARD_IDS.tulip}`,
      ),
    ).toBeNull();
  });

  it('dragging a category card lifts its stack onto an empty foundation slot', async () => {
    const stackLevel = createStackLevel();
    await renderDragGame(stackLevel);

    // Source centre is (25, 335); +20 x, -285 y lands in the centre of foundation slot 0.
    await dragCard(TEST_CARD_IDS.categoryFlowers, 20, -285);

    await waitFor(() =>
      expect(
        within(screen.getByTestId('moves-pill')).getByText(String(stackLevel.moves - 1)),
      ).toBeTruthy(),
    );
    const slot = screen.getByTestId('foundation-slot-0');
    expect(within(slot).getByText('Flowers')).toBeTruthy();
    expect(within(slot).getByText('1 / 2')).toBeTruthy();
    const column0 = screen.getByTestId('tableau-column-0');
    expect(
      within(column0).queryByTestId(`tableau-card-${TEST_CARD_IDS.categoryFlowers}`),
    ).toBeNull();
    expect(within(column0).queryByTestId(`tableau-card-${TEST_CARD_IDS.tulip}`)).toBeNull();
    expect(screen.queryByText(strings.feedback.invalidMove)).toBeNull();
  });

  it('dragging the middle word of a category stack carries the whole stack', async () => {
    const runLevel = createMixedRunLevel();
    await renderDragGame(runLevel);

    // Source centre is (25, 335); +100 x, +65 y lands in column 1 (x 100-190, y 300-500).
    await dragCard(TEST_CARD_IDS.rose, 100, 65);

    await waitFor(() =>
      expect(
        within(screen.getByTestId('moves-pill')).getByText(String(runLevel.moves - 1)),
      ).toBeTruthy(),
    );
    const column1 = screen.getByTestId('tableau-column-1');
    for (const id of [TEST_CARD_IDS.tulip, TEST_CARD_IDS.categoryFlowers, TEST_CARD_IDS.rose]) {
      expect(within(column1).getByTestId(`tableau-card-${id}`)).toBeTruthy();
    }
  });

  it('dragging the lower word of a run with its category card activates the whole run', async () => {
    const runLevel = createMixedRunLevel();
    await renderDragGame(runLevel);

    // Source centre is (25, 335); +20 x, -285 y lands in the centre of foundation slot 0.
    await dragCard(TEST_CARD_IDS.tulip, 20, -285);

    await waitFor(() =>
      expect(
        within(screen.getByTestId('moves-pill')).getByText(String(runLevel.moves - 1)),
      ).toBeTruthy(),
    );
    const column0 = screen.getByTestId('tableau-column-0');
    for (const id of [TEST_CARD_IDS.tulip, TEST_CARD_IDS.categoryFlowers, TEST_CARD_IDS.rose]) {
      expect(within(column0).queryByTestId(`tableau-card-${id}`)).toBeNull();
    }
    expect(screen.queryByText(strings.feedback.invalidMove)).toBeNull();
  });

  it('starts a drag after the Drag starts after option, and follows a change', async () => {
    const services = makeServices([level]);
    await services.options.set({ ...services.options.get(), dragMinDistance: 12 });
    const Wrapper = makeWrapper(services);
    await render(
      <TestSafeArea>
        <Wrapper>
          <GameScreen levelId={level.id} dragMeasure={dragMeasure} />
        </Wrapper>
      </TestSafeArea>,
    );
    await screen.findByText(level.name);
    const minDistance = () =>
      (
        getByGestureTestId(`drag-card-${TEST_CARD_IDS.categoryPets}`) as unknown as {
          config: { minDist?: number };
        }
      ).config.minDist;

    expect(minDistance()).toBe(12);

    await act(async () => {
      await services.options.set({ ...services.options.get(), dragMinDistance: 20 });
    });

    expect(minDistance()).toBe(20);
  });

  it.each([['the menu', 'game-menu-button']])(
    'lifts nothing while %s is open',
    async (_name, openerTestId) => {
      const user = userEvent.setup();
      await renderDragGame(level);
      await user.press(screen.getByTestId(openerTestId));

      await dragCard(TEST_CARD_IDS.categoryPets, 100, -300);

      expect(within(screen.getByTestId('moves-pill')).getByText(String(level.moves))).toBeTruthy();
    },
  );
});
