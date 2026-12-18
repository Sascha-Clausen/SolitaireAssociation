import { render, screen, userEvent, within } from '@testing-library/react-native';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider } from '@/presentation/services-context';
import { GameScreen } from '@/presentation/screens/game-screen';
import { AppThemeProvider } from '@/presentation/themes';
import { classicFeltTheme } from '@/presentation/themes/classic-felt';
import { sunnyMeadowTheme } from '@/presentation/themes/sunny-meadow';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
import { withClassicBoard } from '@tests/support/ui/test-services';
import { seedBloomGame } from '@tests/support/fixtures/seed-game';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.setTimeout(20000);

async function renderGame() {
  const user = userEvent.setup();
  const storage = new MemoryStorage();
  const { id } = await seedBloomGame(storage);
  const services = withClassicBoard(createAppServices({ storage }));
  await render(
    <TestSafeArea>
      <ServicesProvider services={services}>
        <AppThemeProvider>
          <GameScreen levelId={id} />
        </AppThemeProvider>
      </ServicesProvider>
    </TestSafeArea>,
  );
  await screen.findByText('First Bloom');
  return { user, services };
}

describe('Settings sheet', () => {
  it('opens from the gear in the pile row and closes with Done', async () => {
    const { user } = await renderGame();

    const gear = within(screen.getByTestId('pile-row')).getByTestId('game-settings-button');
    expect(gear).toBeOnTheScreen();
    await user.press(gear);
    expect(screen.getByTestId('settings-modal')).toBeTruthy();

    await user.press(screen.getByTestId('settings-close-button'));
    expect(screen.queryByTestId('settings-modal')).toBeNull();
  });

  it('lists every theme with the one in use selected', async () => {
    const { user } = await renderGame();
    await user.press(screen.getByTestId('game-settings-button'));

    const meadow = screen.getByTestId('settings-theme-sunny-meadow');
    const felt = screen.getByTestId('settings-theme-classic-felt');
    expect(within(meadow).getByText('✓ Sunny Meadow')).toBeOnTheScreen();
    expect(within(felt).getByText('Classic Felt')).toBeOnTheScreen();
  });

  it('switches the theme at once, saves it, and leaves the game as it was', async () => {
    const { user, services } = await renderGame();
    const movesBefore = within(screen.getByTestId('moves-pill')).getByText(/^\d+$/).props.children;
    expect(screen.getByTestId('moves-pill')).toHaveStyle({
      backgroundColor: sunnyMeadowTheme.colors.movesBadge,
    });

    await user.press(screen.getByTestId('game-settings-button'));
    await user.press(screen.getByTestId('settings-theme-classic-felt'));

    expect(services.playerSettings.get().themeId).toBe('classic-felt');
    expect(
      within(screen.getByTestId('settings-theme-classic-felt')).getByText('✓ Classic Felt'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('moves-pill')).toHaveStyle({
      backgroundColor: classicFeltTheme.colors.movesBadge,
    });
    expect(
      within(screen.getByTestId('moves-pill')).getByText(String(movesBefore)),
    ).toBeOnTheScreen();
  });

  it('turns Sound off and on', async () => {
    const { user, services } = await renderGame();
    await user.press(screen.getByTestId('game-settings-button'));

    const soundSwitch = screen.getByTestId('settings-sound-switch');
    expect(within(soundSwitch).getByText('On')).toBeOnTheScreen();
    await user.press(soundSwitch);
    expect(services.playerSettings.get().soundEnabled).toBe(false);
    expect(within(screen.getByTestId('settings-sound-switch')).getByText('Off')).toBeOnTheScreen();

    await user.press(screen.getByTestId('settings-sound-switch'));
    expect(services.playerSettings.get().soundEnabled).toBe(true);
  });

  it('holds Sound, Drag help, Board, Word bank and Theme', async () => {
    const { user } = await renderGame();
    await user.press(screen.getByTestId('game-settings-button'));

    expect(screen.getByTestId('settings-sound-switch')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-drag-help-switch')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-board')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-word-bank')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-theme-classic-felt')).toBeOnTheScreen();
  });

  it('changes the Word bank mid-game and leaves the game in progress alone', async () => {
    const { user, services } = await renderGame();
    const cancelGame = jest.spyOn(services, 'cancelGame');
    await user.press(screen.getByTestId('game-settings-button'));

    await user.press(screen.getByTestId('settings-word-bank-increment'));

    expect(services.playerSettings.get().wordBank).toBe('german');
    expect(screen.getByTestId('settings-word-bank-notice')).toBeOnTheScreen();
    expect(screen.getByText('Changes will be applied on next new game.')).toBeVisible();
    expect(cancelGame).not.toHaveBeenCalled();
    expect(screen.getByText('First Bloom')).toBeOnTheScreen();
  });
});
