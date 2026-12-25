import { render, screen, userEvent, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import SettingsRoute from '@/app/settings';
import type { AppServices } from '@/application/app-services';
import { DEFAULT_PLAYER_SETTINGS } from '@/application/player-settings/player-settings';
import { DEFAULT_THEME } from '@/presentation/themes';
import { savedGame } from '@tests/support/fixtures/generation';
import { createValidLevel } from '@tests/support/fixtures/levels';
import { makeServices, makeWrapper, withUiLanguage } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.setTimeout(20000);

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockPush = jest.fn();
const mockCanGoBack = jest.fn(() => true);

jest.mock('expo-router', () => ({
  useIsFocused: () => true,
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
  it('shows the title and holds Sound, Drag help, Language, Word bank and Theme and no Board row', async () => {
    await renderSettings();

    expect(screen.getByText('Settings')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-sound-switch')).toBeOnTheScreen();
    expect(screen.getByTestId('settings-drag-help-switch')).toBeOnTheScreen();
    expect(screen.queryByTestId('settings-board')).toBeNull();
    expect(screen.queryByText('Board')).toBeNull();
    expect(screen.getByTestId('settings-language')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('settings-word-bank')).getByText('Word bank'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('settings-theme-classic-felt')).toBeOnTheScreen();
  });

  it('greets above the title, under the Back button', async () => {
    await renderSettings();

    const ids = screen
      .getAllByTestId(/^(settings-back|settings-title|greeting|settings-sound-switch)$/)
      .map((item) => item.props.testID);
    expect(ids).toEqual(['settings-back', 'greeting', 'settings-title', 'settings-sound-switch']);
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

  it('has Advanced settings as its last item, below the themes, which opens /options', async () => {
    const { user } = await renderSettings();

    const ids = screen
      .getAllByTestId(/^(settings-theme-neon-horizon|settings-advanced-button)$/)
      .map((row) => row.props.testID);
    expect(ids).toEqual(['settings-theme-neon-horizon', 'settings-advanced-button']);
    const row = screen.getByTestId('settings-advanced-button');
    expect(within(row).getByText('Advanced settings')).toBeVisible();

    await user.press(row);

    expect(mockPush).toHaveBeenCalledWith('/options');
  });

  it('shows Advanced settings as a small outlined button with no panel behind it', async () => {
    await renderSettings();

    const button = screen.getByTestId('settings-advanced-button');
    expect(button).toHaveStyle({
      alignSelf: 'center',
      minHeight: 44,
      borderWidth: 1,
      borderColor: DEFAULT_THEME.colors.textOnBackgroundFaint,
      borderRadius: DEFAULT_THEME.radii.pill,
    });
    expect(StyleSheet.flatten(button.props.style).backgroundColor).toBeUndefined();
  });

  it('names the Advanced settings button in German', async () => {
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
    expect(
      within(screen.getByTestId('settings-theme-neon-horizon')).getByText('Neon Horizon'),
    ).toBeOnTheScreen();
  });

  it('switches the theme at once and saves it', async () => {
    const { user, services } = await renderSettings();
    await user.press(screen.getByTestId('settings-theme-classic-felt'));

    expect(services.playerSettings.get().themeId).toBe('classic-felt');
    expect(
      within(screen.getByTestId('settings-theme-classic-felt')).getByText('✓ Classic Felt'),
    ).toBeOnTheScreen();
  });

  it('picks Neon Horizon and saves it', async () => {
    const { user, services } = await renderSettings();
    await user.press(screen.getByTestId('settings-theme-neon-horizon'));

    expect(services.playerSettings.get().themeId).toBe('neon-horizon');
    expect(
      within(screen.getByTestId('settings-theme-neon-horizon')).getByText('✓ Neon Horizon'),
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

  it('shows both languages as choices and marks the one in use', async () => {
    const { user } = await renderSettings();

    expect(screen.getByText('Language')).toBeOnTheScreen();
    const german = () => screen.getByTestId('settings-language-de');
    const english = () => screen.getByTestId('settings-language-en');
    expect(within(german()).getByText('Deutsch')).toBeOnTheScreen();
    expect(within(english()).getByText('✓ English')).toBeOnTheScreen();

    await user.press(german());

    expect(within(german()).getByText('✓ Deutsch')).toBeOnTheScreen();
    expect(within(english()).getByText('English')).toBeOnTheScreen();
  });

  it('changes nothing and shows no notice on a tap on the current language', async () => {
    const { user, services } = await renderSettings();
    const set = jest.spyOn(services.playerSettings, 'set');

    await user.press(screen.getByTestId('settings-language-en'));

    expect(set).not.toHaveBeenCalled();
    expect(screen.queryByTestId('settings-word-bank-notice')).toBeNull();
  });

  it('switches the whole screen to German at once, without a remount', async () => {
    const { user, services } = await renderSettings();
    expect(screen.getByText('Settings')).toBeOnTheScreen();

    await user.press(screen.getByTestId('settings-language-de'));

    expect(services.playerSettings.get().language).toBe('de');
    expect(screen.getByText('Einstellungen')).toBeOnTheScreen();
    expect(screen.queryByText('Settings')).toBeNull();
    expect(screen.getByText('Sprache')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('settings-theme-classic-felt')).getByText('Klassischer Filz'),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('settings-theme-sunny-meadow')).getByText('✓ Sonnige Wiese'),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('settings-theme-neon-horizon')).getByText('Neon-Horizont'),
    ).toBeOnTheScreen();
  });

  it('shows only the word banks of the language, the one in use marked', async () => {
    const { user, services } = await renderSettings();
    expect(
      within(screen.getByTestId('settings-word-bank-english')).getByText('✓ English (small)'),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId('settings-word-bank-german')).toBeNull();

    await user.press(screen.getByTestId('settings-word-bank-english'));

    expect(services.playerSettings.get()).toMatchObject({ language: 'en', wordBank: 'english' });
    expect(screen.queryByTestId('settings-word-bank-notice')).toBeNull();

    await user.press(screen.getByTestId('settings-word-bank-english-huge'));

    expect(services.playerSettings.get()).toMatchObject({ wordBank: 'english-huge' });
    expect(screen.getByTestId('settings-word-bank-notice')).toBeOnTheScreen();

    await user.press(screen.getByTestId('settings-language-de'));

    expect(
      within(screen.getByTestId('settings-word-bank-german')).getByText('✓ Deutsch (klein)'),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId('settings-word-bank-english')).toBeNull();

    await user.press(screen.getByTestId('settings-word-bank-german-huge'));

    expect(services.playerSettings.get()).toMatchObject({ wordBank: 'german-huge' });
    expect(screen.getByText('✓ Deutsch (riesig)')).toBeOnTheScreen();
  });

  it('switches the word bank with the language, shows the notice and leaves the saved game alone', async () => {
    const level = createValidLevel();
    const services = makeServices([level]);
    const { user } = await renderSettings(services);
    expect(screen.queryByTestId('settings-word-bank-notice')).toBeNull();

    await user.press(screen.getByTestId('settings-language-de'));

    expect(services.playerSettings.get()).toMatchObject({ language: 'de', wordBank: 'german' });
    expect(screen.getByTestId('settings-word-bank-notice')).toBeOnTheScreen();
    expect(screen.getByText('Deutsche Wörter gibt es ab dem nächsten neuen Spiel.')).toBeVisible();
    expect(services.stored.game.saved).toEqual(savedGame(level));
    expect(services.stored.game.writeCount).toBe(0);

    await user.press(screen.getByTestId('settings-language-en'));

    expect(services.playerSettings.get()).toMatchObject({ language: 'en', wordBank: 'english' });
    expect(screen.queryByTestId('settings-word-bank-notice')).toBeNull();
  });

  it('says in English when English words start', async () => {
    const services = makeServices([]);
    await services.playerSettings.set(DEFAULT_PLAYER_SETTINGS);
    const { user } = await renderSettings(services);

    await user.press(screen.getByTestId('settings-language-en'));

    expect(screen.getByText('English words start with your next new game.')).toBeVisible();
  });

  it('fills the choice buttons like outlined buttons on the background', async () => {
    const { user } = await renderSettings();

    await user.press(screen.getByTestId('settings-language-de'));

    for (const testID of [
      'settings-theme-sunny-meadow',
      'settings-theme-classic-felt',
      'settings-theme-neon-horizon',
      'settings-language-de',
      'settings-language-en',
    ]) {
      expect(screen.getByTestId(testID)).toHaveStyle({
        backgroundColor: DEFAULT_THEME.colors.backgroundButton,
      });
    }
  });

  it('draws the notice as plain text with an info icon, so it does not look like a button', async () => {
    const { user } = await renderSettings();

    await user.press(screen.getByTestId('settings-language-de'));

    const notice = screen.getByTestId('settings-word-bank-notice');
    const { backgroundColor, borderWidth } = StyleSheet.flatten(notice.props.style);
    expect(backgroundColor).toBeUndefined();
    expect(borderWidth).toBeUndefined();
    expect(within(notice).getByTestId('settings-word-bank-notice-icon')).toBeOnTheScreen();
    expect(
      within(notice).getByText('Deutsche Wörter gibt es ab dem nächsten neuen Spiel.'),
    ).toHaveStyle({
      color: DEFAULT_THEME.colors.textOnBackground,
      ...DEFAULT_THEME.backgroundTextShadow,
    });
  });

  it('forgets the notice when the screen is left', async () => {
    const { user, services, view } = await renderSettings();
    await user.press(screen.getByTestId('settings-language-de'));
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
    expect(screen.getByText('Zielhilfe')).toBeOnTheScreen();
  });
});
