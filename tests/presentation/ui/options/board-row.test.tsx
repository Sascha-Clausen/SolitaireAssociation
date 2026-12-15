import { render, screen, userEvent } from '@testing-library/react-native';
import OptionsRoute from '@/app/options';
import { DEFAULT_APP_OPTIONS } from '@/application/options/app-options';
import { DEFAULT_PLAYER_SETTINGS } from '@/application/player-settings/player-settings';
import type { AppServices } from '@/application/app-services';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { play: jest.fn(), preload: jest.fn() },
  configureAudio: jest.fn(),
}));

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  Redirect: () => null,
}));

/** The Board row's test ID: its value and buttons add `-value`, `-decrement` and `-increment`. */
const BOARD_ROW = 'option-boardStyle';

/** Services with the player settings at their defaults (the test helper starts on Classic). */
function defaultServices(): AppServices {
  const services = makeServices([]);
  void services.playerSettings.set(DEFAULT_PLAYER_SETTINGS);
  return services;
}

async function renderOptions(services: AppServices = defaultServices()) {
  const user = userEvent.setup();
  const Wrapper = makeWrapper(services);
  await render(
    <TestSafeArea>
      <Wrapper>
        <OptionsRoute />
      </Wrapper>
    </TestSafeArea>,
  );
  return { user, services };
}

describe('Options screen: Board row', () => {
  it('shows the Board row in the Sound section, Auto by default', async () => {
    await renderOptions();

    expect(screen.getByTestId(BOARD_ROW)).toHaveProp('accessibilityLabel', 'Board');
    expect(screen.getByTestId(`${BOARD_ROW}-value`)).toHaveTextContent('Auto');
    expect(screen.getByTestId(`${BOARD_ROW}-decrement`)).toBeDisabled();
  });

  it('steps through 3D and Classic and saves each as a player setting', async () => {
    const { user, services } = await renderOptions();

    await user.press(screen.getByTestId(`${BOARD_ROW}-increment`));
    expect(screen.getByTestId(`${BOARD_ROW}-value`)).toHaveTextContent('3D');
    expect(services.playerSettings.get()).toEqual({
      soundEnabled: true,
      boardStyle: '3d',
      dragHelpEnabled: true,
      themeId: null,
    });

    await user.press(screen.getByTestId(`${BOARD_ROW}-increment`));
    expect(screen.getByTestId(`${BOARD_ROW}-value`)).toHaveTextContent('Classic');
    expect(screen.getByTestId(`${BOARD_ROW}-increment`)).toBeDisabled();
    expect(services.playerSettings.get()).toEqual({
      soundEnabled: true,
      boardStyle: 'classic',
      dragHelpEnabled: true,
      themeId: null,
    });

    await user.press(screen.getByTestId(`${BOARD_ROW}-decrement`));
    expect(services.playerSettings.get().boardStyle).toBe('3d');
  });

  it('keeps the board style when Sound changes, and when options are reset', async () => {
    const services = makeServices([]);
    await services.playerSettings.set({
      soundEnabled: true,
      boardStyle: 'classic',
      dragHelpEnabled: true,
      themeId: null,
    });
    const { user } = await renderOptions(services);

    await user.press(screen.getByTestId('option-soundEnabled-decrement'));
    expect(services.playerSettings.get()).toEqual({
      soundEnabled: false,
      boardStyle: 'classic',
      dragHelpEnabled: true,
      themeId: null,
    });

    await user.press(screen.getByTestId('options-reset'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));
    expect(services.options.get()).toEqual(DEFAULT_APP_OPTIONS);
    expect(services.playerSettings.get()).toEqual({
      soundEnabled: false,
      boardStyle: 'classic',
      dragHelpEnabled: true,
      themeId: null,
    });
  });
});
