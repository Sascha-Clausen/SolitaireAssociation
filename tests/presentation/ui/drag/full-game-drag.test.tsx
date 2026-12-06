import { act, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { initializeGameState } from '@/domain/services/game-initializer';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { JsonLevelRepository } from '@/infrastructure/repositories/json-level-repository';
import type { ViewRef } from '@/presentation/drag/drag-context';
import type { Rect } from '@/presentation/drag/drop-zones';
import { GameScreen } from '@/presentation/screens/game-screen';
import { buildShippedLevelSolution } from '@tests/support/fixtures/shipped-level-solutions';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.setTimeout(30000);

// Fixed layout shared with game-screen-drag.test.tsx: the dragged card always starts at
// SOURCE_RECT, slots sit in a row on top and columns in a row below, 100px apart.
const SOURCE_RECT: Rect = { x: 0, y: 300, width: 50, height: 70 };
const SOURCE_CENTRE = { x: 25, y: 335 };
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

/** The point inside a zone that the finger is released on. */
const zoneCentre = (rect: Rect) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });

async function dragTo(cardId: string, zone: Rect): Promise<void> {
  const target = zoneCentre(zone);
  const translationX = target.x - SOURCE_CENTRE.x;
  const translationY = target.y - SOURCE_CENTRE.y;
  await act(async () => {
    fireGestureHandler(getByGestureTestId(`drag-card-${cardId}`), [
      { oldState: 0, state: 2 },
      { oldState: 2, state: 4 },
      { oldState: 4, state: 4, translationX, translationY },
      { oldState: 4, state: 5, translationX, translationY },
    ]);
  });
}

const slotRect = (index: number): Rect => rectFor(`foundation-slot-${index}`) as Rect;
const columnRect = (index: number): Rect => rectFor(`tableau-column-${index}`) as Rect;

function applyExpected(state: GameState, action: GameAction): GameState {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    throw new Error(`Scripted ${action.type} was rejected: ${validation.rejection.code}`);
  }
  return gameReducer(state, validation.action).state;
}

/** Replays one domain action the way a player would: drags for card moves, taps for the piles. */
async function replayAction(action: GameAction): Promise<void> {
  switch (action.type) {
    case 'DRAW_CARD':
      await userEvent.setup().press(screen.getByTestId('draw-pile-button'));
      return;
    case 'RECYCLE_WASTE':
      await userEvent.setup().press(screen.getByTestId('draw-pile-button'));
      return;
    case 'ACTIVATE_CATEGORY':
    case 'ASSIGN_WORD':
      await dragTo(action.cardId, slotRect(action.slotIndex));
      return;
    case 'MOVE_TABLEAU_STACK':
      await dragTo(action.cardId, columnRect(action.toColumnIndex));
      return;
    case 'MOVE_WASTE_TO_TABLEAU': {
      throw new Error('The shipped solution does not move waste cards to the tableau.');
    }
  }
}

async function loadShippedLevel(levelId: string): Promise<LevelDefinition> {
  const level = await new JsonLevelRepository().load(levelId);
  if (level === null) {
    throw new Error(`Shipped level "${levelId}" is missing.`);
  }
  return level;
}

describe('full game through drags', () => {
  it('level 1 completes using drags for every card move', async () => {
    const level = await loadShippedLevel('level-001');
    const Wrapper = makeWrapper(makeServices([level]));
    await render(
      <TestSafeArea>
        <Wrapper>
          <GameScreen levelId={level.id} dragMeasure={dragMeasure} />
        </Wrapper>
      </TestSafeArea>,
    );
    await waitFor(() => expect(screen.getByTestId('draw-pile-button')).toBeOnTheScreen());

    const { actions } = buildShippedLevelSolution(level);
    let state = initializeGameState(level);
    for (const action of actions) {
      await replayAction(action);
      state = applyExpected(state, action);
      const expectedMoves = state.movesRemaining;
      await waitFor(() =>
        expect(screen.getAllByText(new RegExp(`\\b${expectedMoves}\\b`)).length).toBeGreaterThan(0),
      );
    }

    expect(state.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
    await waitFor(() => expect(screen.getByTestId('level-completed-overlay')).toBeVisible());

    // Nothing can be dragged once the level is completed.
    for (const id of Object.keys(state.cards)) {
      expect(() => getByGestureTestId(`drag-card-${id}`)).toThrow();
    }
  });
});
