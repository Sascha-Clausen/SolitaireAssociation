import { render, screen, userEvent, within } from '@testing-library/react-native';
import OptionsRoute from '@/app/options';
import { DEFAULT_APP_OPTIONS } from '@/presentation/options/app-options';
import { DEFAULT_PLAYER_SETTINGS } from '@/application/player-settings/player-settings';
import type { AppServices } from '@/application/app-services';
import { haptics } from '@/presentation/haptics';
import { reportSoundError } from '@/presentation/sound/sound-errors';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { savedGame } from '@tests/support/fixtures/generation';
import { createValidLevel } from '@tests/support/fixtures/levels';
import { makeServices, makeWrapper, withUiLanguage } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => true);

jest.mock('expo-router', () => ({
  useIsFocused: () => true,
  router: {
    replace: (href: unknown) => mockReplace(href),
    back: () => mockBack(),
    canGoBack: () => mockCanGoBack(),
  },
}));

jest.mock('@/presentation/haptics', () => ({
  haptics: { select: jest.fn(), move: jest.fn(), success: jest.fn(), warning: jest.fn() },
}));

const allHaptics = [haptics.select, haptics.move, haptics.success, haptics.warning] as jest.Mock[];
const move = haptics.move as jest.Mock;

beforeEach(() => {
  allHaptics.forEach((haptic) => haptic.mockClear());
  mockReplace.mockClear();
  mockBack.mockClear();
});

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

describe('Options screen', () => {
  it('shows the sections and every current value', async () => {
    const services = makeServices([]);
    await services.options.set({ ...DEFAULT_APP_OPTIONS, branchLimit: 4 });
    await renderOptions(services);

    expect(screen.getByText('Advanced settings')).toBeVisible();
    expect(screen.getByText('Generation')).toBeVisible();
    expect(screen.getByText('Gameplay')).toBeVisible();
    expect(screen.getByText('Drag')).toBeVisible();
    expect(screen.getByText('Motion')).toBeVisible();
    expect(screen.queryByText('Board')).toBeNull();
    expect(screen.getByTestId('option-joinAnimation-value')).toHaveTextContent('Dip and pop');
    expect(screen.getByTestId('option-quickPlayTimeLimitMs-value')).toHaveTextContent('3.0 s');
    expect(screen.getByTestId('option-branchLimit-value')).toHaveTextContent('4 branches');
    expect(screen.getByTestId('option-undoMode-value')).toHaveTextContent(
      'Charge (move stays spent)',
    );
    expect(screen.getByTestId('option-dragGhostScale-value')).toHaveTextContent('105%');
  });

  it('shows the latest sound failure, so a player can report it', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await renderOptions();
    expect(screen.getByTestId('options-sound-error')).toHaveTextContent('Last sound error: none');
    await screen.unmount();

    reportSoundError('place', new Error('Source error'));
    await renderOptions();

    expect(screen.getByTestId('options-sound-error')).toHaveTextContent(
      'Last sound error: place: Source error',
    );
    warn.mockRestore();
  });

  it('applies a step at once to the running options', async () => {
    const { user, services } = await renderOptions();

    await user.press(screen.getByTestId('option-candidateLimit-increment'));
    await user.press(screen.getByTestId('option-customTimeLimitMs-decrement'));

    expect(screen.getByTestId('option-candidateLimit-value')).toHaveTextContent('11 levels');
    expect(screen.getByTestId('option-customTimeLimitMs-value')).toHaveTextContent('4 s');
    expect(services.options.get()).toMatchObject({ candidateLimit: 11, customTimeLimitMs: 4000 });
  });

  it('steps a choice through its list and disables the stepper at its end', async () => {
    const { user, services } = await renderOptions();
    expect(screen.getByTestId('option-undoMode-decrement')).toBeDisabled();

    await user.press(screen.getByTestId('option-undoMode-increment'));

    expect(screen.getByTestId('option-undoMode-value')).toHaveTextContent(
      'Refund (move comes back)',
    );
    expect(screen.getByTestId('option-undoMode-increment')).toBeDisabled();
    expect(services.options.get().undoMode).toBe('refund');
  });

  it('makes a wrong association free from the Gameplay section', async () => {
    const { user, services } = await renderOptions();
    expect(screen.getByTestId('option-associationCost-value')).toHaveTextContent('Costs 1 move');

    await user.press(screen.getByTestId('option-associationCost-increment'));

    expect(screen.getByTestId('option-associationCost-value')).toHaveTextContent('Free');
    expect(services.options.get().associationCost).toBe('free');
  });

  describe('the vibration strength row', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('steps up to Medium and previews it with the move haptic', async () => {
      const { user, services } = await renderOptions();

      await user.press(screen.getByTestId('option-hapticStrength-increment'));

      expect(screen.getByTestId('option-hapticStrength-value')).toHaveTextContent('Medium');
      expect(services.options.get().hapticStrength).toBe('medium');
      expect(move.mock.calls).toEqual([['medium']]);
    });

    it('steps down to Off, which the preview gets too, and stops there', async () => {
      const { user, services } = await renderOptions();

      await user.press(screen.getByTestId('option-hapticStrength-decrement'));

      expect(screen.getByTestId('option-hapticStrength-value')).toHaveTextContent('Off');
      expect(screen.getByTestId('option-hapticStrength-decrement')).toBeDisabled();
      expect(services.options.get().hapticStrength).toBe('off');
      expect(move.mock.calls).toEqual([['off']]);
    });

    it('keeps the tap sound', async () => {
      const play = jest.spyOn(soundPlayer, 'play').mockImplementation(() => undefined);
      const { user } = await renderOptions();

      await user.press(screen.getByTestId('option-hapticStrength-increment'));

      expect(play.mock.calls).toEqual([['tap']]);
    });

    it('previews while Sound is off', async () => {
      const services = makeServices([]);
      await services.playerSettings.set({ ...DEFAULT_PLAYER_SETTINGS, soundEnabled: false });
      const { user } = await renderOptions(services);

      await user.press(screen.getByTestId('option-hapticStrength-increment'));

      expect(move.mock.calls).toEqual([['medium']]);
    });

    it('gives no preview on another row', async () => {
      const { user } = await renderOptions();

      await user.press(screen.getByTestId('option-joinAnimation-increment'));

      allHaptics.forEach((haptic) => expect(haptic).not.toHaveBeenCalled());
    });

    it('goes back to Light on Reset, without a preview', async () => {
      const services = makeServices([]);
      await services.options.set({ ...DEFAULT_APP_OPTIONS, hapticStrength: 'off' });
      const { user } = await renderOptions(services);

      await user.press(screen.getByTestId('options-reset'));
      await user.press(screen.getByTestId('confirm-modal-confirm'));

      expect(screen.getByTestId('option-hapticStrength-value')).toHaveTextContent('Light');
      expect(services.options.get().hapticStrength).toBe('light');
      allHaptics.forEach((haptic) => expect(haptic).not.toHaveBeenCalled());
    });
  });

  it('switches one sound to Marimba in the Sound section, and Reset returns it', async () => {
    const { user, services } = await renderOptions();
    expect(screen.getByText('Sound')).toBeVisible();
    expect(screen.getByTestId('option-placeSound-value')).toHaveTextContent('Duo');

    await user.press(screen.getByTestId('option-placeSound-decrement'));

    expect(screen.getByTestId('option-placeSound-value')).toHaveTextContent('Marimba');
    expect(screen.getByTestId('option-drawSound-value')).toHaveTextContent('Classic');
    expect(services.options.get()).toEqual({ ...DEFAULT_APP_OPTIONS, placeSound: 'marimba' });

    await user.press(screen.getByTestId('options-reset'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    expect(screen.getByTestId('option-placeSound-value')).toHaveTextContent('Duo');
    expect(services.options.get().placeSound).toBe('mix');
  });

  describe('the preview of a sound row', () => {
    /** Records each cue with the bank it would play from. */
    function recordSounds() {
      let place: string = 'mix';
      const played: string[] = [];
      jest.spyOn(soundPlayer, 'setBanks').mockImplementation((next) => {
        place = next.place;
      });
      jest.spyOn(soundPlayer, 'play').mockImplementation((cue) => {
        played.push(cue === 'place' ? `place:${place}` : cue);
      });
      return played;
    }

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('plays the newly chosen sound, in place of the tap', async () => {
      const played = recordSounds();
      const { user } = await renderOptions();

      await user.press(screen.getByTestId('option-placeSound-decrement'));
      expect(played).toEqual(['place:marimba']);

      await user.press(screen.getByTestId('option-placeSound-increment'));
      expect(played).toEqual(['place:marimba', 'place:mix']);

      await user.press(screen.getByTestId('option-placeSound-increment'));
      expect(played).toEqual(['place:marimba', 'place:mix', 'place:kalimba']);
      expect(screen.getByTestId('option-placeSound-value')).toHaveTextContent('Kalimba');
      expect(screen.getByTestId('option-placeSound-increment')).toBeDisabled();
    });

    it('plays the Foundation sound when it switches between Chord and Hop', async () => {
      const played = recordSounds();
      const { user, services } = await renderOptions();
      expect(screen.getByTestId('option-foundationSound-value')).toHaveTextContent('Hop');

      await user.press(screen.getByTestId('option-foundationSound-decrement'));

      expect(played).toEqual(['foundation']);
      expect(screen.getByTestId('option-foundationSound-value')).toHaveTextContent('Chord');
      expect(services.options.get().foundationSound).toBe('chord');
    });

    it('leaves the tap on every other row', async () => {
      const played = recordSounds();
      const { user } = await renderOptions();

      await user.press(screen.getByTestId('option-undoMode-increment'));

      expect(played).toEqual(['tap']);
    });

    it('plays nothing while Sound is off, and still switches', async () => {
      const played = recordSounds();
      const services = makeServices([]);
      await services.playerSettings.set({ ...DEFAULT_PLAYER_SETTINGS, soundEnabled: false });
      const { user } = await renderOptions(services);

      await user.press(screen.getByTestId('option-placeSound-decrement'));

      expect(played).toEqual([]);
      expect(services.options.get().placeSound).toBe('marimba');
    });
  });

  it('resets every option to its default after confirming', async () => {
    const services = makeServices([]);
    await services.options.set({ ...DEFAULT_APP_OPTIONS, undoDepth: 9, dragMinDistance: 20 });
    const { user } = await renderOptions(services);

    await user.press(screen.getByTestId('options-reset'));
    const dialog = await screen.findByTestId('reset-options-modal');
    expect(within(dialog).getByText('Reset advanced settings?')).toBeVisible();
    await user.press(screen.getByTestId('confirm-modal-cancel'));
    expect(services.options.get().undoDepth).toBe(9);

    await user.press(screen.getByTestId('options-reset'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    expect(services.options.get()).toEqual(DEFAULT_APP_OPTIONS);
    expect(screen.getByTestId('option-undoDepth-value')).toHaveTextContent('50 moves');
  });

  it('goes back, or to the start screen without history', async () => {
    const { user } = await renderOptions();

    await user.press(screen.getByTestId('options-back'));
    expect(mockBack).toHaveBeenCalledTimes(1);

    mockCanGoBack.mockReturnValueOnce(false);
    await user.press(screen.getByTestId('options-back'));
    expect(mockReplace).toHaveBeenCalledWith('/');
  });
});

describe('Options screen: player settings', () => {
  it('starts Generation with Word bank and Drag with Drag help, and has no Sound switch', async () => {
    await renderOptions();

    const ids = screen
      .getAllByTestId(
        /^(options-word-bank|option-quickPlayTimeLimitMs-value|options-drag-help-switch|option-dragMinDistance-value)$/,
      )
      .map((item) => item.props.testID);
    expect(ids).toEqual([
      'options-word-bank',
      'option-quickPlayTimeLimitMs-value',
      'options-drag-help-switch',
      'option-dragMinDistance-value',
    ]);
    expect(within(screen.getByTestId('options-word-bank')).getByText('Word bank')).toBeVisible();
    expect(screen.getByText('Drag help')).toBeVisible();
    expect(screen.queryByTestId('settings-sound')).toBeNull();
  });

  it('turns Drag help off and on', async () => {
    const { user, services } = await renderOptions();
    const dragHelp = () => screen.getByTestId('options-drag-help-switch');
    expect(within(dragHelp()).getByText('On')).toBeVisible();

    await user.press(dragHelp());
    expect(services.playerSettings.get().dragHelpEnabled).toBe(false);
    expect(within(dragHelp()).getByText('Off')).toBeVisible();

    await user.press(dragHelp());
    expect(services.playerSettings.get().dragHelpEnabled).toBe(true);
  });

  it('shows only the word banks of the language, the one in use marked', async () => {
    await renderOptions(await withUiLanguage(makeServices([]), 'de'));

    expect(
      within(screen.getByTestId('options-word-bank-german-huge')).getByText('✓ Deutsch (riesig)'),
    ).toBeVisible();
    expect(screen.getByTestId('options-word-bank-german')).toBeOnTheScreen();
    expect(screen.queryByTestId('options-word-bank-english')).toBeNull();
  });

  it('changes the word bank, shows the notice while it differs and leaves the saved game alone', async () => {
    const level = createValidLevel();
    const services = makeServices([level]);
    const { user } = await renderOptions(services);

    await user.press(screen.getByTestId('options-word-bank-english'));
    expect(screen.queryByTestId('options-word-bank-notice')).toBeNull();

    await user.press(screen.getByTestId('options-word-bank-english-huge'));
    expect(services.playerSettings.get().wordBank).toBe('english-huge');
    expect(screen.getByText('✓ English (huge)')).toBeVisible();
    expect(screen.getByTestId('options-word-bank-notice')).toBeVisible();
    expect(services.stored.game.saved).toEqual(savedGame(level));
    expect(services.stored.game.writeCount).toBe(0);

    await user.press(screen.getByTestId('options-word-bank-english'));
    expect(screen.queryByTestId('options-word-bank-notice')).toBeNull();
  });

  it('resets Drag help and the word bank too, and leaves the other settings and the game alone', async () => {
    const level = createValidLevel();
    const services = makeServices([level]);
    const kept = {
      soundEnabled: false,
      language: 'en',
      themeId: 'classic-felt',
    } as const;
    await services.playerSettings.set({
      ...kept,
      dragHelpEnabled: false,
      wordBank: 'english',
    });
    const { user } = await renderOptions(services);
    await user.press(screen.getByTestId('option-candidateLimit-increment'));

    await user.press(screen.getByTestId('options-reset'));
    await user.press(screen.getByTestId('confirm-modal-confirm'));

    expect(services.options.get()).toEqual(DEFAULT_APP_OPTIONS);
    expect(services.playerSettings.get()).toEqual({
      ...kept,
      dragHelpEnabled: true,
      wordBank: 'english-huge',
    });
    expect(services.stored.game.saved).toEqual(savedGame(level));
    expect(services.stored.game.writeCount).toBe(0);
  });
});

describe('Advanced settings in a build without __DEV__', () => {
  const globals = globalThis as unknown as { __DEV__: boolean };

  afterEach(() => {
    globals.__DEV__ = true;
  });

  it('shows the screen, and a step works', async () => {
    globals.__DEV__ = false;
    const { user, services } = await renderOptions();

    await user.press(screen.getByTestId('option-candidateLimit-increment'));

    expect(services.options.get().candidateLimit).toBe(11);
  });
});

describe('Advanced settings in German', () => {
  it('shows the title, intro, reset dialog and last sound error in German', async () => {
    const { user } = await renderOptions(await withUiLanguage(makeServices([]), 'de'));

    expect(screen.getByText('Erweiterte Einstellungen')).toBeVisible();
    expect(
      screen.getByText(
        'Feineinstellungen für das Spiel. Änderungen gelten sofort und bleiben nach einem Neustart erhalten.',
      ),
    ).toBeVisible();
    // The error text is technical and stays as reported; only the label and "none" are translated.
    expect(screen.getByTestId('options-sound-error')).toHaveTextContent(/^Letzter Tonfehler: /);

    await user.press(screen.getByTestId('options-reset'));

    const dialog = await screen.findByTestId('reset-options-modal');
    expect(within(dialog).getByText('Erweiterte Einstellungen zurücksetzen?')).toBeVisible();
    expect(
      within(dialog).getByText(
        'Alle erweiterten Einstellungen erhalten wieder ihren Standardwert. Deine anderen Einstellungen bleiben, wie sie sind.',
      ),
    ).toBeVisible();
    expect(within(dialog).getByText('Zurücksetzen')).toBeVisible();
    expect(within(dialog).getByText('Abbrechen')).toBeVisible();
  });
});
