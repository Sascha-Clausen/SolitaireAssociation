import { render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { GameScreen } from '@/presentation/screens/game-screen';
import { savedGame, solveFixtureLevel } from '@tests/support/fixtures/generation';
import { skipDeal } from '@tests/support/ui/skip-deal';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import {
  categoryCardId,
  createBloomFixture,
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
    await skipDeal(user);

    expect(screen.queryByTestId('restart-confirm-modal')).toBeNull();
    await waitFor(() => expect(screen.getByText('10')).toBeTruthy());
    expect(screen.queryByTestId(`waste-card-${ROSE}`)).toBeNull();
    expect(screen.getByTestId(`tableau-card-${FLOWERS}`)).toBeTruthy();
  });

  it('shows the words at rest as soon as the level is reset', async () => {
    const user = await renderGame(
      createLevelFromSpec({
        ...specWithMoves(10),
        tableau: [[TULIP], [ROSE]],
        drawPile: [FLOWERS, PETS, CAT, DOG],
      }),
    );
    await screen.findByText('Restart Level');
    await user.press(screen.getByTestId(`tableau-card-${ROSE}`));
    await user.press(screen.getByTestId(`tableau-card-${TULIP}`));
    const texts = () => within(screen.getByTestId(`tableau-card-${TULIP}`)).getAllByText('Tulip');
    await waitFor(() => {
      expect(screen.getByTestId(`tableau-card-${TULIP}-strip`)).toBeTruthy();
      expect(texts()).toHaveLength(1);
    });
    await openMenuRestart(user);

    await user.press(screen.getByTestId('confirm-modal-confirm'));
    await skipDeal(user);

    await waitFor(() => expect(screen.getByText('10')).toBeTruthy());
    expect(screen.queryByTestId(`tableau-card-${TULIP}-strip`)).toBeNull();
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
    await skipDeal(user);

    await waitFor(() => expect(screen.queryByTestId('out-of-moves-overlay')).toBeNull());
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.queryByTestId(`waste-card-${ROSE}`)).toBeNull();
  });

  it('replay is immediate', async () => {
    const { level } = createBloomFixture();
    const completed = solveFixtureLevel(level).finalState;
    expect(completed.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
    const user = await renderGame(level, savedGame(level, completed));
    await waitFor(() => expect(screen.getByTestId('level-completed-overlay')).toBeVisible());

    await user.press(screen.getByTestId('completion-replay-button'));

    expect(screen.queryByTestId('restart-confirm-modal')).toBeNull();
    await skipDeal(user);
    await waitFor(() => expect(screen.queryByTestId('level-completed-overlay')).toBeNull());
    expect(screen.getByText('0 / 3 categories')).toBeTruthy();
    expect(screen.getByText(String(level.moves))).toBeTruthy();
  });
});
