import { render, screen, userEvent } from '@testing-library/react-native';
import type { GameState } from '@/domain/models/game-state';
import { initializeGameState } from '@/domain/services/game-initializer';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { GameOverlays } from '@/presentation/components/game-overlays';
import { createBloomFixture } from '@tests/support/fixtures/engine';
import { selectGameViewModel } from '@/presentation/selectors/game-view-model';

async function viewModelOf(patch: Partial<GameState> = {}) {
  const { level } = createBloomFixture();
  return selectGameViewModel({ ...initializeGameState(level), ...patch }, level);
}

describe('GameOverlays', () => {
  it('shows nothing while the game is being played', async () => {
    await render(<GameOverlays viewModel={await viewModelOf()} />);

    expect(screen.queryByTestId('menu-modal')).toBeNull();
    expect(screen.queryByTestId('rules-modal')).toBeNull();
    expect(screen.queryByTestId('level-completed-overlay')).toBeNull();
    expect(screen.queryByTestId('out-of-moves-overlay')).toBeNull();
  });

  it('shows the completion overlay with New level and Home, and no Next level', async () => {
    const user = userEvent.setup();
    const onNewLevel = jest.fn();
    const onHome = jest.fn();
    const viewModel = await viewModelOf({ status: GAME_STATUS.LEVEL_COMPLETED });

    await render(<GameOverlays viewModel={viewModel} onNewLevel={onNewLevel} onHome={onHome} />);

    expect(screen.getByTestId('level-completed-overlay')).toBeTruthy();
    expect(screen.queryByText('Next level')).toBeNull();
    await user.press(screen.getByTestId('completion-new-level-button'));
    expect(onNewLevel).toHaveBeenCalledTimes(1);
    await user.press(screen.getByTestId('completion-levels-button'));
    expect(onHome).toHaveBeenCalledTimes(1);
  });

  it('shows the out-of-moves overlay and forwards the grant action', async () => {
    const user = userEvent.setup();
    const onGrantMoves = jest.fn();
    const viewModel = await viewModelOf({ status: GAME_STATUS.OUT_OF_MOVES, movesRemaining: 0 });

    await render(<GameOverlays viewModel={viewModel} onGrantMoves={onGrantMoves} />);

    expect(screen.getByTestId('out-of-moves-overlay')).toBeTruthy();
    await user.press(screen.getByTestId('grant-moves-button'));
    expect(onGrantMoves).toHaveBeenCalledTimes(1);
  });

  it('opens the menu and the rules reference', async () => {
    const viewModel = await viewModelOf();
    const { rerender } = await render(<GameOverlays viewModel={viewModel} menuVisible />);

    expect(screen.getByTestId('menu-modal')).toBeTruthy();

    await rerender(<GameOverlays viewModel={viewModel} rulesVisible />);

    expect(screen.getByTestId('rules-modal')).toBeTruthy();
    expect(screen.getByText('How to play')).toBeTruthy();
    expect(screen.getByText('The goal')).toBeTruthy();
  });
});
