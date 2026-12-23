import { render, screen, userEvent } from '@testing-library/react-native';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider } from '@/presentation/services-context';
import { GameScreen } from '@/presentation/screens/game-screen';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
import { seedBloomGame } from '@tests/support/fixtures/seed-game';
import { withTestPlayerSettings } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.setTimeout(20000);

/** Renders the saved game, or the level `levelId` names instead of it. */
async function renderGame(onExit?: () => void, levelId?: string) {
  const storage = new MemoryStorage();
  const { id } = await seedBloomGame(storage);
  const services = withTestPlayerSettings(createAppServices({ storage }));

  return render(
    <TestSafeArea>
      <ServicesProvider services={services}>
        <GameScreen levelId={levelId ?? id} onExit={onExit} />
      </ServicesProvider>
    </TestSafeArea>,
  );
}

describe('GameScreen', () => {
  it('loads the saved game and renders its board', async () => {
    await renderGame();

    expect(await screen.findByText('Custom')).toBeTruthy();
    expect(screen.getByText('0 / 3 categories')).toBeTruthy();
    expect(screen.getByText('Moves left')).toBeTruthy();
    expect(screen.queryByText('Draw pile')).toBeNull();
    expect(screen.queryByText('Waste pile')).toBeNull();
    expect(screen.queryByText('Foundation')).toBeNull();
    expect(screen.queryByText('Tableau')).toBeNull();
    expect(screen.getByTestId('draw-pile')).toBeTruthy();
    expect(screen.getByTestId('waste-pile')).toBeTruthy();
    expect(screen.getAllByTestId(/^tableau-column-/)).toHaveLength(5);
  });

  it('has no Settings button (ADR-0029)', async () => {
    await renderGame();
    await screen.findByText('Custom');

    expect(screen.queryByTestId('game-settings-button')).toBeNull();
    expect(screen.queryByTestId('settings-modal')).toBeNull();
  });

  it('opens the menu and the rules reference', async () => {
    const user = userEvent.setup();
    await renderGame();
    await screen.findByText('Custom');

    await user.press(screen.getByTestId('game-menu-button'));
    expect(screen.getByTestId('menu-modal')).toBeTruthy();

    await user.press(screen.getByTestId('menu-rules-button'));
    expect(screen.getByTestId('rules-modal')).toBeTruthy();
    expect(screen.getByText('The goal')).toBeTruthy();

    await user.press(screen.getByText('Got it'));
    expect(screen.queryByTestId('rules-modal')).toBeNull();
  });

  it('closes the menu without restarting', async () => {
    const user = userEvent.setup();
    await renderGame();
    await screen.findByText('Custom');

    await user.press(screen.getByTestId('game-menu-button'));
    await user.press(screen.getByText('Resume'));

    expect(screen.queryByTestId('menu-modal')).toBeNull();
  });

  it('restarts the level from the menu', async () => {
    const user = userEvent.setup();
    await renderGame();
    await screen.findByText('Custom');

    await user.press(screen.getByTestId('game-menu-button'));
    await user.press(screen.getByTestId('menu-restart-button'));
    expect(screen.queryByTestId('menu-modal')).toBeNull();
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    expect(screen.queryByTestId('restart-confirm-modal')).toBeNull();
    expect(await screen.findByText('Custom')).toBeTruthy();
  });

  it('forwards the back action to the caller', async () => {
    const user = userEvent.setup();
    const onExit = jest.fn();
    await renderGame(onExit);
    await screen.findByText('Custom');

    await user.press(screen.getByTestId('game-back-button'));

    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('shows an error state for an unknown level', async () => {
    await renderGame(undefined, 'level-missing');

    expect(await screen.findByText('The game could not be loaded')).toBeTruthy();
    expect(screen.getByText('This level could not be found.')).toBeTruthy();
    expect(screen.getByTestId('game-retry')).toBeTruthy();
  });
});
