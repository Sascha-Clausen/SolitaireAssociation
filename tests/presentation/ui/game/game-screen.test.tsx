import { render, screen, userEvent, within } from '@testing-library/react-native';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider } from '@/infrastructure/services/services-provider';
import { GameScreen } from '@/presentation/screens/game-screen';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.setTimeout(20000);

function renderGame(levelId: string, onExit?: () => void) {
  const services = createAppServices({ storage: new MemoryStorage() });

  return render(
    <TestSafeArea>
      <ServicesProvider services={services}>
        <GameScreen levelId={levelId} onExit={onExit} />
      </ServicesProvider>
    </TestSafeArea>,
  );
}

describe('GameScreen', () => {
  it('loads a shipped level and renders its board', async () => {
    await renderGame('level-001');

    expect(await screen.findByText('First Bloom')).toBeTruthy();
    expect(screen.getByText('0 / 3 categories')).toBeTruthy();
    expect(screen.getByText('Moves left')).toBeTruthy();
    expect(screen.getByTestId('draw-pile')).toBeTruthy();
    expect(screen.getByTestId('waste-pile')).toBeTruthy();
    expect(screen.getAllByTestId(/^tableau-column-/)).toHaveLength(5);
  });

  it('shows no area headings or empty-state labels on a fresh board', async () => {
    await renderGame('level-001');
    await screen.findByText('First Bloom');

    const goneLabels = ['Draw pile', 'Waste pile', 'Tableau', 'Foundation', 'Waste empty', 'Empty'];
    expect(goneLabels.filter((text) => screen.queryAllByText(text).length > 0)).toEqual([]);
    expect(within(screen.getByTestId('foundation-scroll')).getAllByText('+')).toHaveLength(3);
  });

  it('opens the menu and the rules reference', async () => {
    const user = userEvent.setup();
    await renderGame('level-001');
    await screen.findByText('First Bloom');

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
    await renderGame('level-001');
    await screen.findByText('First Bloom');

    await user.press(screen.getByTestId('game-menu-button'));
    await user.press(screen.getByText('Resume'));

    expect(screen.queryByTestId('menu-modal')).toBeNull();
  });

  it('restarts the level from the menu', async () => {
    const user = userEvent.setup();
    await renderGame('level-001');
    await screen.findByText('First Bloom');

    await user.press(screen.getByTestId('game-menu-button'));
    await user.press(screen.getByTestId('menu-restart-button'));
    expect(screen.queryByTestId('menu-modal')).toBeNull();
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    expect(screen.queryByTestId('restart-confirm-modal')).toBeNull();
    expect(await screen.findByText('First Bloom')).toBeTruthy();
  });

  it('forwards the back action to the caller', async () => {
    const user = userEvent.setup();
    const onExit = jest.fn();
    await renderGame('level-001', onExit);
    await screen.findByText('First Bloom');

    await user.press(screen.getByTestId('game-back-button'));

    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('shows an error state for an unknown level', async () => {
    await renderGame('level-missing');

    expect(await screen.findByText('The game could not be loaded')).toBeTruthy();
    expect(screen.getByText(/level-missing/)).toBeTruthy();
    expect(screen.getByTestId('game-retry')).toBeTruthy();
  });
});
