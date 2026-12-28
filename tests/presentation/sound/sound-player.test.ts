import type { AudioSource } from 'expo-audio';
import { Platform } from 'react-native';
import {
  DEFAULT_PRESENTATION_OPTIONS,
  type SoundBank,
} from '@/presentation/options/presentation-options';
import {
  PLACE_KALIMBA_FILE,
  SOUND_BANKS,
  type SoundChoices,
} from '@/presentation/sound/sound-banks';
import { BANK_CUES, SOUND_CUES, type BankCue } from '@/presentation/sound/sound-cues';

const PLAYER_OPTIONS = { downloadFirst: true, keepAudioSessionActive: true };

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
    expect(audio.createAudioPlayer).toHaveBeenCalledWith(SOUND_BANKS.classic.draw, PLAYER_OPTIONS);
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

describe('soundPlayer repeating a sound', () => {
  const LENGTH = 1.1;

  /**
   * A player with the timing of the native one: `play()` runs at once and stays silent at the end
   * of the file. `seekTo()` runs later on iOS and in order with `play()` on Android. As in AVPlayer,
   * a newer seek ends the one before it at once, without moving the player.
   */
  function loadNative(os: 'ios' | 'android') {
    jest.replaceProperty(Platform, 'OS', os);
    const { player, audio } = loadPlayer();
    const heard = jest.fn();
    let report: (status: object) => void = () => undefined;
    let cancelSeek: () => void = () => undefined;
    const native = {
      currentTime: 0,
      playing: false,
      play: jest.fn(() => {
        if (native.currentTime < LENGTH) {
          native.playing = true;
          heard();
        }
      }),
      seekTo: jest.fn(async (seconds: number) => {
        if (os === 'ios') {
          cancelSeek();
          const finished = await new Promise<boolean>((resolve) => {
            cancelSeek = () => resolve(false);
            setImmediate(() => setImmediate(() => resolve(true)));
          });
          if (!finished) {
            return;
          }
        }
        native.currentTime = seconds;
      }),
      replace: jest.fn(),
      release: jest.fn(),
      addListener: jest.fn((_event: string, listener: typeof report) => {
        report = listener;
      }),
    };
    (audio.createAudioPlayer as jest.Mock).mockReturnValue(native);
    /** The sound reaches its end; the status arrives apart, as events do. */
    const reachEnd = () => {
      native.currentTime = LENGTH;
      native.playing = false;
    };
    const reportEnd = () => report({ didJustFinish: true, isLoaded: true, error: null });
    return { sounds: player.soundPlayer, native, heard, reachEnd, reportEnd };
  }

  const settle = async () => {
    for (let turn = 0; turn < 5; turn += 1) {
      await flush();
    }
  };

  it.each(['ios', 'android'] as const)('is heard at every play on %s', async (os) => {
    const { sounds, heard, reachEnd, reportEnd } = loadNative(os);

    for (let count = 1; count <= 4; count += 1) {
      sounds.play('draw');
      await settle();
      expect(heard).toHaveBeenCalledTimes(count);
      reachEnd();
      reportEnd();
      await settle();
    }
  });

  it('is heard on iOS when it plays again before the end was reported', async () => {
    const { sounds, heard, reachEnd, reportEnd } = loadNative('ios');
    sounds.play('draw');
    reachEnd();

    sounds.play('draw');
    reportEnd();
    await settle();

    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('plays once on iOS, after the last rewind, when two plays come close together', async () => {
    const { sounds, native, heard, reachEnd } = loadNative('ios');
    sounds.play('draw');
    reachEnd();
    native.play.mockClear();
    heard.mockClear();

    sounds.play('draw');
    sounds.play('draw');
    await settle();

    expect(native.play).toHaveBeenCalledTimes(1);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('starts without waiting on iOS once the finished sound was rewound', async () => {
    const { sounds, heard, reachEnd, reportEnd } = loadNative('ios');
    sounds.play('draw');
    reachEnd();
    reportEnd();
    await settle();

    sounds.play('draw');

    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('starts again from the beginning on iOS while it still plays', async () => {
    const { sounds, native, heard } = loadNative('ios');
    sounds.play('draw');
    native.currentTime = 0.4;

    sounds.play('draw');
    await settle();

    expect(native.currentTime).toBe(0);
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('rewinds to exactly the start on iOS, not to a point nearby', async () => {
    const { sounds, native, reachEnd } = loadNative('ios');
    sounds.play('draw');
    reachEnd();

    sounds.play('draw');

    expect(native.seekTo).toHaveBeenCalledWith(0, 0, 0);
  });

  it('still tries to play on iOS when the rewind fails', async () => {
    const { sounds, native, reachEnd } = loadNative('ios');
    sounds.play('draw');
    reachEnd();
    native.seekTo.mockRejectedValueOnce(new Error('seek failed'));

    sounds.play('draw');
    await settle();

    expect(native.play).toHaveBeenCalledTimes(2);
  });

  // ExoPlayer starts again when a finished player is rewound.
  it('does not rewind a finished sound on Android before its next play', () => {
    const { sounds, native, reachEnd, reportEnd } = loadNative('android');
    sounds.play('draw');
    native.seekTo.mockClear();

    reachEnd();
    reportEnd();

    expect(native.seekTo).not.toHaveBeenCalled();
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
    expect(created.replace).toHaveBeenCalledWith(SOUND_BANKS.mix.place);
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
    const actual = jest.requireActual<typeof import('@/presentation/sound/sound-banks')>(
      '@/presentation/sound/sound-banks',
    );
    const { classic } = actual.SOUND_BANKS;
    jest.doMock('@/presentation/sound/sound-banks', () => ({
      ...actual,
      SOUND_BANKS: { ...actual.SOUND_BANKS, classic: { ...classic, draw: null } },
    }));
    return actual.SOUND_BANKS.mix.tap;
  }

  afterEach(() => {
    jest.dontMock('@/presentation/sound/sound-banks');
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
    expect(audio.createAudioPlayer).toHaveBeenCalledWith(sample, PLAYER_OPTIONS);
    const created = (audio.createAudioPlayer as jest.Mock).mock.results[0].value;
    expect(created.play).toHaveBeenCalledTimes(1);
  });

  it('preloads only the non-null sources', () => {
    const sample = mockSilencedDraw();
    const { player, audio } = loadPlayer();

    player.soundPlayer.preload();

    expect(audio.createAudioPlayer).toHaveBeenCalledTimes(1);
    expect(audio.createAudioPlayer).toHaveBeenCalledWith(sample, PLAYER_OPTIONS);
  });
});

describe('soundPlayer following the sound menu', () => {
  // Jest gives every `.m4a` import the same value, so these tables use one number per file. As in
  // the real Classic bank, Restart and Deal share a file.
  const fakeBank = (first: number) =>
    Object.fromEntries(
      BANK_CUES.map((cue, index) => [cue, cue === 'select' ? null : first + index]),
    ) as Record<BankCue, number | null>;
  const foundation = { chord: 300, hop: 301 };
  const classic = fakeBank(100);
  classic.deal = classic.restart;
  const marimba = fakeBank(200);

  const choose = (...marimbaCues: BankCue[]): SoundChoices => ({
    ...(Object.fromEntries(
      BANK_CUES.map((cue): [BankCue, SoundBank] => [
        cue,
        marimbaCues.includes(cue) ? 'marimba' : 'classic',
      ]),
    ) as Record<BankCue, SoundBank>),
    foundation: 'hop',
  });

  /** The banks the player starts with: all Classic here, whatever the defaults are. */
  const startBanks = jest.fn<SoundChoices, [unknown]>();

  beforeEach(() => {
    startBanks.mockReset().mockReturnValue(choose());
    jest.doMock('@/presentation/sound/sound-banks', () => ({
      ...jest.requireActual<typeof import('@/presentation/sound/sound-banks')>(
        '@/presentation/sound/sound-banks',
      ),
      SOUND_BANKS: { classic, marimba },
      FOUNDATION_FILES: foundation,
      soundBanksOf: startBanks,
    }));
  });
  afterEach(() => {
    jest.dontMock('@/presentation/sound/sound-banks');
  });

  function load() {
    const { player, audio } = loadPlayer();
    const create = audio.createAudioPlayer as jest.Mock;
    const created = () => create.mock.calls.map(([source]) => source as AudioSource);
    /** The latest player of a file. */
    const playerOf = (source: AudioSource) =>
      create.mock.results[created().lastIndexOf(source)].value;
    /** The files whose player was released, one entry per release. */
    const released = () =>
      create.mock.results.flatMap(({ value }, index) =>
        value.release.mock.calls.map(() => created()[index]),
      );
    /** Reports every player so far as loaded, the way the native player does. */
    const finishLoading = () => {
      for (const { value } of create.mock.results) {
        const [, listener] = value.addListener.mock.calls[0];
        listener({ isLoaded: true, error: null });
      }
    };
    return { sounds: player.soundPlayer, create, created, playerOf, released, finishLoading };
  }

  it('starts with the bank of each cue in the default options', () => {
    startBanks.mockReturnValue(choose('win'));
    const { sounds, created } = load();
    expect(startBanks).toHaveBeenCalledWith(DEFAULT_PRESENTATION_OPTIONS);

    for (const cue of SOUND_CUES) {
      sounds.play(cue);
    }

    expect(new Set(created())).toEqual(
      new Set([
        foundation.hop,
        ...BANK_CUES.filter((cue) => classic[cue] !== null).map((cue) =>
          cue === 'win' ? marimba[cue] : classic[cue],
        ),
      ]),
    );
  });

  it('plays the Marimba file of a switched cue only', () => {
    const { sounds, playerOf } = load();
    sounds.setBanks(choose('place'));

    sounds.play('place');
    sounds.play('draw');

    expect(playerOf(marimba.place).play).toHaveBeenCalledTimes(1);
    expect(playerOf(classic.draw).play).toHaveBeenCalledTimes(1);
  });

  it('plays the Kalimba version of Place', () => {
    const { sounds, playerOf } = load();

    sounds.setBanks({ ...choose(), place: 'kalimba' });
    sounds.play('place');

    expect(playerOf(PLACE_KALIMBA_FILE).play).toHaveBeenCalledTimes(1);
  });

  it('plays the chosen Foundation sound', () => {
    const { sounds, playerOf } = load();

    sounds.play('foundation');
    sounds.setBanks({ ...choose(), foundation: 'chord' });
    sounds.play('foundation');

    expect(playerOf(foundation.hop).play).toHaveBeenCalledTimes(1);
    expect(playerOf(foundation.chord).play).toHaveBeenCalledTimes(1);
  });

  it('creates the players of newly used files at once, and nothing for the same choices', () => {
    const { sounds, created } = load();
    sounds.preload();
    const before = created().length;

    sounds.setBanks(choose('place', 'win'));
    expect(created().slice(before)).toEqual([marimba.place, marimba.win]);

    sounds.setBanks(choose('place', 'win'));
    sounds.setBanks(choose('place', 'win'));
    expect(created()).toHaveLength(before + 2);
  });

  it('releases the players no cue uses at the next play, once each, not before', () => {
    const { sounds, playerOf, released, finishLoading } = load();
    sounds.preload();
    finishLoading();

    sounds.setBanks(choose('place', 'win'));
    expect(released()).toEqual([]);

    sounds.play('draw');
    sounds.play('draw');

    expect(released().sort()).toEqual([classic.place, classic.win]);
    expect(playerOf(marimba.place).release).not.toHaveBeenCalled();
    expect(playerOf(classic.draw).release).not.toHaveBeenCalled();
  });

  it('does not play a player on iOS that was released while it was being rewound', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const { sounds, playerOf, released, finishLoading } = load();
    sounds.preload();
    finishLoading();
    const place = playerOf(classic.place);
    place.currentTime = 1.1;

    sounds.play('place');
    sounds.setBanks(choose('place'));
    sounds.play('draw');
    await flush();

    expect(released()).toEqual([classic.place]);
    expect(place.play).not.toHaveBeenCalled();
  });

  it('keeps a shared Classic file while one of its cues still uses it', () => {
    const { sounds, released, finishLoading } = load();
    sounds.preload();
    finishLoading();

    sounds.setBanks(choose('restart'));
    sounds.play('tap');
    expect(released()).toEqual([]);

    sounds.setBanks(choose('restart', 'deal'));
    sounds.play('tap');
    expect(released()).toEqual([classic.restart]);
  });

  it('releases no Classic player when switched there and back without a play', () => {
    const { sounds, released, finishLoading } = load();
    sounds.preload();

    sounds.setBanks(choose('place'));
    finishLoading();
    sounds.setBanks(choose());
    sounds.play('place');

    expect(released()).toEqual([marimba.place]);
  });

  // `downloadFirst` hands the file to the player once it is there, which fails on a released player.
  it('keeps an unused player until its file has loaded, then releases it at the next play', () => {
    const { sounds, released, finishLoading } = load();
    sounds.preload();

    sounds.setBanks(choose('place'));
    sounds.play('draw');
    expect(released()).toEqual([]);

    finishLoading();
    expect(released()).toEqual([]);
    sounds.play('draw');
    expect(released()).toEqual([classic.place]);
  });

  it('loads a released file anew, without its old failure', async () => {
    const { sounds, create, playerOf } = load();
    sounds.play('place');
    const [, listener] = playerOf(classic.place).addListener.mock.calls[0];
    listener({ error: 'Source error' });
    sounds.setBanks(choose('place'));
    sounds.play('draw');
    create.mockClear();

    sounds.setBanks(choose());
    sounds.play('place');

    expect(create).toHaveBeenCalledWith(classic.place, PLAYER_OPTIONS);
    expect(playerOf(classic.place).replace).not.toHaveBeenCalled();
  });

  it('does not throw when releasing fails', () => {
    const { sounds, playerOf, finishLoading } = load();
    sounds.preload();
    finishLoading();
    playerOf(classic.place).release.mockImplementation(() => {
      throw new Error('already released');
    });

    sounds.setBanks(choose('place'));

    expect(() => sounds.play('draw')).not.toThrow();
    expect(playerOf(classic.draw).play).toHaveBeenCalledTimes(1);
  });
});
