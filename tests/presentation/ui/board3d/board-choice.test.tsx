import { render, screen, waitFor } from '@testing-library/react-native';
import { DEFAULT_PLAYER_SETTINGS } from '@/application/player-settings/player-settings';
import type { BoardStyleSetting } from '@/application/player-settings/player-settings';
import { GameScreen } from '@/presentation/screens/game-screen';
import { createEngineFixture } from '@tests/support/fixtures/engine';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

async function renderGame(boardStyle: BoardStyleSetting) {
  const { level } = createEngineFixture();
  const services = makeServices([level]);
  await services.playerSettings.set({ ...DEFAULT_PLAYER_SETTINGS, boardStyle });
  const Wrapper = makeWrapper(services);
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={level.id} />
      </Wrapper>
    </TestSafeArea>,
  );
  await waitFor(() => expect(screen.queryByTestId('game-loading')).toBeNull());
}

describe('Game screen board choice', () => {
  it('shows the 3D board for Auto', async () => {
    await renderGame('auto');
    await waitFor(() => expect(screen.getByTestId('board3d')).toBeTruthy());
    expect(screen.queryByTestId('board-scroll')).toBeNull();
  });

  it('shows the classic board for Classic', async () => {
    await renderGame('classic');
    await waitFor(() => expect(screen.getByTestId('board-scroll')).toBeTruthy());
  });

  it.each<BoardStyleSetting>(['auto', 'classic'])(
    'has no Settings button on the %s board (ADR-0029)',
    async (boardStyle) => {
      await renderGame(boardStyle);
      await waitFor(() => expect(screen.getByTestId('game-menu-button')).toBeTruthy());

      expect(screen.queryByTestId('game-settings-button')).toBeNull();
      expect(screen.queryByTestId('settings-modal')).toBeNull();
    },
  );
});
