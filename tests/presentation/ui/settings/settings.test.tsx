import { render, screen, userEvent, within } from '@testing-library/react-native';
import SettingsRoute from '@/app/settings';
import type { AppServices } from '@/application/app-services';
import { DEFAULT_PLAYER_SETTINGS } from '@/application/player-settings/player-settings';
import { DEFAULT_THEME } from '@/presentation/themes';
import { makeServices, makeWrapper, withUiLanguage } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.setTimeout(20000);

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockPush = jest.fn();
const mockCanGoBack = jest.fn(() => true);

jest.mock('expo-router', () => ({
  router: {
    push: (href: unknown) => mockPush(href),
    replace: (href: unknown) => mockReplace(href),
    back: () => mockBack(),
    canGoBack: () => mockCanGoBack(),
  },
}));

beforeEach(() => {
  mockReplace.mockClear();
  mockBack.mockClear();
  mockPush.mockClear();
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
  it('shows the title and holds Sound, Drag help, Word bank and Theme and no Board row', async () => {
    await renderSettings();

    expect(screen.getByText('Settings')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-sound-switch')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-drag-help-switch')).toBeOnTheScreen();
    expect(screen.queryByTestId('settings-board')).toBeNull();
    expect(screen.queryByText('Board')).toBeNull();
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

  it('has Advanced settings as its last row, below the themes, which opens /options', async () => {
    const { user } = await renderSettings();

    const ids = screen
      .getAllByTestId(/^(settings-theme-classic-felt|settings-advanced-button)$/)
      .map((row) => row.props.testID);
    expect(ids).toEqual(['settings-theme-classic-felt', 'settings-advanced-button']);
    const row = screen.getByTestId('settings-advanced-button');
    expect(within(row).getByText('Advanced settings')).toBeVisible();

    await user.press(row);

    expect(mockPush).toHaveBeenCalledWith('/options');
  });

  it('names the Advanced settings row in German', async () => {
    await renderSettings(await withUiLanguage(makeServices([]), 'de'));

    const row = screen.getByTestId('settings-advanced-button');
    expect(within(row).getByText('Erweiterte Einstellungen')).toBeVisible();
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

  it('shows the Language row above the Word bank row', async () => {
    await renderSettings();

    expect(screen.getByTestId('settings-language')).toBeOnTheScreen();
    expect(screen.getByText('Language')).toBeOnTheScreen();
    const labels = screen.getAllByText(/^(Language|Word bank)$/).map((node) => node.props.children);
    expect(labels).toEqual(['Language', 'Word bank']);
  });

  it('lists only the banks of the language, so the Word bank steppers stay disabled', async () => {
    const { user, services } = await renderSettings();
    expect(within(screen.getByTestId('settings-word-bank')).getByText('English')).toBeOnTheScreen();

    await user.press(screen.getByTestId('settings-word-bank-increment'));
    await user.press(screen.getByTestId('settings-word-bank-decrement'));

    expect(services.playerSettings.get().wordBank).toBe('english');
    expect(screen.queryByTestId('settings-word-bank-notice')).toBeNull();
  });

  it('switches the whole screen to German at once, without a remount', async () => {
    const { user, services } = await renderSettings();
    expect(screen.getByText('Settings')).toBeOnTheScreen();

    await user.press(screen.getByTestId('settings-language-decrement'));

    expect(services.playerSettings.get().language).toBe('de');
    expect(screen.getByText('Einstellungen')).toBeOnTheScreen();
    expect(screen.queryByText('Settings')).toBeNull();
    expect(screen.getByText('Sprache')).toBeOnTheScreen();
    expect(screen.getByText('Wortbank')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('settings-theme-classic-felt')).getByText('Klassischer Filz'),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('settings-theme-sunny-meadow')).getByText('✓ Sonnige Wiese'),
    ).toBeOnTheScreen();
  });

  it('switches the word bank with the language, shows the notice and leaves the saved game alone', async () => {
    const { user, services } = await renderSettings();
    const cancelGame = jest.spyOn(services, 'cancelGame');
    expect(screen.queryByTestId('settings-word-bank-notice')).toBeNull();

    await user.press(screen.getByTestId('settings-language-decrement'));

    expect(services.playerSettings.get()).toMatchObject({ language: 'de', wordBank: 'german' });
    expect(within(screen.getByTestId('settings-word-bank')).getByText('Deutsch')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-word-bank-notice')).toBeOnTheScreen();
    expect(screen.getByText('Änderungen gelten ab dem nächsten neuen Spiel.')).toBeVisible();
    expect(cancelGame).not.toHaveBeenCalled();

    await user.press(screen.getByTestId('settings-language-increment'));

    expect(services.playerSettings.get()).toMatchObject({ language: 'en', wordBank: 'english' });
    expect(screen.getByText('Changes will be applied on next new game.')).toBeVisible();
  });

  it('fills the theme buttons and the notice like outlined buttons on the background', async () => {
    const { user } = await renderSettings();

    await user.press(screen.getByTestId('settings-language-decrement'));

    for (const testID of [
      'settings-theme-sunny-meadow',
      'settings-theme-classic-felt',
      'settings-word-bank-notice',
    ]) {
      expect(screen.getByTestId(testID)).toHaveStyle({
        backgroundColor: DEFAULT_THEME.colors.backgroundButton,
      });
    }
  });

  it('shows the language in its own language, in both languages', async () => {
    const { user } = await renderSettings();
    expect(within(screen.getByTestId('settings-language')).getByText('English')).toBeOnTheScreen();

    await user.press(screen.getByTestId('settings-language-decrement'));

    expect(within(screen.getByTestId('settings-language')).getByText('Deutsch')).toBeOnTheScreen();
  });

  it('forgets the notice when the screen is left', async () => {
    const { user, services, view } = await renderSettings();
    await user.press(screen.getByTestId('settings-language-decrement'));
    expect(screen.getByTestId('settings-word-bank-notice')).toBeOnTheScreen();

    await view.unmount();
    await renderSettings(services);

    expect(screen.queryByTestId('settings-word-bank-notice')).toBeNull();
  });

  it('renders German for fresh settings: German is the default', async () => {
    const services = makeServices([]);
    await services.playerSettings.set(DEFAULT_PLAYER_SETTINGS);

    await renderSettings(services);

    expect(screen.getByText('Einstellungen')).toBeOnTheScreen();
    expect(screen.getByText('Ziehhilfe')).toBeOnTheScreen();
  });
});
