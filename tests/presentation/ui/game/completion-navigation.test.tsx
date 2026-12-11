import { render, renderHook, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { JsonLevelRepository } from '@/infrastructure/repositories/json-level-repository';
import { useGame } from '@/presentation/hooks/use-game';
import { GameScreen } from '@/presentation/screens/game-screen';
import { buildShippedLevelSolution } from '@tests/support/fixtures/shipped-level-solutions';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import { freshSave } from '@tests/support/fixtures/generation';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

async function loadShippedLevel(levelId: string): Promise<LevelDefinition> {
  const level = await new JsonLevelRepository().load(levelId);
  if (level === null) {
    throw new Error(`Shipped level "${levelId}" is missing.`);
  }
  return level;
}

async function renderCompletedGame(
  levels: readonly LevelDefinition[],
  level: LevelDefinition,
  props: { onNextLevel?: (nextLevelId: string) => void; onExit?: () => void } = {},
) {
  const user = userEvent.setup();
  const completed = buildShippedLevelSolution(level).finalState;
  expect(completed.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
  const Wrapper = makeWrapper(makeServices(levels, { level, generation: null, state: completed }));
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

describe('useGame next level', () => {
  it('next level ID is computed', async () => {
    const level1 = await loadShippedLevel('level-001');
    const level2 = await loadShippedLevel('level-002');
    const { result } = await renderHook(() => useGame('level-001'), {
      wrapper: makeWrapper(makeServices([level1, level2])),
    });

    await waitFor(() => expect(result.current.phase).toBe('ready'));
    await waitFor(() => expect(result.current.nextLevelId).toBe('level-002'));
  });

  it('last level has no next', async () => {
    const level1 = await loadShippedLevel('level-001');
    const { result } = await renderHook(() => useGame('level-001'), {
      wrapper: makeWrapper(makeServices([level1])),
    });

    await waitFor(() => expect(result.current.phase).toBe('ready'));
    expect(result.current.nextLevelId).toBeNull();
  });

  it('a generated game never reads the shipped level index', async () => {
    const save = freshSave(1, 'easy');
    const services = makeServices([], save);
    const list = jest.spyOn(services.levels, 'list');

    const { result } = await renderHook(() => useGame(save.level.id), {
      wrapper: makeWrapper(services),
    });

    await waitFor(() => expect(result.current.phase).toBe('ready'));
    expect(list).not.toHaveBeenCalled();
    expect(result.current.nextLevelId).toBeNull();
  });

  it('level listing failure does not fail the game', async () => {
    const level1 = await loadShippedLevel('level-001');
    const level2 = await loadShippedLevel('level-002');
    const services = makeServices([level1, level2]);
    jest.spyOn(services.levels, 'list').mockRejectedValue(new Error('index unavailable'));

    const { result } = await renderHook(() => useGame('level-001'), {
      wrapper: makeWrapper(services),
    });

    await waitFor(() => expect(result.current.phase).toBe('ready'));
    await waitFor(() => expect(services.levels.list).toHaveBeenCalled());
    expect(result.current.phase).toBe('ready');
    expect(result.current.error).toBeNull();
    expect(result.current.nextLevelId).toBeNull();
  });
});

describe('GameScreen completion', () => {
  it('completion overlay offers next level', async () => {
    const level1 = await loadShippedLevel('level-001');
    const level2 = await loadShippedLevel('level-002');
    const onNextLevel = jest.fn();
    const user = await renderCompletedGame([level1, level2], level1, { onNextLevel });

    await user.press(await screen.findByTestId('completion-next-button'));

    expect(onNextLevel).toHaveBeenCalledTimes(1);
    expect(onNextLevel).toHaveBeenCalledWith('level-002');
  });

  it('no next button on the last level', async () => {
    const level1 = await loadShippedLevel('level-001');
    const level3 = await loadShippedLevel('level-003');
    const onNextLevel = jest.fn();
    await renderCompletedGame([level1, level3], level3, { onNextLevel });

    expect(screen.getByTestId('completion-replay-button')).toBeTruthy();
    expect(screen.queryByTestId('completion-next-button')).toBeNull();
  });

  it('replay and level select callbacks', async () => {
    const level1 = await loadShippedLevel('level-001');
    const level2 = await loadShippedLevel('level-002');
    const onExit = jest.fn();
    const user = await renderCompletedGame([level1, level2], level1, { onExit });

    await user.press(screen.getByTestId('completion-replay-button'));
    await waitFor(() => expect(screen.queryByTestId('level-completed-overlay')).toBeNull());
    expect(screen.getByText(String(level1.moves))).toBeTruthy();
    expect(onExit).not.toHaveBeenCalled();
  });

  it('level select button calls onExit', async () => {
    const level1 = await loadShippedLevel('level-001');
    const level2 = await loadShippedLevel('level-002');
    const onExit = jest.fn();
    const user = await renderCompletedGame([level1, level2], level1, { onExit });

    await user.press(screen.getByTestId('completion-levels-button'));

    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
