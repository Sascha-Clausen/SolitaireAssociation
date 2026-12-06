import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { loadLevelSelect } from '@/application/use-cases/load-level-select';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { initializeGameState } from '@/domain/services/game-initializer';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { JsonLevelRepository } from '@/infrastructure/repositories/json-level-repository';
import type { AppServices } from '@/infrastructure/services/composition-root';
import { GameScreen } from '@/presentation/screens/game-screen';
import { buildShippedLevelSolution } from '@tests/support/fixtures/shipped-level-solutions';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

jest.setTimeout(30000);

type User = ReturnType<typeof userEvent.setup>;

async function loadShippedLevel(levelId: string): Promise<LevelDefinition> {
  const level = await new JsonLevelRepository().load(levelId);
  if (level === null) {
    throw new Error(`Shipped level "${levelId}" is missing.`);
  }
  return level;
}

/** The card a source tap targets: the top waste card if it is there, otherwise its tableau card. */
function sourceCardTestId(state: GameState, cardId: string): string {
  const topWaste = state.wastePile[state.wastePile.length - 1];
  return topWaste === cardId ? `waste-card-${cardId}` : `tableau-card-${cardId}`;
}

/** A destination column tap: its top card, or the column itself when it is empty. */
function destinationColumnTestId(state: GameState, columnIndex: number): string {
  const column = state.tableau[columnIndex];
  const top = column[column.length - 1];
  return top === undefined ? `tableau-column-${columnIndex}` : `tableau-card-${top}`;
}

async function press(user: User, testId: string): Promise<void> {
  await user.press(screen.getByTestId(testId));
}

/** Replays one domain action as the taps a player would make. */
async function replayAction(user: User, state: GameState, action: GameAction): Promise<void> {
  switch (action.type) {
    case 'DRAW_CARD':
      await press(user, 'draw-pile-button');
      return;
    case 'RECYCLE_WASTE':
      await press(user, 'draw-pile-button');
      return;
    case 'ACTIVATE_CATEGORY':
    case 'ASSIGN_WORD':
      await press(user, sourceCardTestId(state, action.cardId));
      await press(user, `foundation-slot-${action.slotIndex}`);
      return;
    case 'MOVE_TABLEAU_STACK':
      await press(user, `tableau-card-${action.cardId}`);
      await press(user, destinationColumnTestId(state, action.toColumnIndex));
      return;
    case 'MOVE_WASTE_TO_TABLEAU': {
      const topWaste = state.wastePile[state.wastePile.length - 1];
      await press(user, `waste-card-${topWaste}`);
      await press(user, destinationColumnTestId(state, action.toColumnIndex));
      return;
    }
  }
}

function applyExpected(state: GameState, action: GameAction): GameState {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    throw new Error(`Scripted ${action.type} was rejected: ${validation.rejection.code}`);
  }
  return gameReducer(state, validation.action).state;
}

async function playLevelThroughTaps(level: LevelDefinition): Promise<AppServices> {
  const user = userEvent.setup();
  const services = makeServices([level]);
  const Wrapper = makeWrapper(services);
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={level.id} />
      </Wrapper>
    </TestSafeArea>,
  );
  await waitFor(() => expect(screen.getByTestId('draw-pile-button')).toBeOnTheScreen());

  const { actions } = buildShippedLevelSolution(level);
  let state = initializeGameState(level);
  for (const action of actions) {
    await replayAction(user, state, action);
    state = applyExpected(state, action);
    const expectedMoves = state.movesRemaining;
    await waitFor(() =>
      expect(screen.getAllByText(new RegExp(`\\b${expectedMoves}\\b`)).length).toBeGreaterThan(0),
    );
  }

  expect(state.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
  await waitFor(() => expect(screen.getByTestId('level-completed-overlay')).toBeVisible());
  return services;
}

describe('full game through the UI', () => {
  it('scripted level completes through taps', async () => {
    const level = await loadShippedLevel('level-001');
    await playLevelThroughTaps(level);
  });

  it('progress survives', async () => {
    const level = await loadShippedLevel('level-001');
    const services = await playLevelThroughTaps(level);

    await waitFor(async () => {
      const data = await loadLevelSelect(services);
      expect(data.completedLevelIds).toContain('level-001');
    });
  });
});
