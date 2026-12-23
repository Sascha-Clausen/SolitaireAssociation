import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { CustomGenerationTimedOutError } from '@/application/errors';
import CustomRoute from '@/app/custom';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const mockReplace = jest.fn();

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { play: jest.fn(), preload: jest.fn() },
  configureAudio: jest.fn(),
}));

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    router: {
      push: jest.fn(),
      replace: (href: unknown) => mockReplace(href),
      back: jest.fn(),
      canGoBack: () => true,
    },
    Redirect: () => null,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

const play = soundPlayer.play as jest.Mock;

beforeEach(() => {
  play.mockClear();
  mockReplace.mockClear();
});

/** Only the deal cues: button taps play other cues and must not affect these tests. */
function dealCalls() {
  return play.mock.calls.filter(([cue]) => cue === 'deal');
}

describe('Custom settings deal sound', () => {
  it('plays deal once when a new Custom level is ready', async () => {
    const services = makeServices([], null);
    const Wrapper = makeWrapper(services);
    const user = userEvent.setup();
    await render(
      <TestSafeArea>
        <Wrapper>
          <CustomRoute />
        </Wrapper>
      </TestSafeArea>,
    );
    await waitFor(() => expect(screen.getByTestId('custom-generate')).toBeEnabled());

    await user.press(screen.getByTestId('custom-generate'));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(1));
    expect(dealCalls()).toHaveLength(1);
  });

  it('plays no deal when the Custom search fails', async () => {
    const services = makeServices([], null);
    jest
      .spyOn(services, 'createCustomGame')
      .mockRejectedValueOnce(new CustomGenerationTimedOutError(0, null, 5000));
    const Wrapper = makeWrapper(services);
    const user = userEvent.setup();
    await render(
      <TestSafeArea>
        <Wrapper>
          <CustomRoute />
        </Wrapper>
      </TestSafeArea>,
    );
    await waitFor(() => expect(screen.getByTestId('custom-generate')).toBeEnabled());

    await user.press(screen.getByTestId('custom-generate'));

    await screen.findByTestId('custom-error');
    expect(mockReplace).not.toHaveBeenCalled();
    expect(dealCalls()).toHaveLength(0);
  });
});
