import { render, screen, waitFor } from '@testing-library/react-native';
import { DEFAULT_PLAYER_SETTINGS } from '@/application/player-settings/player-settings';
import type { BoardStyleSetting } from '@/application/player-settings/player-settings';
import { useReducedMotion } from '@/presentation/hooks/use-reduced-motion';
import { GameScreen } from '@/presentation/screens/game-screen';
import { createEngineFixture } from '@tests/support/fixtures/engine';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.mock('@/presentation/hooks/use-reduced-motion', () => {
  const useReducedMotion = jest.fn(() => false);
  return { useReducedMotion, useReducedMotionAnswer: useReducedMotion };
});

const reducedMotion = useReducedMotion as jest.Mock;

beforeEach(() => {
  reducedMotion.mockReturnValue(false);
});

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
  it('shows the 3D board for Auto when the phone asks for no calm', async () => {
    await renderGame('auto');
    await waitFor(() => expect(screen.getByTestId('board3d')).toBeTruthy());
    expect(screen.queryByTestId('board-scroll')).toBeNull();
  });

  it('shows the classic board for Auto under Reduce Motion', async () => {
    reducedMotion.mockReturnValue(true);
    await renderGame('auto');
    await waitFor(() => expect(screen.getByTestId('board-scroll')).toBeTruthy());
    expect(screen.queryByTestId('board3d')).toBeNull();
  });

  it('shows the 3D board for 3D even under Reduce Motion', async () => {
    reducedMotion.mockReturnValue(true);
    await renderGame('3d');
    await waitFor(() => expect(screen.getByTestId('board3d')).toBeTruthy());
  });

  it('shows the classic board for Classic', async () => {
    await renderGame('classic');
    await waitFor(() => expect(screen.getByTestId('board-scroll')).toBeTruthy());
  });
});
