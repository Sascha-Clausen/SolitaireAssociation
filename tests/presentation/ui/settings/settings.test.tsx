import { render, screen, userEvent, within } from '@testing-library/react-native';
import SettingsRoute from '@/app/settings';
import type { AppServices } from '@/application/app-services';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.setTimeout(20000);

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => true);

jest.mock('expo-router', () => ({
  router: {
    replace: (href: unknown) => mockReplace(href),
    back: () => mockBack(),
    canGoBack: () => mockCanGoBack(),
  },
}));

beforeEach(() => {
  mockReplace.mockClear();
  mockBack.mockClear();
  mockCanGoBack.mockReturnValue(true);
});

async function renderSettings(services: AppServices = makeServices([])) {
  const user = userEvent.setup();
  const Wrapper = makeWrapper(services);
  const view = await render(
    <TestSafeArea>
      <Wrapper>
        <SettingsRoute />
      </Wrapper>
    </TestSafeArea>,
  );
  return { user, services, view };
}

describe('Settings screen', () => {
  it('shows the title and holds Sound, Drag help, Board, Word bank and Theme', async () => {
    await renderSettings();

    expect(screen.getByText('Settings')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-sound-switch')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-drag-help-switch')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-board')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-word-bank')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-theme-classic-felt')).toBeOnTheScreen();
  });

  it('is a screen, not a dialog, and has no Done button', async () => {
    await renderSettings();

    expect(screen.queryByTestId('settings-modal')).toBeNull();
    expect(screen.queryByTestId('settings-close-button')).toBeNull();
    expect(screen.queryByText('Done')).toBeNull();
  });

  it('goes back, or to the start screen without history', async () => {
    const { user } = await renderSettings();

    await user.press(screen.getByTestId('settings-back'));
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();

    mockCanGoBack.mockReturnValue(false);
    await user.press(screen.getByTestId('settings-back'));
    expect(mockReplace).toHaveBeenCalledWith('/');
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('lists every theme with the one in use selected', async () => {
    await renderSettings();

    const meadow = screen.getByTestId('settings-theme-sunny-meadow');
    const felt = screen.getByTestId('settings-theme-classic-felt');
    expect(within(meadow).getByText('✓ Sunny Meadow')).toBeOnTheScreen();
    expect(within(felt).getByText('Classic Felt')).toBeOnTheScreen();
  });

  it('switches the theme at once and saves it', async () => {
    const { user, services } = await renderSettings();
    await user.press(screen.getByTestId('settings-theme-classic-felt'));

    expect(services.playerSettings.get().themeId).toBe('classic-felt');
    expect(
      within(screen.getByTestId('settings-theme-classic-felt')).getByText('✓ Classic Felt'),
    ).toBeOnTheScreen();
  });

  it('turns Sound off and on', async () => {
    const { user, services } = await renderSettings();

    expect(within(screen.getByTestId('settings-sound-switch')).getByText('On')).toBeOnTheScreen();
    await user.press(screen.getByTestId('settings-sound-switch'));
    expect(services.playerSettings.get().soundEnabled).toBe(false);
    expect(within(screen.getByTestId('settings-sound-switch')).getByText('Off')).toBeOnTheScreen();

    await user.press(screen.getByTestId('settings-sound-switch'));
    expect(services.playerSettings.get().soundEnabled).toBe(true);
  });

  it('turns Drag help off', async () => {
    const { user, services } = await renderSettings();
    await user.press(screen.getByTestId('settings-drag-help-switch'));

    expect(services.playerSettings.get().dragHelpEnabled).toBe(false);
  });

  it('steps the Board style', async () => {
    const { user, services } = await renderSettings();
    await user.press(screen.getByTestId('settings-board-decrement'));

    expect(services.playerSettings.get().boardStyle).toBe('3d');
  });

  it('changes the Word bank, shows the notice and leaves the saved game alone', async () => {
    const { user, services } = await renderSettings();
    const cancelGame = jest.spyOn(services, 'cancelGame');
    expect(screen.queryByTestId('settings-word-bank-notice')).toBeNull();

    await user.press(screen.getByTestId('settings-word-bank-increment'));

    expect(services.playerSettings.get().wordBank).toBe('german');
    expect(screen.getByTestId('settings-word-bank-notice')).toBeOnTheScreen();
    expect(screen.getByText('Changes will be applied on next new game.')).toBeVisible();
    expect(cancelGame).not.toHaveBeenCalled();
  });

  it('forgets the Word bank notice when the screen is left', async () => {
    const { user, services, view } = await renderSettings();
    await user.press(screen.getByTestId('settings-word-bank-increment'));
    expect(screen.getByTestId('settings-word-bank-notice')).toBeOnTheScreen();

    await view.unmount();
    await renderSettings(services);

    expect(screen.queryByTestId('settings-word-bank-notice')).toBeNull();
  });
});
