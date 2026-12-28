import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioSource,
} from 'expo-audio';
import { Platform } from 'react-native';
import { DEFAULT_PRESENTATION_OPTIONS } from '@/presentation/options/presentation-options';
import {
  FOUNDATION_FILES,
  PLACE_KALIMBA_FILE,
  SOUND_BANKS,
  soundBanksOf,
  type SoundChoices,
} from './sound-banks';
import { SOUND_CUES, type SoundCue } from './sound-cues';
import { reportSoundError } from './sound-errors';

/**
 * Sound playback. A failure never interrupts a move: it is reported (`sound-errors.ts`), and the
 * sound is loaded again at its next play.
 */

function ignoreFailure(promise: Promise<unknown>): void {
  void promise.catch(() => undefined);
}

/** Plays with the silent switch on, other audio keeps playing, no background playback. */
export function configureAudio(): void {
  try {
    ignoreFailure(
      setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: 'mixWithOthers',
        shouldPlayInBackground: false,
      }),
    );
  } catch {
    // Audio mode is optional; the player still works with the default mode.
  }
}

// One player per distinct file, created on first use.
const players = new Map<AudioSource, AudioPlayer>();
/** Files whose player failed. A failed player stays silent until its source is loaded again. */
const failed = new Set<AudioSource>();
/** Players whose file has loaded or failed to; before that, expo-audio still needs the player. */
const settled = new WeakSet<AudioPlayer>();

/** iOS players that are being rewound for a play, each with its latest rewind. */
const restarting = new WeakMap<AudioPlayer, Promise<void>>();

/**
 * Rewinds to exactly the start. Without the zero tolerances, iOS may stop at a point nearby;
 * Android ignores them.
 */
function rewind(player: AudioPlayer): Promise<void> {
  return player.seekTo(0, 0, 0);
}

/**
 * Plays from the start. On iOS `seekTo` runs later than a `play()` called right after it, and a
 * player still at the end of its file stays silent, so the play waits for the rewind. A newer rewind
 * ends the one before it early, so only the latest one plays. Android runs both in order.
 */
function playFromStart(player: AudioPlayer, cue: SoundCue): void {
  if (Platform.OS !== 'ios') {
    ignoreFailure(rewind(player));
    player.play();
    return;
  }
  if (!player.playing && player.currentTime === 0) {
    player.play();
    return;
  }
  const rewound = rewind(player);
  restarting.set(player, rewound);
  const play = (): void => {
    if (restarting.get(player) !== rewound) {
      return;
    }
    restarting.delete(player);
    try {
      player.play();
    } catch (cause: unknown) {
      reportSoundError(cue, cause);
    }
  };
  rewound.then(play, play);
}

/**
 * Rewinds a finished sound on iOS, so its next play starts without a wait. Never on Android: a
 * finished player starts again there when it is rewound.
 */
function rewindFinished(player: AudioPlayer): void {
  if (Platform.OS !== 'ios' || restarting.has(player)) {
    return;
  }
  try {
    // The status arrives late: the sound may already play again.
    if (!player.playing) {
      ignoreFailure(rewind(player));
    }
  } catch {
    // An optimisation: the next play rewinds too.
  }
}

function playerFor(source: AudioSource, cue: SoundCue): AudioPlayer {
  const existing = players.get(source);
  if (existing !== undefined) {
    return existing;
  }
  // `downloadFirst` plays from a local file. The development server's address would be fetched
  // again for each replay.
  // An active audio session saves iOS from starting it again for each sound; other apps' audio
  // still mixes in.
  const player = createAudioPlayer(source, { downloadFirst: true, keepAudioSessionActive: true });
  players.set(source, player);
  player.addListener('playbackStatusUpdate', ({ error, isLoaded, didJustFinish }) => {
    if (error || isLoaded) {
      settled.add(player);
    }
    if (error) {
      failed.add(source);
      reportSoundError(cue, error);
    } else if (didJustFinish) {
      rewindFinished(player);
    }
  });
  return player;
}

// The bank or version each cue plays from, as the sound menu last set it.
let choices: SoundChoices = soundBanksOf(DEFAULT_PRESENTATION_OPTIONS);
/** True after a change of bank, until the unused players are released. */
let releasePending = false;

function sourceOf(cue: SoundCue): AudioSource | null {
  if (cue === 'foundation') {
    return FOUNDATION_FILES[choices.foundation];
  }
  const bank = choices[cue];
  return bank === 'kalimba' ? PLACE_KALIMBA_FILE : SOUND_BANKS[bank][cue];
}

/**
 * Frees the players of files that no cue plays any more. One that is still loading waits for a
 * later play: `downloadFirst` hands it the file when the download ends, and that call throws on a
 * released player.
 */
function releaseUnusedPlayers(): void {
  const used = new Set(SOUND_CUES.map(sourceOf));
  for (const [source, player] of players) {
    if (used.has(source)) {
      continue;
    }
    if (!settled.has(player)) {
      releasePending = true;
      continue;
    }
    players.delete(source);
    failed.delete(source);
    restarting.delete(player);
    try {
      // `remove()` does not free the native player on Android.
      player.release();
    } catch {
      // Cleanup only: a player that cannot be released just stays unused.
    }
  }
}

function preload(): void {
  for (const cue of SOUND_CUES) {
    const source = sourceOf(cue);
    if (source === null) {
      continue;
    }
    try {
      playerFor(source, cue);
    } catch (cause: unknown) {
      // Preloading is an optimisation; play() creates players on demand.
      reportSoundError(cue, cause);
    }
  }
}

export type SoundPlayer = {
  readonly play: (cue: SoundCue) => void;
  readonly preload: () => void;
  /** Sets the bank or version of every cue, from the next sound on. */
  readonly setBanks: (next: SoundChoices) => void;
};

export const soundPlayer: SoundPlayer = {
  play(cue: SoundCue): void {
    // Released here, not in `setBanks`: a sound of the old bank, such as the tap that confirmed
    // Reset to defaults, may still be playing there.
    if (releasePending) {
      releasePending = false;
      releaseUnusedPlayers();
    }
    const source = sourceOf(cue);
    if (source === null) {
      return;
    }
    try {
      const player = playerFor(source, cue);
      if (failed.delete(source)) {
        player.replace(source);
        player.play();
      } else {
        playFromStart(player, cue);
      }
    } catch (cause: unknown) {
      // A missing or broken player must not interrupt the game.
      reportSoundError(cue, cause);
    }
  },
  preload,
  setBanks(next: SoundChoices): void {
    if (SOUND_CUES.every((cue) => next[cue] === choices[cue])) {
      return;
    }
    choices = next;
    releasePending = true;
    preload();
  },
};
