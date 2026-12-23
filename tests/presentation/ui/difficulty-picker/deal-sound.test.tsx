import { render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import { LevelGenerationFailedError } from '@/application/errors';
import HomeRoute from '@/app/index';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const mockPush = jest.fn();

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { play: jest.fn(), preload: jest.fn() },
  configureAudio: jest.fn(),
}));

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    router: {
      push: (href: unknown) => mockPush(href),
      replace: jest.fn(),
    },
    useFocusEffect: (effect: () => void) => {
      useEffect(effect, [effect]);
    },
  };
});

const play = soundPlayer.play as jest.Mock;

beforeEach(() => {
  play.mockClear();
  mockPush.mockClear();
});

/** Only the deal cues: button taps play other cues and must not affect these tests. */
function dealCalls() {
  return play.mock.calls.filter(([cue]) => cue === 'deal');
}

describe('Difficulty picker deal sound', () => {
  it('plays deal once when a new level is ready from the start screen', async () => {
    const services = makeServices([], null);
    const generate = jest.fn(services.createGeneratedGame);
    const Wrapper = makeWrapper({ ...services, createGeneratedGame: generate });
    const user = userEvent.setup();
    await render(
      <TestSafeArea>
        <Wrapper>
          <HomeRoute />
        </Wrapper>
      </TestSafeArea>,
    );
    await waitFor(() => expect(screen.getByTestId('difficulty-easy')).toBeEnabled());

    await user.press(screen.getByTestId('difficulty-easy'));

    await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
    expect(generate).toHaveBeenCalledWith('easy', expect.any(AbortSignal));
    expect(dealCalls()).toHaveLength(1);
  });

  it('plays no deal when the level cannot be generated', async () => {
    const services = makeServices([], null);
    const generate = jest.fn(services.createGeneratedGame);
    generate.mockRejectedValueOnce(
      new LevelGenerationFailedError('hard', 'NO_COMPATIBLE_CATEGORIES'),
    );
    const Wrapper = makeWrapper({ ...services, createGeneratedGame: generate });
    const user = userEvent.setup();
    await render(
      <TestSafeArea>
        <Wrapper>
          <HomeRoute />
        </Wrapper>
      </TestSafeArea>,
    );
    await waitFor(() => expect(screen.getByTestId('difficulty-hard')).toBeEnabled());

    await user.press(screen.getByTestId('difficulty-hard'));

    const errorBox = await screen.findByTestId('picker-error');
    expect(within(errorBox).getByText('Could not generate the Hard level.')).toBeVisible();
    expect(mockPush).not.toHaveBeenCalled();
    expect(dealCalls()).toHaveLength(0);
  });
});
