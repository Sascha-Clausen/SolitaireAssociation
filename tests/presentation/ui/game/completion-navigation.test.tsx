import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { GameScreen } from '@/presentation/screens/game-screen';
import { createBloomFixture } from '@tests/support/fixtures/engine';
import { savedGame, solveFixtureLevel } from '@tests/support/fixtures/generation';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import { skipDeal } from '@tests/support/ui/skip-deal';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

async function renderCompletedGame(level: LevelDefinition, props: { onExit?: () => void } = {}) {
  const user = userEvent.setup();
  const completed = solveFixtureLevel(level).finalState;
  expect(completed.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
  const Wrapper = makeWrapper(makeServices([level], savedGame(level, completed)));
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={level.id} {...props} />
      </Wrapper>
    </TestSafeArea>,
  );
  await waitFor(() => expect(screen.getByTestId('level-completed-overlay')).toBeVisible());
  return user;
}

describe('GameScreen completion', () => {
  it('offers Play again and Home, and no Next level', async () => {
    await renderCompletedGame(createBloomFixture().level);

    expect(screen.getByTestId('completion-replay-button')).toBeTruthy();
    expect(screen.getByTestId('completion-levels-button')).toBeTruthy();
    expect(screen.queryByTestId('completion-next-button')).toBeNull();
    expect(screen.queryByText('Next level')).toBeNull();
  });

  it('replay restarts the level without leaving the screen', async () => {
    const { level } = createBloomFixture();
    const onExit = jest.fn();
    const user = await renderCompletedGame(level, { onExit });

    await user.press(screen.getByTestId('completion-replay-button'));
    await skipDeal(user);
    await waitFor(() => expect(screen.queryByTestId('level-completed-overlay')).toBeNull());
    expect(screen.getByText(String(level.moves))).toBeTruthy();
    expect(onExit).not.toHaveBeenCalled();
  });

  it('Home calls onExit', async () => {
    const onExit = jest.fn();
    const user = await renderCompletedGame(createBloomFixture().level, { onExit });

    await user.press(screen.getByTestId('completion-levels-button'));

    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
