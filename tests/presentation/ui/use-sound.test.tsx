import { act, renderHook } from '@testing-library/react-native';
import { useSound } from '@/presentation/hooks/use-sound';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { play: jest.fn(), preload: jest.fn() },
}));

beforeEach(() => {
  jest.clearAllMocks();
});

describe('useSound', () => {
  it('plays the cue while Sound is on (the default)', async () => {
    const services = makeServices([]);
    const { result } = await renderHook(() => useSound(), {
      wrapper: makeWrapper(services),
    });

    result.current('tap');

    expect(soundPlayer.play).toHaveBeenCalledWith('tap');
  });

  it('plays nothing once Sound is switched off, and resumes when it is switched on', async () => {
    const services = makeServices([]);
    const { result } = await renderHook(() => useSound(), {
      wrapper: makeWrapper(services),
    });

    await act(async () => {
      await services.playerSettings.set({
        soundEnabled: false,
        boardStyle: 'auto',
        dragHelpEnabled: true,
        language: 'en',
        wordBank: 'english',
        themeId: null,
      });
    });
    result.current('win');

    expect(soundPlayer.play).not.toHaveBeenCalled();

    await act(async () => {
      await services.playerSettings.set({
        soundEnabled: true,
        boardStyle: 'auto',
        dragHelpEnabled: true,
        language: 'en',
        wordBank: 'english',
        themeId: null,
      });
    });
    result.current('win');

    expect(soundPlayer.play).toHaveBeenCalledWith('win');
  });
});
