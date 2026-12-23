import { act, renderHook } from '@testing-library/react-native';
import { DEFAULT_APP_OPTIONS } from '@/presentation/options/app-options';
import { useSoundBanks } from '@/presentation/hooks/use-sound-banks';
import { soundBanksOf } from '@/presentation/sound/sound-banks';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { play: jest.fn(), preload: jest.fn(), setBanks: jest.fn() },
}));

const setBanks = soundPlayer.setBanks as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

describe('useSoundBanks', () => {
  it('gives the player the saved choices of the sound menu', async () => {
    const services = makeServices([]);
    const saved = { ...DEFAULT_APP_OPTIONS, soundWin: 'marimba' as const };
    await services.options.set(saved);

    await renderHook(() => useSoundBanks(), { wrapper: makeWrapper(services) });

    expect(setBanks).toHaveBeenLastCalledWith(soundBanksOf(saved));
  });

  it('follows a change', async () => {
    const services = makeServices([]);
    await renderHook(() => useSoundBanks(), { wrapper: makeWrapper(services) });
    expect(setBanks).toHaveBeenLastCalledWith(soundBanksOf(DEFAULT_APP_OPTIONS));

    await act(async () => {
      await services.options.set({ ...DEFAULT_APP_OPTIONS, soundDraw: 'marimba' });
    });

    expect(setBanks).toHaveBeenLastCalledWith(
      expect.objectContaining({ draw: 'marimba', place: 'classic' }),
    );
  });
});
