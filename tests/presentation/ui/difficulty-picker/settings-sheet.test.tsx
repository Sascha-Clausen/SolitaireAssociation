import { render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import HomeRoute from '@/app/index';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider } from '@/presentation/services-context';
import { AppThemeProvider } from '@/presentation/themes';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
import { seedBloomGame } from '@tests/support/fixtures/seed-game';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.setTimeout(20000);

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn() },
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react');
    useEffect(effect, [effect]);
  },
}));

/** Opens the Settings sheet from the start screen, with a game in progress saved. */
async function openSheet() {
  const user = userEvent.setup();
  const storage = new MemoryStorage();
  await seedBloomGame(storage);
  const services = createAppServices({ storage });
  await render(
    <TestSafeArea>
      <ServicesProvider services={services}>
        <AppThemeProvider>
          <HomeRoute />
        </AppThemeProvider>
      </ServicesProvider>
    </TestSafeArea>,
  );
  await waitFor(() => expect(screen.getByTestId('difficulty-easy')).toBeEnabled());
  await user.press(screen.getByTestId('picker-settings-button'));
  return { user, services };
}

describe('Settings sheet', () => {
  it('opens from the Settings row on the start screen and closes with Done', async () => {
    const { user } = await openSheet();
    expect(screen.getByTestId('settings-modal')).toBeTruthy();

    await user.press(screen.getByTestId('settings-close-button'));
    expect(screen.queryByTestId('settings-modal')).toBeNull();
  });

  it('holds Sound, Drag help, Board, Word bank and Theme', async () => {
    await openSheet();

    expect(screen.getByTestId('settings-sound-switch')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-drag-help-switch')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-board')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-word-bank')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-theme-classic-felt')).toBeOnTheScreen();
  });

  it('lists every theme with the one in use selected', async () => {
    await openSheet();

    const meadow = screen.getByTestId('settings-theme-sunny-meadow');
    const felt = screen.getByTestId('settings-theme-classic-felt');
    expect(within(meadow).getByText('✓ Sunny Meadow')).toBeOnTheScreen();
    expect(within(felt).getByText('Classic Felt')).toBeOnTheScreen();
  });

  it('switches the theme at once and saves it', async () => {
    const { user, services } = await openSheet();
    await user.press(screen.getByTestId('settings-theme-classic-felt'));

    expect(services.playerSettings.get().themeId).toBe('classic-felt');
    expect(
      within(screen.getByTestId('settings-theme-classic-felt')).getByText('✓ Classic Felt'),
    ).toBeOnTheScreen();
  });

  it('turns Sound off and on', async () => {
    const { user, services } = await openSheet();

    const soundSwitch = screen.getByTestId('settings-sound-switch');
    expect(within(soundSwitch).getByText('On')).toBeOnTheScreen();
    await user.press(soundSwitch);
    expect(services.playerSettings.get().soundEnabled).toBe(false);
    expect(within(screen.getByTestId('settings-sound-switch')).getByText('Off')).toBeOnTheScreen();

    await user.press(screen.getByTestId('settings-sound-switch'));
    expect(services.playerSettings.get().soundEnabled).toBe(true);
  });

  it('changes the Word bank and leaves the saved game alone', async () => {
    const { user, services } = await openSheet();
    const cancelGame = jest.spyOn(services, 'cancelGame');

    await user.press(screen.getByTestId('settings-word-bank-increment'));

    expect(services.playerSettings.get().wordBank).toBe('german');
    expect(screen.getByTestId('settings-word-bank-notice')).toBeOnTheScreen();
    expect(screen.getByText('Changes will be applied on next new game.')).toBeVisible();
    expect(cancelGame).not.toHaveBeenCalled();
  });
});
