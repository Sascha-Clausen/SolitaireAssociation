import { SOUND_FILES } from '@/presentation/sound/sound-cues';

// The player cache is module state, so each test loads a fresh sound-player and expo-audio mock.
function loadPlayer() {
  let player!: typeof import('@/presentation/sound/sound-player');
  let audio!: typeof import('expo-audio');
  jest.isolateModules(() => {
    player = require('@/presentation/sound/sound-player');
    audio = require('expo-audio');
  });
  return { player, audio };
}

// Lets pending promise callbacks (seekTo, setAudioModeAsync) run.
const flush = () => new Promise((resolve) => setImmediate(resolve));

describe('configureAudio', () => {
  it('sets the audio mode once: silent switch muted, mixed with other audio, no background play', () => {
    const { player, audio } = loadPlayer();

    player.configureAudio();

    expect(audio.setAudioModeAsync).toHaveBeenCalledTimes(1);
    expect(audio.setAudioModeAsync).toHaveBeenCalledWith({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
      shouldPlayInBackground: false,
    });
  });

  it('swallows a rejected audio mode promise', async () => {
    const { player, audio } = loadPlayer();
    (audio.setAudioModeAsync as jest.Mock).mockRejectedValueOnce(new Error('no audio session'));

    expect(() => player.configureAudio()).not.toThrow();
    await flush();
  });
});

describe('soundPlayer', () => {
  it('creates no player until preload or the first play', () => {
    const { player, audio } = loadPlayer();

    expect(audio.createAudioPlayer).not.toHaveBeenCalled();

    player.soundPlayer.preload();

    expect(audio.createAudioPlayer).toHaveBeenCalledTimes(1);
    expect(audio.createAudioPlayer).toHaveBeenCalledWith(SOUND_FILES.draw);
  });

  it('creates a player on the first play when not preloaded', () => {
    const { player, audio } = loadPlayer();

    player.soundPlayer.play('tap');

    expect(audio.createAudioPlayer).toHaveBeenCalledTimes(1);
  });

  it('shares one player between cues that use the same file', () => {
    const { player, audio } = loadPlayer();

    player.soundPlayer.play('draw');
    player.soundPlayer.play('tap');

    expect(audio.createAudioPlayer).toHaveBeenCalledTimes(1);
  });

  it('rewinds the cue player and then plays it', async () => {
    const { player, audio } = loadPlayer();

    player.soundPlayer.play('win');
    await flush();

    const created = (audio.createAudioPlayer as jest.Mock).mock.results[0].value;
    expect(created.seekTo).toHaveBeenCalledWith(0);
    expect(created.play).toHaveBeenCalledTimes(1);
  });

  it('plays the same player again on a repeated cue without creating a new one', async () => {
    const { player, audio } = loadPlayer();

    player.soundPlayer.play('select');
    player.soundPlayer.play('select');
    await flush();

    expect(audio.createAudioPlayer).toHaveBeenCalledTimes(1);
    const created = (audio.createAudioPlayer as jest.Mock).mock.results[0].value;
    expect(created.play).toHaveBeenCalledTimes(2);
  });

  it('does not throw when creating the player fails', () => {
    const { player, audio } = loadPlayer();
    (audio.createAudioPlayer as jest.Mock).mockImplementationOnce(() => {
      throw new Error('native module missing');
    });

    expect(() => player.soundPlayer.play('tap')).not.toThrow();
  });

  it('does not throw when play fails', () => {
    const { player, audio } = loadPlayer();
    (audio.createAudioPlayer as jest.Mock).mockImplementationOnce(() => ({
      play: jest.fn(() => {
        throw new Error('playback failed');
      }),
      pause: jest.fn(),
      seekTo: jest.fn(async () => undefined),
      remove: jest.fn(),
    }));

    expect(() => player.soundPlayer.play('tap')).not.toThrow();
  });

  it('does not throw when seekTo rejects', async () => {
    const { player, audio } = loadPlayer();
    (audio.createAudioPlayer as jest.Mock).mockImplementationOnce(() => ({
      play: jest.fn(),
      pause: jest.fn(),
      seekTo: jest.fn(async () => {
        throw new Error('seek failed');
      }),
      remove: jest.fn(),
    }));

    expect(() => player.soundPlayer.play('tap')).not.toThrow();
    await flush();
  });
});

describe('soundPlayer with a silenced cue', () => {
  // A table where `draw` is silenced (null) and every other cue keeps the shared sample.
  function mockSilencedDraw() {
    const actual = jest.requireActual<typeof import('@/presentation/sound/sound-cues')>(
      '@/presentation/sound/sound-cues',
    );
    const sample = actual.SOUND_FILES.tap;
    jest.doMock('@/presentation/sound/sound-cues', () => ({
      ...actual,
      SOUND_FILES: { ...actual.SOUND_FILES, draw: null },
    }));
    return sample;
  }

  afterEach(() => {
    jest.dontMock('@/presentation/sound/sound-cues');
  });

  it('plays nothing and creates no player for a cue whose file is null', () => {
    mockSilencedDraw();
    const { player, audio } = loadPlayer();

    player.soundPlayer.play('draw');

    expect(audio.createAudioPlayer).not.toHaveBeenCalled();
  });

  it('still plays the other cues when one cue is silenced', async () => {
    const sample = mockSilencedDraw();
    const { player, audio } = loadPlayer();

    player.soundPlayer.play('draw');
    player.soundPlayer.play('tap');
    await flush();

    expect(audio.createAudioPlayer).toHaveBeenCalledTimes(1);
    expect(audio.createAudioPlayer).toHaveBeenCalledWith(sample);
    const created = (audio.createAudioPlayer as jest.Mock).mock.results[0].value;
    expect(created.play).toHaveBeenCalledTimes(1);
  });

  it('preloads only the non-null sources', () => {
    const sample = mockSilencedDraw();
    const { player, audio } = loadPlayer();

    player.soundPlayer.preload();

    expect(audio.createAudioPlayer).toHaveBeenCalledTimes(1);
    expect(audio.createAudioPlayer).toHaveBeenCalledWith(sample);
  });
});
