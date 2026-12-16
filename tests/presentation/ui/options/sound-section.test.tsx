import { render, screen, userEvent } from '@testing-library/react-native';
import OptionsRoute from '@/app/options';
import { DEFAULT_APP_OPTIONS } from '@/application/options/app-options';
import type { AppServices } from '@/application/app-services';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { play: jest.fn(), preload: jest.fn() },
  configureAudio: jest.fn(),
}));

jest.mock('expo-router', () => ({
  router: {
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
  },
  Redirect: () => null,
}));

const play = soundPlayer.play as jest.Mock;

beforeEach(() => {
  play.mockClear();
});

/** The Sound row's test ID: its value and buttons add `-value`, `-decrement` and `-increment`. */
const SOUND_ROW = 'option-soundEnabled';

async function renderOptions(services: AppServices = makeServices([])) {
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

describe('Options screen: Sound section', () => {
  it('lists the Sound section last', async () => {
    await renderOptions();

    const headers = screen.getAllByRole('header').map((header) => String(header.props.children));
    expect(headers).toEqual(['Generation', 'Gameplay', 'Drag', 'Motion', 'Sound']);
    expect(screen.getByRole('header', { name: 'Sound' })).toBeVisible();
  });

  it('shows the Sound row labelled "Sound" and On by default', async () => {
    await renderOptions();

    expect(screen.getByTestId(SOUND_ROW)).toHaveProp('accessibilityLabel', 'Sound');
    expect(screen.getByTestId(`${SOUND_ROW}-value`)).toHaveTextContent('On');
    expect(screen.getByTestId(`${SOUND_ROW}-increment`)).toBeDisabled();
    expect(screen.getByTestId(`${SOUND_ROW}-decrement`)).toBeEnabled();
  });

  it('shows the saved value when Sound is off', async () => {
    const services = makeServices([]);
    await services.playerSettings.set({
      soundEnabled: false,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      themeId: null,
    });
    await renderOptions(services);

    expect(screen.getByTestId(`${SOUND_ROW}-value`)).toHaveTextContent('Off');
  });

  it('turns Sound off with − and saves it through the player settings store', async () => {
    const { user, services } = await renderOptions();

    await user.press(screen.getByTestId(`${SOUND_ROW}-decrement`));

    expect(screen.getByTestId(`${SOUND_ROW}-value`)).toHaveTextContent('Off');
    expect(services.playerSettings.get().soundEnabled).toBe(false);
    expect(services.options.get()).toEqual(DEFAULT_APP_OPTIONS);
  });

  it('plays the tap sound when Sound is turned back on with +', async () => {
    const services = makeServices([]);
    await services.playerSettings.set({
      soundEnabled: false,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      themeId: null,
    });
    const { user } = await renderOptions(services);
    play.mockClear();

    await user.press(screen.getByTestId(`${SOUND_ROW}-increment`));

    expect(screen.getByTestId(`${SOUND_ROW}-value`)).toHaveTextContent('On');
    expect(services.playerSettings.get()).toEqual({
      soundEnabled: true,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      themeId: null,
    });
    expect(play).toHaveBeenCalledWith('tap');
  });

  it('plays nothing while Sound is off', async () => {
    const { user, services } = await renderOptions();
    await user.press(screen.getByTestId(`${SOUND_ROW}-decrement`));
    expect(services.playerSettings.get().soundEnabled).toBe(false);
    play.mockClear();

    await user.press(screen.getByTestId('option-candidateLimit-increment'));

    expect(play).not.toHaveBeenCalled();
  });

  it('keeps Sound off when every option is reset to its default', async () => {
    const services = makeServices([]);
    await services.playerSettings.set({
      soundEnabled: false,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      themeId: null,
    });
    await services.options.set({ ...DEFAULT_APP_OPTIONS, undoDepth: 9 });
    const { user } = await renderOptions(services);

    await user.press(screen.getByTestId('options-reset'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    expect(services.options.get()).toEqual(DEFAULT_APP_OPTIONS);
    expect(services.playerSettings.get()).toEqual({
      soundEnabled: false,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      themeId: null,
    });
    expect(screen.getByTestId(`${SOUND_ROW}-value`)).toHaveTextContent('Off');
  });
});
