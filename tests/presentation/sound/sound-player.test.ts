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

// The failure tests report on purpose; keep their warnings out of the output.
beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.restoreAllMocks();
});

describe('configureAudio', () => {
  it('sets the audio mode once: plays in silent mode, mixed with other audio, no background play', () => {
    const { player, audio } = loadPlayer();

    player.configureAudio();

    expect(audio.setAudioModeAsync).toHaveBeenCalledTimes(1);
    expect(audio.setAudioModeAsync).toHaveBeenCalledWith({
      playsInSilentMode: true,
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
    expect(audio.createAudioPlayer).toHaveBeenCalledWith(SOUND_FILES.draw, { downloadFirst: true });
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

    player.soundPlayer.play('place');
    player.soundPlayer.play('place');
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
      replace: jest.fn(),
      addListener: jest.fn(),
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
      replace: jest.fn(),
      addListener: jest.fn(),
      remove: jest.fn(),
    }));

    expect(() => player.soundPlayer.play('tap')).not.toThrow();
    await flush();
  });
});

describe('soundPlayer after a playback error', () => {
  // Plays `place` once, then reports a status the way the native player does.
  async function playThenReport(error: string | null) {
    const { player, audio } = loadPlayer();
    player.soundPlayer.play('place');
    await flush();
    const created = (audio.createAudioPlayer as jest.Mock).mock.results[0].value;
    const [event, listener] = created.addListener.mock.calls[0];
    expect(event).toBe('playbackStatusUpdate');
    listener({ error });
    return { player, created };
  }

  it('reloads the sound at its next play, because a failed player never recovers alone', async () => {
    const { player, created } = await playThenReport('Source error');
    expect(created.replace).not.toHaveBeenCalled();

    player.soundPlayer.play('place');

    expect(created.replace).toHaveBeenCalledTimes(1);
    expect(created.replace).toHaveBeenCalledWith(SOUND_FILES.place);
    expect(created.play).toHaveBeenCalledTimes(2);
    expect(created.replace.mock.invocationCallOrder[0]).toBeLessThan(
      created.play.mock.invocationCallOrder[1],
    );
  });

  it('reloads once per error', async () => {
    const { player, created } = await playThenReport('Source error');

    player.soundPlayer.play('place');
    player.soundPlayer.play('place');

    expect(created.replace).toHaveBeenCalledTimes(1);
    expect(created.play).toHaveBeenCalledTimes(3);
  });

  it('does not reload after a status without an error', async () => {
    const { player, created } = await playThenReport(null);

    player.soundPlayer.play('place');

    expect(created.replace).not.toHaveBeenCalled();
  });

  it('logs the error in a development build', async () => {
    await playThenReport('Source error');

    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('place'), 'Source error');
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
    expect(audio.createAudioPlayer).toHaveBeenCalledWith(sample, { downloadFirst: true });
    const created = (audio.createAudioPlayer as jest.Mock).mock.results[0].value;
    expect(created.play).toHaveBeenCalledTimes(1);
  });

  it('preloads only the non-null sources', () => {
    const sample = mockSilencedDraw();
    const { player, audio } = loadPlayer();

    player.soundPlayer.preload();

    expect(audio.createAudioPlayer).toHaveBeenCalledTimes(1);
    expect(audio.createAudioPlayer).toHaveBeenCalledWith(sample, { downloadFirst: true });
  });
});
