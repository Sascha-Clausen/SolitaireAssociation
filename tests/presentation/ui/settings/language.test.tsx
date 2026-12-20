import { render, screen, userEvent, within } from '@testing-library/react-native';
import HomeRoute from '@/app/index';
import SettingsRoute from '@/app/settings';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { StringsProvider } from '@/presentation/i18n/strings-context';
import { ServicesProvider } from '@/presentation/services-context';
import { GameScreen } from '@/presentation/screens/game-screen';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
import { seedBloomGame } from '@tests/support/fixtures/seed-game';
import { makeServices, makeWrapper, withUiLanguage } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.setTimeout(20000);

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

describe('the Language setting', () => {
  it('shows the start screen in German for fresh services: German is the default', async () => {
    // A fresh app has the default settings; the test services start from English for the suites.
    const services = createAppServices({ storage: new MemoryStorage() });
    await services.playerSettings.load();
    const Wrapper = makeWrapper(services);

    await render(
      <TestSafeArea>
        <Wrapper>
          <HomeRoute />
        </Wrapper>
      </TestSafeArea>,
    );

    expect(await screen.findByText('Neues Spiel')).toBeOnTheScreen();
    expect(screen.getByText('Wähle eine Schwierigkeit. Jedes Level ist neu.')).toBeOnTheScreen();
    expect(within(screen.getByTestId('difficulty-easy')).getByText('Leicht')).toBeOnTheScreen();
    expect(within(screen.getByTestId('difficulty-easy')).getByText('4 Spalten')).toBeOnTheScreen();
    expect(screen.getByText('Spielanleitung')).toBeOnTheScreen();
    expect(screen.getByText('Einstellungen')).toBeOnTheScreen();
  });

  it('changes the start screen and the Settings screen at once, without a remount', async () => {
    const user = userEvent.setup();
    const services = makeServices([]);
    const Wrapper = makeWrapper(services);
    await render(
      <TestSafeArea>
        <Wrapper>
          <HomeRoute />
          <SettingsRoute />
        </Wrapper>
      </TestSafeArea>,
    );
    expect(await screen.findByText('New Game')).toBeOnTheScreen();
    expect(screen.getAllByText('Settings').length).toBeGreaterThan(0);

    await user.press(screen.getByTestId('settings-language-decrement'));

    expect(screen.getByText('Neues Spiel')).toBeOnTheScreen();
    expect(screen.queryByText('New Game')).toBeNull();
    expect(within(screen.getByTestId('difficulty-hard')).getByText('Schwer')).toBeOnTheScreen();
    expect(screen.queryByText('Settings')).toBeNull();
    expect(screen.getAllByText('Einstellungen').length).toBeGreaterThan(0);

    await user.press(screen.getByTestId('settings-language-increment'));

    expect(screen.getByText('New Game')).toBeOnTheScreen();
    expect(within(screen.getByTestId('difficulty-hard')).getByText('Hard')).toBeOnTheScreen();
  });

  it('opens the rules in German', async () => {
    const user = userEvent.setup();
    const services = withUiLanguage(makeServices([]), 'de');
    const Wrapper = makeWrapper(services);
    await render(
      <TestSafeArea>
        <Wrapper>
          <HomeRoute />
        </Wrapper>
      </TestSafeArea>,
    );

    await user.press(await screen.findByTestId('how-to-play-button'));

    expect(screen.getByText('Das Ziel')).toBeOnTheScreen();
    expect(screen.getByText('Verstanden')).toBeOnTheScreen();
  });
});

describe('the game screen in German', () => {
  async function renderGerman() {
    const storage = new MemoryStorage();
    const { id } = await seedBloomGame(storage);
    const services = createAppServices({ storage });
    await services.playerSettings.load();
    // The classic board, in German (the shipped default language).
    await services.playerSettings.set({ ...services.playerSettings.get(), boardStyle: 'classic' });
    const view = await render(
      <TestSafeArea>
        <ServicesProvider services={services}>
          <StringsProvider>
            <GameScreen levelId={id} />
          </StringsProvider>
        </ServicesProvider>
      </TestSafeArea>,
    );
    return { services, view };
  }

  it('shows the header, the action bar and the card kicker in German', async () => {
    await renderGerman();

    // The seeded level is a Custom game, named by its level ID.
    expect(await screen.findByText('Eigenes Spiel')).toBeOnTheScreen();
    expect(screen.getByText('0 / 3 Kategorien')).toBeOnTheScreen();
    expect(screen.getByText('Züge übrig')).toBeOnTheScreen();
    expect(screen.getByText('Rückgängig')).toBeOnTheScreen();
    expect(screen.getAllByText('KATEGORIE').length).toBeGreaterThan(0);
  });

  it('opens the menu in German', async () => {
    const user = userEvent.setup();
    await renderGerman();
    await screen.findByText('Eigenes Spiel');

    await user.press(screen.getByTestId('game-menu-button'));

    expect(screen.getByText('Menü')).toBeOnTheScreen();
    expect(screen.getByText('Level neu starten')).toBeOnTheScreen();
    expect(screen.getByText('Zurück zum Start')).toBeOnTheScreen();
  });

  it('says "Zug rückgängig gemacht." after an undo', async () => {
    const user = userEvent.setup();
    await renderGerman();
    await screen.findByText('Eigenes Spiel');

    await user.press(screen.getByTestId('draw-pile-button'));
    await user.press(screen.getByTestId('undo-button'));

    expect(await screen.findByText('Zug rückgängig gemacht.')).toBeOnTheScreen();
  });
});
