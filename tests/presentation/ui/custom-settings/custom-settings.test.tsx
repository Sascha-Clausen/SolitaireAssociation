import {
  act,
  fireEvent,
  render,
  screen,
  userEvent,
  waitFor,
  within,
} from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { CustomGenerationTimedOutError } from '@/application/errors';
import type { CreateCustomGameResult } from '@/application/use-cases/create-custom-game';
import CustomRoute from '@/app/custom';
import type { LoadCustomSettingsResult } from '@/application/use-cases/load-custom-settings';
import { DEFAULT_CUSTOM_SETTINGS, type CustomSettings } from '@/domain/generation/custom-settings';
import type { AppServices } from '@/infrastructure/services/composition-root';
import type {
  InMemoryCustomSettingsRepository,
  InMemoryGameRepository,
} from '@tests/support/fakes/in-memory-repositories';
import { freshSave } from '@tests/support/fixtures/generation';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => true);
const mockRedirect = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    push: (href: unknown) => mockPush(href),
    replace: (href: unknown) => mockReplace(href),
    back: () => mockBack(),
    canGoBack: () => mockCanGoBack(),
  },
  Redirect: ({ href }: { href: string }) => {
    mockRedirect(href);
    return null;
  },
}));

beforeEach(() => {
  mockPush.mockClear();
  mockReplace.mockClear();
  mockBack.mockClear();
  mockRedirect.mockClear();
});

function setup(saved: CustomSettings | null = null) {
  const services = makeServices([], null);
  (services.customSettings as InMemoryCustomSettingsRepository).saved = saved;
  return { services };
}

async function renderCustom(services: AppServices) {
  const user = userEvent.setup();
  const Wrapper = makeWrapper(services);
  await render(
    <TestSafeArea>
      <Wrapper>
        <CustomRoute />
      </Wrapper>
    </TestSafeArea>,
  );
  return user;
}

/** Renders the screen and waits until the saved values have been read. */
async function renderReadyCustom(services: AppServices) {
  const user = await renderCustom(services);
  await waitFor(() => expect(screen.getByTestId('custom-generate')).toBeEnabled());
  return user;
}

describe('Custom settings screen', () => {
  it('shows the saved values when it opens', async () => {
    const saved: CustomSettings = {
      ...DEFAULT_CUSTOM_SETTINGS,
      columns: 7,
      drawPileMin: 75,
      recycles: 3,
      mixing: 45,
      mixingTolerance: 25,
    };
    const { services } = setup(saved);

    await renderReadyCustom(services);

    expect(screen.getByTestId('custom-columns-value')).toHaveTextContent('7 columns');
    expect(screen.getByTestId('custom-drawPileMin-value')).toHaveTextContent('75 cards');
    expect(screen.getByTestId('custom-recycles-value')).toHaveTextContent('3 recycles');
    expect(screen.getByTestId('custom-mixing-value')).toHaveTextContent('45%');
    expect(screen.getByTestId('custom-mixingTolerance-value')).toHaveTextContent('±25 points');
  });

  it('shows the starting values when nothing is saved', async () => {
    const { services } = setup(null);

    await renderReadyCustom(services);

    expect(screen.getByTestId('custom-foundationSlots-value')).toHaveTextContent('3 slots');
    expect(screen.getByTestId('custom-columns-value')).toHaveTextContent('5 columns');
    expect(screen.getByTestId('custom-drawChance-value')).toHaveTextContent('40%');
  });
});

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (cause: unknown) => void = () => undefined;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

describe('Custom settings Generate', () => {
  it('keeps a timed-out set saved, so reopening the screen shows it', async () => {
    const { services } = setup({ ...DEFAULT_CUSTOM_SETTINGS, minSolutionLength: 390 });
    const games = services.games as InMemoryGameRepository;
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-minSolutionLength-increment'));
    await user.press(screen.getByTestId('custom-generate'));
    await screen.findByTestId('custom-error');
    expect(games.saved).toBeNull();

    await screen.unmount();
    await renderReadyCustom(services);

    expect(screen.getByTestId('custom-minSolutionLength-value')).toHaveTextContent('400 moves');
  });

  it('saves the values, generates the level, and replaces this screen with the game', async () => {
    const { services } = setup(null);
    const customSettings = services.customSettings as InMemoryCustomSettingsRepository;
    const games = services.games as InMemoryGameRepository;
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-generate'));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(1));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/game/[levelId]',
      params: { levelId: 'gen-custom-1' },
    });
    expect(mockPush).not.toHaveBeenCalled();
    expect(customSettings.saveCount).toBe(1);
    expect(customSettings.saved).toEqual(DEFAULT_CUSTOM_SETTINGS);
    expect(games.saved?.level.id).toBe('gen-custom-1');
    expect(games.saved?.generation?.difficulty).toBe('custom');
  });

  it('generates from the values on screen, not from the saved ones', async () => {
    const { services } = setup({ ...DEFAULT_CUSTOM_SETTINGS, columns: 6 });
    const createCustomGame = jest
      .spyOn(services, 'createCustomGame')
      .mockResolvedValue({ levelId: 'gen-custom-1', failures: [] });
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-columns-increment'));
    await user.press(screen.getByTestId('custom-generate'));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(1));
    expect(createCustomGame).toHaveBeenCalledWith({ ...DEFAULT_CUSTOM_SETTINGS, columns: 7 });
  });
});

describe('Custom settings search', () => {
  it('shows a busy row and locks the controls while searching, then keeps the timeout message', async () => {
    const { services } = setup(null);
    const search = deferred<CreateCustomGameResult>();
    const createCustomGame = jest
      .spyOn(services, 'createCustomGame')
      .mockImplementation(() => search.promise);
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-generate'));

    expect(screen.getByTestId('custom-busy')).toHaveTextContent('Searching for a level…');
    expect(screen.getByTestId('custom-generate')).toBeDisabled();
    expect(screen.getByTestId('custom-columns-increment')).toBeDisabled();
    expect(screen.getByTestId('custom-columns')).toHaveProp('accessibilityState', {
      disabled: true,
    });

    await fireEvent(screen.getByTestId('custom-columns'), 'accessibilityAction', {
      nativeEvent: { actionName: 'increment' },
    });
    expect(screen.getByTestId('custom-columns-value')).toHaveTextContent('5 columns');

    await act(async () => {
      search.reject(new CustomGenerationTimedOutError(200, { check: 'mixing', missed: 180 }, 5000));
    });

    const error = await screen.findByTestId('custom-error');
    expect(within(error).getByText('The level could not be generated')).toBeVisible();
    expect(
      within(error).getByText(
        'No level could be generated with these settings within 5 seconds. Category mixing missed 180 of 200 attempts.',
      ),
    ).toBeVisible();
    expect(screen.queryByTestId('custom-busy')).toBeNull();
    expect(screen.getByTestId('custom-generate')).toBeEnabled();
    expect(screen.getByTestId('custom-columns')).toHaveProp('accessibilityState', {
      disabled: false,
    });
    expect(createCustomGame).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('words a timeout with no missed check without naming one', async () => {
    const { services } = setup(null);
    jest
      .spyOn(services, 'createCustomGame')
      .mockRejectedValueOnce(new CustomGenerationTimedOutError(0, null, 5000));
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-generate'));

    const error = await screen.findByTestId('custom-error');
    expect(
      within(error).getByText('No level could be generated with these settings within 5 seconds.'),
    ).toBeVisible();
  });

  it('clears the timeout message when a value changes', async () => {
    const { services } = setup(null);
    jest
      .spyOn(services, 'createCustomGame')
      .mockRejectedValueOnce(new CustomGenerationTimedOutError(0, null, 5000));
    const user = await renderReadyCustom(services);
    await user.press(screen.getByTestId('custom-generate'));
    await screen.findByTestId('custom-error');

    await user.press(screen.getByTestId('custom-drawPileMin-increment'));

    expect(screen.queryByTestId('custom-error')).toBeNull();
  });

  it('announces the search and the timeout to the screen reader', async () => {
    const announce = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(() => undefined);
    const { services } = setup(null);
    const search = deferred<CreateCustomGameResult>();
    jest.spyOn(services, 'createCustomGame').mockImplementation(() => search.promise);
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-generate'));
    expect(announce).toHaveBeenLastCalledWith('Searching for a level…');

    await act(async () => {
      search.reject(new CustomGenerationTimedOutError(200, { check: 'mixing', missed: 180 }, 5000));
    });

    expect(announce).toHaveBeenLastCalledWith(
      'The level could not be generated. No level could be generated with these settings within 5 seconds. Category mixing missed 180 of 200 attempts.',
    );
    announce.mockRestore();
  });
});

describe('Custom settings Back', () => {
  it('goes back to the start screen', async () => {
    const { services } = setup(null);
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-back'));

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('opens the start screen when there is no history to go back to', async () => {
    mockCanGoBack.mockReturnValueOnce(false);
    const { services } = setup(null);
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-back'));

    expect(mockBack).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/');
  });
});

describe('Custom settings route in a release build', () => {
  const globals = globalThis as unknown as { __DEV__: boolean };

  afterEach(() => {
    globals.__DEV__ = true;
  });

  it('redirects to the start screen and shows no settings', async () => {
    globals.__DEV__ = false;
    const { services } = setup(null);

    await renderCustom(services);

    expect(mockRedirect).toHaveBeenCalledWith('/');
    expect(screen.queryByTestId('custom-generate')).toBeNull();
  });
});

describe('Custom settings route with the preview switch on', () => {
  const globals = globalThis as unknown as { __DEV__: boolean };

  afterEach(() => {
    globals.__DEV__ = true;
    delete process.env.EXPO_PUBLIC_DEV_TOOLS;
  });

  it('shows the settings in a release build when the preview switch is 1', async () => {
    globals.__DEV__ = false;
    process.env.EXPO_PUBLIC_DEV_TOOLS = '1';
    const { services } = setup(null);

    await renderCustom(services);

    expect(mockRedirect).not.toHaveBeenCalled();
    expect(screen.getByTestId('custom-generate')).toBeVisible();
  });
});

describe('Custom settings replace dialog', () => {
  it('asks before replacing a game in progress, and generates only when confirmed', async () => {
    const { services } = setup(null);
    const games = services.games as InMemoryGameRepository;
    const inProgress = freshSave(7, 'hard');
    games.saved = inProgress;
    const createCustomGame = jest.spyOn(services, 'createCustomGame');
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-generate'));

    const dialog = await screen.findByTestId('replace-game-modal');
    expect(within(dialog).getByText('Start a new game?')).toBeVisible();
    expect(within(dialog).getByText('Your Hard game in progress will be lost.')).toBeVisible();

    await user.press(screen.getByTestId('confirm-modal-cancel'));

    expect(screen.queryByTestId('replace-game-modal')).toBeNull();
    expect(createCustomGame).not.toHaveBeenCalled();
    expect(games.saved).toBe(inProgress);
    expect(mockReplace).not.toHaveBeenCalled();

    await user.press(screen.getByTestId('custom-generate'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(1));
    expect(createCustomGame).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/game/[levelId]',
      params: { levelId: 'gen-custom-1' },
    });
  });
});

describe('Custom settings steppers', () => {
  it('moves a value up and down by its step', async () => {
    const { services } = setup(null);
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-drawPileMin-increment'));
    expect(screen.getByTestId('custom-drawPileMin-value')).toHaveTextContent('55 cards');

    await user.press(screen.getByTestId('custom-drawPileMin-decrement'));
    await user.press(screen.getByTestId('custom-drawPileMin-decrement'));
    expect(screen.getByTestId('custom-drawPileMin-value')).toHaveTextContent('45 cards');
  });

  it('disables a stepper at its limit and leaves the value there', async () => {
    const { services } = setup({ ...DEFAULT_CUSTOM_SETTINGS, columns: 8 });
    const user = await renderReadyCustom(services);

    expect(screen.getByTestId('custom-columns-increment')).toBeDisabled();
    expect(screen.getByTestId('custom-columns-decrement')).toBeEnabled();

    await user.press(screen.getByTestId('custom-columns-increment'));
    expect(screen.getByTestId('custom-columns-value')).toHaveTextContent('8 columns');
  });

  it('makes each row an adjustable control whose actions step its value', async () => {
    const { services } = setup(null);
    await renderReadyCustom(services);
    const row = screen.getByTestId('custom-columns');

    expect(row).toHaveProp('accessibilityRole', 'adjustable');
    expect(row).toHaveProp('accessibilityLabel', 'Tableau columns');
    expect(row).toHaveProp('accessibilityValue', { text: '5 columns' });
    expect(row).toHaveProp('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }]);

    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(screen.getByTestId('custom-columns-value')).toHaveTextContent('6 columns');

    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(screen.getByTestId('custom-columns-value')).toHaveTextContent('5 columns');
  });

  it('saves nothing while stepping, so the last saved values stay', async () => {
    const { services } = setup({ ...DEFAULT_CUSTOM_SETTINGS, drawPileMin: 75 });
    const customSettings = services.customSettings as InMemoryCustomSettingsRepository;
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-drawPileMin-increment'));

    expect(screen.getByTestId('custom-drawPileMin-value')).toHaveTextContent('80 cards');
    expect(customSettings.saveCount).toBe(0);
    expect(customSettings.saved?.drawPileMin).toBe(75);
  });

  it('ignores steps until the saved values have loaded', async () => {
    const { services } = setup(null);
    const pending = deferred<LoadCustomSettingsResult>();
    jest.spyOn(services, 'loadCustomSettings').mockReturnValue(pending.promise);
    const user = await renderCustom(services);

    expect(screen.getByTestId('custom-drawPileMin-increment')).toBeDisabled();
    await user.press(screen.getByTestId('custom-drawPileMin-increment'));

    await act(async () => {
      pending.resolve({
        settings: { ...DEFAULT_CUSTOM_SETTINGS, drawPileMin: 75 },
        failures: [],
      });
    });

    await waitFor(() =>
      expect(screen.getByTestId('custom-drawPileMin-value')).toHaveTextContent('75 cards'),
    );
  });
});
