import {
  act,
  fireEvent,
  render,
  screen,
  userEvent,
  waitFor,
  within,
} from '@testing-library/react-native';
import { CustomGenerationTimedOutError } from '@/application/errors';
import CustomRoute from '@/app/custom';
import { DEFAULT_CUSTOM_SETTINGS, type CustomSettings } from '@/domain/generation/custom-settings';
import type { AppServices } from '@/application/app-services';
import { freshSave } from '@tests/support/fixtures/generation';
import { newGame, NewGameProbe } from '@tests/support/ui/new-game-probe';
import { makeServices, makeWrapper, withUiLanguage } from '@tests/support/ui/test-services';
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
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react');
    useEffect(effect, [effect]);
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
  services.stored.customSettings.saved = saved;
  return { services };
}

async function renderCustom(services: AppServices) {
  const user = userEvent.setup();
  const Wrapper = makeWrapper(services);
  await render(
    <TestSafeArea>
      <Wrapper>
        <CustomRoute />
        <NewGameProbe />
      </Wrapper>
    </TestSafeArea>,
  );
  return user;
}

/** A new game replaces this screen at once; the level is searched for there. */
const NEW_GAME = { pathname: '/game/[levelId]', params: { levelId: 'new' } };

/** The search of the game screen fails, and the player lands on this screen again. */
async function failSearch(cause: unknown) {
  await act(async () => newGame.current!.fail(cause));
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

    const user = await renderReadyCustom(services);
    await user.press(screen.getByTestId('custom-fold-finishing'));

    expect(screen.getByTestId('custom-columns-value')).toHaveTextContent('7 columns');
    expect(screen.getByTestId('custom-drawPileMin-value')).toHaveTextContent('75 cards');
    expect(screen.getByTestId('custom-recycles-value')).toHaveTextContent('3 times');
    expect(screen.getByTestId('custom-mixing-value')).toHaveTextContent('45%');
    expect(screen.getByTestId('custom-mixingTolerance-value')).toHaveTextContent('±25%');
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
  it('keeps the values of a started game, so reopening the screen shows them', async () => {
    const { services } = setup({ ...DEFAULT_CUSTOM_SETTINGS, minSolutionLength: 390 });
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-minSolutionLength-increment'));
    await user.press(screen.getByTestId('custom-generate'));
    await screen.unmount();
    await renderReadyCustom(services);

    expect(screen.getByTestId('custom-minSolutionLength-value')).toHaveTextContent('400 moves');
  });

  it('saves the values and replaces this screen with the game screen', async () => {
    const { services } = setup(null);
    const customSettings = services.stored.customSettings;
    const createCustomGame = jest.spyOn(services, 'createCustomGame');
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-generate'));

    expect(mockReplace.mock.calls).toEqual([[NEW_GAME]]);
    expect(mockPush).not.toHaveBeenCalled();
    expect(customSettings.saved).toEqual(DEFAULT_CUSTOM_SETTINGS);
    expect(newGame.current!.request).toEqual({
      mode: 'custom',
      settings: DEFAULT_CUSTOM_SETTINGS,
    });
    expect(createCustomGame).not.toHaveBeenCalled();
  });

  it('asks for the values on screen, not the saved ones, and only once', async () => {
    const { services } = setup({ ...DEFAULT_CUSTOM_SETTINGS, columns: 6 });
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-columns-increment'));
    await user.press(screen.getByTestId('custom-generate'));
    await user.press(screen.getByTestId('custom-generate'));

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(newGame.current!.request).toEqual({
      mode: 'custom',
      settings: { ...DEFAULT_CUSTOM_SETTINGS, columns: 7 },
    });
  });
});

describe('Custom settings failure', () => {
  async function renderFailed(cause: unknown, language: 'en' | 'de' = 'en') {
    const { services } = setup(null);
    const user = await renderReadyCustom(withUiLanguage(services, language));
    await act(async () =>
      newGame.current!.open({ mode: 'custom', settings: DEFAULT_CUSTOM_SETTINGS }),
    );
    await failSearch(cause);
    return user;
  }

  it('shows the timeout of the search, below the scrolling list', async () => {
    await renderFailed(
      new CustomGenerationTimedOutError(200, { check: 'mixing', missed: 180 }, 5000),
    );

    const footer = within(screen.getByTestId('custom-footer'));
    const error = footer.getByTestId('custom-error');
    expect(within(error).getByText('The level could not be generated')).toBeVisible();
    expect(
      within(error).getByText(
        'No level was found with these settings within 5 seconds. Most common problem: Mixing.',
      ),
    ).toBeVisible();
    expect(within(screen.getByTestId('custom-scroll')).queryByTestId('custom-error')).toBeNull();
    expect(screen.getByTestId('custom-generate')).toBeEnabled();
  });

  it('words a timeout with no missed check without naming one', async () => {
    await renderFailed(new CustomGenerationTimedOutError(0, null, 5000));

    expect(
      screen.getByText('No level was found with these settings within 5 seconds.'),
    ).toBeVisible();
  });

  it('clears the timeout message when a value changes', async () => {
    const user = await renderFailed(new CustomGenerationTimedOutError(0, null, 5000));

    await user.press(screen.getByTestId('custom-drawPileMin-increment'));

    expect(screen.queryByTestId('custom-error')).toBeNull();
  });

  it('shows no error of a difficulty', async () => {
    const { services } = setup(null);
    await renderReadyCustom(services);
    await act(async () => newGame.current!.open({ mode: 'easy' }));

    await failSearch(new Error('easy failed'));

    expect(screen.queryByTestId('custom-error')).toBeNull();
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

  it('shows the settings and redirects nowhere: Custom game is for every player', async () => {
    globals.__DEV__ = false;
    const { services } = setup(null);

    await renderReadyCustom(services);

    expect(mockRedirect).not.toHaveBeenCalled();
    expect(screen.getByTestId('custom-generate')).toBeVisible();
  });
});

describe('Custom settings screen in German', () => {
  it('shows the headings, labels and values in German', async () => {
    const { services } = setup(null);

    await renderReadyCustom(withUiLanguage(services, 'de'));

    expect(screen.getByText('Eigenes Spiel')).toBeVisible();
    expect(screen.getByText('Stelle dein eigenes Level zusammen.')).toBeVisible();
    expect(screen.getByText('Spiel starten')).toBeVisible();
    expect(screen.getByText('Durchmischung')).toBeVisible();
    expect(screen.getByTestId('custom-foundationSlots-value')).toHaveTextContent('3 Felder');
    expect(screen.getByTestId('custom-drawChance-value')).toHaveTextContent('40 %');
  });

  it('words a timeout in German', async () => {
    const { services } = setup(null);
    await renderReadyCustom(withUiLanguage(services, 'de'));
    await act(async () =>
      newGame.current!.open({ mode: 'custom', settings: DEFAULT_CUSTOM_SETTINGS }),
    );

    await failSearch(
      new CustomGenerationTimedOutError(10, { check: 'drawPile', missed: 10 }, 5000),
    );

    const error = screen.getByTestId('custom-error');
    expect(within(error).getByText('Das Level konnte nicht erstellt werden')).toBeVisible();
    expect(
      within(error).getByText(
        'Mit diesen Einstellungen wurde innerhalb von 5 Sekunden kein Level gefunden. Häufigstes Problem: Nachziehstapel.',
      ),
    ).toBeVisible();
  });

  it('asks in German before replacing a game in progress', async () => {
    const { services } = setup(null);
    services.stored.game.saved = freshSave(7, 'hard');
    const user = await renderReadyCustom(withUiLanguage(services, 'de'));

    await user.press(screen.getByTestId('custom-generate'));

    const dialog = await screen.findByTestId('replace-game-modal');
    expect(within(dialog).getByText('Neues Spiel starten?')).toBeVisible();
    expect(within(dialog).getByText('Dein laufendes Spiel (Schwer) geht verloren.')).toBeVisible();
  });
});

describe('Custom settings replace dialog', () => {
  it('asks before replacing a game in progress, and starts only when confirmed', async () => {
    const { services } = setup(null);
    const games = services.stored.game;
    const inProgress = freshSave(7, 'hard');
    games.saved = inProgress;
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-generate'));

    const dialog = await screen.findByTestId('replace-game-modal');
    expect(within(dialog).getByText('Start a new game?')).toBeVisible();
    expect(within(dialog).getByText('Your Hard game in progress will be lost.')).toBeVisible();

    await user.press(screen.getByTestId('confirm-modal-cancel'));

    expect(screen.queryByTestId('replace-game-modal')).toBeNull();
    expect(games.saved).toEqual(inProgress);
    expect(games.writeCount).toBe(0);
    expect(mockReplace).not.toHaveBeenCalled();

    await user.press(screen.getByTestId('custom-generate'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    expect(mockReplace.mock.calls).toEqual([[NEW_GAME]]);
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

  it('saves every change, so the values are still there after leaving the screen', async () => {
    const { services } = setup(null);
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-drawPileMin-increment'));
    await user.press(screen.getByTestId('custom-drawChance-increment'));
    await user.press(screen.getByTestId('custom-back'));
    await screen.unmount();
    await renderReadyCustom(services);

    expect(screen.getByTestId('custom-drawPileMin-value')).toHaveTextContent('55 cards');
    expect(screen.getByTestId('custom-drawChance-value')).toHaveTextContent('45%');
  });

  it('saves nothing when the screen is only opened and left', async () => {
    const { services } = setup(null);
    const customSettings = services.stored.customSettings;
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-back'));
    await screen.unmount();

    expect(customSettings.writeCount).toBe(0);
  });

  it('counts two taps that arrive before the screen renders again', async () => {
    const { services } = setup(null);
    const customSettings = services.stored.customSettings;
    await renderReadyCustom(services);
    const increment = screen.getByTestId('custom-drawPileMin-increment');

    await act(async () => {
      void fireEvent.press(increment);
      void fireEvent.press(increment);
    });

    expect(screen.getByTestId('custom-drawPileMin-value')).toHaveTextContent('60 cards');
    expect(customSettings.saved?.drawPileMin).toBe(60);
  });

  it('ignores steps until the saved values have loaded', async () => {
    const { services } = setup(null);
    const pending = deferred<CustomSettings>();
    jest.spyOn(services, 'loadCustomSettings').mockReturnValue(pending.promise);
    const user = await renderCustom(services);

    expect(screen.getByTestId('custom-drawPileMin-increment')).toBeDisabled();
    await user.press(screen.getByTestId('custom-drawPileMin-increment'));

    await act(async () => {
      pending.resolve({ ...DEFAULT_CUSTOM_SETTINGS, drawPileMin: 75 });
    });

    await waitFor(() =>
      expect(screen.getByTestId('custom-drawPileMin-value')).toHaveTextContent('75 cards'),
    );
  });
});

describe('Custom settings reset', () => {
  const changed: CustomSettings = {
    foundationSlots: 4,
    columns: 6,
    firstColumnFaceDown: 3,
    drawPileMin: 55,
    recycles: 2,
    mixing: 60,
    mixingTolerance: 20,
    minSolutionLength: 10,
    slack: 40,
    drawChance: 45,
    locks: 1,
    maxKeysPerLock: 3,
  };

  it('restores and saves all twelve starting values after Confirm', async () => {
    const { services } = setup(changed);
    const customSettings = services.stored.customSettings;
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-reset'));
    const dialog = await screen.findByTestId('reset-custom-modal');
    expect(within(dialog).getByText('Reset Custom game?')).toBeVisible();
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    expect(screen.queryByTestId('reset-custom-modal')).toBeNull();
    expect(customSettings.saved).toEqual(DEFAULT_CUSTOM_SETTINGS);
    expect(screen.getByTestId('custom-columns-value')).toHaveTextContent('5 columns');
    expect(screen.getByTestId('custom-reset')).toBeDisabled();
  });

  it('changes and saves nothing on Cancel', async () => {
    const { services } = setup(changed);
    const customSettings = services.stored.customSettings;
    const user = await renderReadyCustom(services);

    await user.press(screen.getByTestId('custom-reset'));
    await user.press(screen.getByTestId('confirm-modal-cancel'));

    expect(screen.queryByTestId('reset-custom-modal')).toBeNull();
    expect(customSettings.writeCount).toBe(0);
    expect(screen.getByTestId('custom-columns-value')).toHaveTextContent('6 columns');
  });

  it('is disabled at the starting values', async () => {
    const { services } = setup(null);

    await renderReadyCustom(services);

    expect(screen.getByTestId('custom-reset')).toBeDisabled();
  });

  it('clears the timeout message', async () => {
    const { services } = setup(changed);
    const user = await renderReadyCustom(services);
    await act(async () => newGame.current!.open({ mode: 'custom', settings: changed }));
    await failSearch(new CustomGenerationTimedOutError(0, null, 5000));

    await user.press(screen.getByTestId('custom-reset'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    expect(screen.queryByTestId('custom-error')).toBeNull();
  });
});

describe('Custom settings sections', () => {
  const MAIN = [
    'foundationSlots',
    'columns',
    'drawPileMin',
    'minSolutionLength',
    'slack',
    'mixing',
    'locks',
    'maxKeysPerLock',
    'drawChance',
  ];
  const FINISHING = ['firstColumnFaceDown', 'recycles', 'mixingTolerance'];

  it.each([
    ['en', 'Your level', 'Finishing touches'],
    ['de', 'Dein Level', 'Feinschliff'],
  ] as const)(
    'shows both headings and explains every setting (%s)',
    async (language, mainTitle, finishingTitle) => {
      const { services } = setup(null);
      const user = await renderReadyCustom(withUiLanguage(services, language));

      await user.press(screen.getByText(finishingTitle));

      const main = within(screen.getByTestId('custom-section-main'));
      expect(main.getByText(mainTitle)).toBeVisible();
      for (const key of MAIN) {
        expect(main.getByTestId(`custom-${key}-help`)).toBeVisible();
      }
      const finishing = within(screen.getByTestId('custom-section-finishing'));
      for (const key of FINISHING) {
        expect(finishing.getByTestId(`custom-${key}-help`)).toBeVisible();
      }
    },
  );

  it('opens with the finishing touches folded, and a tap on the heading unfolds and folds', async () => {
    const { services } = setup(null);
    const user = await renderReadyCustom(services);
    const heading = () => screen.getByTestId('custom-fold-finishing');
    expect(screen.queryByTestId('custom-recycles')).toBeNull();

    await user.press(heading());
    expect(screen.getByTestId('custom-recycles')).toBeVisible();

    await user.press(heading());
    expect(screen.queryByTestId('custom-recycles')).toBeNull();
  });

  it.each([
    ['en', 'changed'],
    ['de', 'geändert'],
  ] as const)(
    'marks the folded heading when a value in it is changed (%s)',
    async (language, text) => {
      const { services } = setup({ ...DEFAULT_CUSTOM_SETTINGS, recycles: 2 });
      const user = await renderReadyCustom(withUiLanguage(services, language));
      expect(screen.getByText(text)).toBeVisible();

      await user.press(screen.getByTestId('custom-fold-finishing'));

      expect(screen.queryByText(text)).toBeNull();
    },
  );

  it('does not mark the folded heading for a change in the other section', async () => {
    const { services } = setup({ ...DEFAULT_CUSTOM_SETTINGS, columns: 6 });

    await renderReadyCustom(services);

    expect(screen.queryByText('changed')).toBeNull();
  });

  it('greys out keys per lock until there is a lock, and keeps its value', async () => {
    const { services } = setup(null);
    const user = await renderReadyCustom(services);
    const increment = () => screen.getByTestId('custom-maxKeysPerLock-increment');
    expect(increment()).toBeDisabled();
    expect(screen.getByTestId('custom-maxKeysPerLock-value')).toHaveTextContent('2 keys');

    await user.press(screen.getByTestId('custom-locks-increment'));

    expect(increment()).toBeEnabled();
    expect(screen.getByTestId('custom-maxKeysPerLock-value')).toHaveTextContent('2 keys');
  });
});
