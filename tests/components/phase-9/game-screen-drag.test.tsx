import { act, render, screen, waitFor, within } from '@testing-library/react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import type { ViewRef } from '@/presentation/drag/drag-context';
import type { Rect } from '@/presentation/drag/drop-zones';
import { GameScreen } from '@/presentation/screens/game-screen';
import { strings } from '@/presentation/strings';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { TEST_CARD_IDS, createValidLevel } from '../../fixtures/levels';
import { makeServices, makeWrapper } from '../phase-7/test-services';
import { TestSafeArea } from '../test-utils';

const level = createValidLevel();

/**
 * Column 0 is a two-card face-up stack of flowers ([Flowers category, Tulip]); column 1 is a lone
 * Rose, a legal landing spot for that whole stack.
 */
function createStackLevel(): LevelDefinition {
  const base = createValidLevel();
  const { categoryFlowers, tulip, rose, categoryPets, dog, cat } = TEST_CARD_IDS;
  return {
    ...base,
    id: 'level-stack',
    cards: base.cards.map((card) =>
      card.id === categoryFlowers || card.id === rose ? { ...card, faceUp: true } : card,
    ),
    tableau: [[categoryFlowers, tulip], [rose], [categoryPets, cat]],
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

describe('GameScreen drag', () => {
  it('dragging a card onto a foundation slot applies the move and spends one move', async () => {
    const Wrapper = makeWrapper(makeServices([level]));
    await render(
      <TestSafeArea>
        <Wrapper>
          <GameScreen levelId={level.id} dragMeasure={dragMeasure} />
        </Wrapper>
      </TestSafeArea>,
    );
    await screen.findByText(level.name);
    expect(screen.getByLabelText(strings.game.movesRemaining(level.moves))).toBeTruthy();

    // Source centre is (25, 335); +100 x, -300 y lands in foundation slot 1.
    await act(async () => {
      fireGestureHandler(getByGestureTestId(`drag-card-${TEST_CARD_IDS.categoryPets}`), [
        { oldState: 0, state: 2 },
        { oldState: 2, state: 4 },
        { oldState: 4, state: 4, translationX: 100, translationY: -300 },
        { oldState: 4, state: 5, translationX: 100, translationY: -300 },
      ]);
    });

    await waitFor(() =>
      expect(screen.getByLabelText(strings.game.movesRemaining(level.moves - 1))).toBeTruthy(),
    );
  });

  it('dragging a face-up card carries the cards above it to another column in one move', async () => {
    const stackLevel = createStackLevel();
    const Wrapper = makeWrapper(makeServices([stackLevel]));
    await render(
      <TestSafeArea>
        <Wrapper>
          <GameScreen levelId={stackLevel.id} dragMeasure={dragMeasure} />
        </Wrapper>
      </TestSafeArea>,
    );
    await screen.findByText(stackLevel.name);

    // Source centre is (25, 335); +100 x, +65 y lands in column 1 (x 100-190, y 300-500).
    await act(async () => {
      fireGestureHandler(getByGestureTestId(`drag-card-${TEST_CARD_IDS.categoryFlowers}`), [
        { oldState: 0, state: 2 },
        { oldState: 2, state: 4 },
        { oldState: 4, state: 4, translationX: 100, translationY: 65 },
        { oldState: 4, state: 5, translationX: 100, translationY: 65 },
      ]);
    });

    await waitFor(() =>
      expect(screen.getByLabelText(strings.game.movesRemaining(stackLevel.moves - 1))).toBeTruthy(),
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
});
