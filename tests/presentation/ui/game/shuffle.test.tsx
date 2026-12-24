import { act, render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
import { router } from 'expo-router';
import { LevelGenerationFailedError } from '@/application/errors';
import type { CreateGeneratedGameResult } from '@/application/use-cases/create-generated-game';
import { GameScreen } from '@/presentation/screens/game-screen';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { play: jest.fn(), preload: jest.fn() },
  configureAudio: jest.fn(),
}));

jest.setTimeout(20000);

const play = soundPlayer.play as jest.Mock;
const dealCues = () => play.mock.calls.filter(([cue]) => cue === 'deal');

async function renderNewGame(search?: () => Promise<CreateGeneratedGameResult>) {
  const services = makeServices([]);
  if (search) {
    jest.spyOn(services, 'createGeneratedGame').mockImplementation(search);
  }
  const user = userEvent.setup();
  const onStartFailed = jest.fn();
  const onExit = jest.fn();
  const onStartCancelled = jest.fn();
  const Wrapper = makeWrapper(services);
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen
          levelId={null}
          request={{ mode: 'medium' }}
          onExit={onExit}
          onStartCancelled={onStartCancelled}
          onStartFailed={onStartFailed}
        />
      </Wrapper>
    </TestSafeArea>,
  );
  return { user, services, onStartFailed, onExit, onStartCancelled };
}

/** The Android back handlers the screen holds now, newest last. */
const backHandlers: (() => boolean | null | undefined)[] = [];
/** Whether the screen takes the Android back button, instead of leaving it to the navigator. */
const takesBack = () => backHandlers.some((handler) => handler() === true);

beforeEach(() => {
  play.mockClear();
  backHandlers.length = 0;
  // No navigator is mounted here; the real router throws without one.
  jest.spyOn(router, 'canGoBack').mockReturnValue(true);
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((
    _event: string,
    handler: () => boolean,
  ) => {
    backHandlers.push(handler);
    return { remove: () => backHandlers.splice(backHandlers.indexOf(handler), 1) };
  }) as never);
});

describe('GameScreen shuffle', () => {
  it('shows the empty table with the deck at once, without a moves badge', async () => {
    await renderNewGame(() => new Promise(() => undefined));

    expect(screen.getByTestId('shuffle-layer')).toBeTruthy();
    expect(screen.getByText('Dealing a new level…')).toBeTruthy();
    expect(within(screen.getByTestId('game-status-pill')).getByText(/Medium/)).toBeTruthy();
    expect(screen.getByTestId('moves-pill')).toHaveStyle({ opacity: 0 });
    expect(screen.queryAllByTestId(/^tableau-card-/)).toHaveLength(0);
    expect(screen.getAllByTestId(/^tableau-column-/)).toHaveLength(5);
    expect(within(screen.getByTestId('game-action-bar')).getByTestId('undo-button')).toBeDisabled();
    expect(screen.getByTestId('game-menu-button')).toBeDisabled();
    expect(dealCues()).toHaveLength(0);
  });

  it('shuffles until the level is found and loaded, then deals once with one Deal sound', async () => {
    await renderNewGame();
    expect(screen.getByTestId('shuffle-layer')).toBeTruthy();

    expect(await screen.findByTestId('deal-layer')).toBeTruthy();

    expect(screen.queryByTestId('shuffle-layer')).toBeNull();
    expect(screen.getByTestId('deal-deck')).toBeTruthy();
    expect(screen.queryAllByTestId(/^tableau-card-/).length).toBeGreaterThan(0);
    expect(dealCues()).toHaveLength(1);
    // Past the time cap the deal is over, and it never plays again.
    await waitFor(() => expect(screen.queryByTestId('deal-layer')).toBeNull(), { timeout: 4000 });
    await act(async () => undefined);
    expect(dealCues()).toHaveLength(1);
  });

  it('leaves once on Back, and then leaves the back button to the navigator', async () => {
    const { user, onStartCancelled } = await renderNewGame(() => new Promise(() => undefined));
    expect(backHandlers).toHaveLength(1);

    await act(async () => backHandlers[0]());
    await user.press(screen.getByTestId('game-back-button'));

    expect(onStartCancelled).toHaveBeenCalledTimes(1);
    expect(takesBack()).toBe(false);
  });

  it('does not leave a second time on Back after a failure', async () => {
    const { user, onStartFailed, onStartCancelled } = await renderNewGame(() =>
      Promise.reject(new LevelGenerationFailedError('medium', 'NO_COMPATIBLE_CATEGORIES')),
    );
    await waitFor(() => expect(onStartFailed).toHaveBeenCalledTimes(1));

    await user.press(screen.getByTestId('game-back-button'));

    expect(onStartCancelled).not.toHaveBeenCalled();
    expect(takesBack()).toBe(false);
  });

  it('only reports a search that fails', async () => {
    const failure = new LevelGenerationFailedError('medium', 'NO_COMPATIBLE_CATEGORIES');
    const { onStartFailed, onExit } = await renderNewGame(() => Promise.reject(failure));

    await waitFor(() => expect(onStartFailed).toHaveBeenCalledWith(failure));

    expect(onStartFailed).toHaveBeenCalledTimes(1);
    expect(onExit).not.toHaveBeenCalled();
    expect(dealCues()).toHaveLength(0);
  });
});
