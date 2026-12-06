import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { JsonLevelRepository } from '@/infrastructure/repositories/json-level-repository';
import { GameScreen } from '@/presentation/screens/game-screen';
import { buildShippedLevelSolution } from '@tests/support/fixtures/shipped-level-solutions';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import {
  categoryCardId,
  createLevelFromSpec,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

const FLOWERS = categoryCardId('flowers');
const TULIP = wordCardId('flowers', 'Tulip');
const ROSE = wordCardId('flowers', 'Rose');
const DOG = wordCardId('pets', 'Dog');
const CAT = wordCardId('pets', 'Cat');
const PETS = categoryCardId('pets');

function specWithMoves(moves: number): LevelSpec {
  return {
    id: `level-restart-${moves}`,
    name: 'Restart Level',
    moves,
    foundationSlots: 2,
    categories: [
      { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
      { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
    ],
    tableau: [[TULIP, FLOWERS], [DOG]],
    drawPile: [PETS, CAT, ROSE],
  };
}

async function renderGame(level: LevelDefinition, saved: GameSaveV2 | null = null) {
  const user = userEvent.setup();
  const Wrapper = makeWrapper(makeServices([level], saved));
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={level.id} />
      </Wrapper>
    </TestSafeArea>,
  );
  return user;
}

async function renderNormalGame() {
  const user = await renderGame(createLevelFromSpec(specWithMoves(10)));
  await screen.findByText('Restart Level');
  return user;
}

async function drawOnce(user: ReturnType<typeof userEvent.setup>) {
  await user.press(screen.getByTestId('draw-pile-button'));
  expect(await screen.findByTestId(`waste-card-${ROSE}`)).toBeTruthy();
}

async function openMenuRestart(user: ReturnType<typeof userEvent.setup>) {
  await user.press(screen.getByTestId('game-menu-button'));
  await user.press(screen.getByTestId('menu-restart-button'));
}

describe('GameScreen restart confirmation', () => {
  it('menu restart opens confirmation', async () => {
    const user = await renderNormalGame();
    await drawOnce(user);

    await openMenuRestart(user);

    expect(screen.getByTestId('restart-confirm-modal')).toBeVisible();
    expect(screen.queryByTestId('menu-modal')).toBeNull();
    expect(screen.getByText('9')).toBeTruthy();
    expect(screen.getByTestId(`waste-card-${ROSE}`)).toBeTruthy();
  });

  it('cancel preserves state', async () => {
    const user = await renderNormalGame();
    await drawOnce(user);
    await openMenuRestart(user);

    await user.press(screen.getByTestId('confirm-modal-cancel'));

    expect(screen.queryByTestId('restart-confirm-modal')).toBeNull();
    expect(screen.getByText('9')).toBeTruthy();
    expect(screen.getByTestId(`waste-card-${ROSE}`)).toBeTruthy();
  });

  it('confirm resets the level', async () => {
    const user = await renderNormalGame();
    await drawOnce(user);
    await openMenuRestart(user);

    await user.press(screen.getByTestId('confirm-modal-confirm'));

    expect(screen.queryByTestId('restart-confirm-modal')).toBeNull();
    await waitFor(() => expect(screen.getByText('10')).toBeTruthy());
    expect(screen.queryByTestId(`waste-card-${ROSE}`)).toBeNull();
    expect(screen.getByTestId(`tableau-card-${FLOWERS}`)).toBeTruthy();
  });

  it('out-of-moves restart also confirms', async () => {
    const user = await renderGame(createLevelFromSpec(specWithMoves(1)));
    await screen.findByText('Restart Level');
    await user.press(screen.getByTestId('draw-pile-button'));
    await waitFor(() => expect(screen.getByTestId('out-of-moves-overlay')).toBeVisible());

    await user.press(screen.getByTestId('out-of-moves-restart-button'));

    expect(screen.getByTestId('restart-confirm-modal')).toBeVisible();
    expect(screen.getByText('0')).toBeTruthy();

    await user.press(screen.getByTestId('confirm-modal-confirm'));

    await waitFor(() => expect(screen.queryByTestId('out-of-moves-overlay')).toBeNull());
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.queryByTestId(`waste-card-${ROSE}`)).toBeNull();
  });

  it('replay is immediate', async () => {
    const level = await new JsonLevelRepository().load('level-001');
    if (level === null) {
      throw new Error('Shipped level "level-001" is missing.');
    }
    const completed = buildShippedLevelSolution(level).finalState;
    expect(completed.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
    const user = await renderGame(level, { level, generation: null, state: completed });
    await waitFor(() => expect(screen.getByTestId('level-completed-overlay')).toBeVisible());

    await user.press(screen.getByTestId('completion-replay-button'));

    expect(screen.queryByTestId('restart-confirm-modal')).toBeNull();
    await waitFor(() => expect(screen.queryByTestId('level-completed-overlay')).toBeNull());
    expect(screen.getByText('0 / 3 categories')).toBeTruthy();
    expect(screen.getByText(String(level.moves))).toBeTruthy();
  });
});
