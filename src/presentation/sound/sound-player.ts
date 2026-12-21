import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioSource,
} from 'expo-audio';
import { SOUND_CUES, SOUND_FILES, type SoundCue } from './sound-cues';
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

function playerFor(source: AudioSource, cue: SoundCue): AudioPlayer {
  let player = players.get(source);
  if (player === undefined) {
    // `downloadFirst` plays from a local file. The development server's address would be fetched
    // again for each replay.
    player = createAudioPlayer(source, { downloadFirst: true });
    players.set(source, player);
    player.addListener('playbackStatusUpdate', ({ error }) => {
      if (error) {
        failed.add(source);
        reportSoundError(cue, error);
      }
    });
  }
  return player;
}

export type SoundPlayer = {
  readonly play: (cue: SoundCue) => void;
  readonly preload: () => void;
};

export const soundPlayer: SoundPlayer = {
  play(cue: SoundCue): void {
    const source = SOUND_FILES[cue];
    if (source === null) {
      return;
    }
    try {
      const player = playerFor(source, cue);
      if (failed.delete(source)) {
        player.replace(source);
      } else {
        ignoreFailure(player.seekTo(0));
      }
      player.play();
    } catch (cause: unknown) {
      // A missing or broken player must not interrupt the game.
      reportSoundError(cue, cause);
    }
  },
  preload(): void {
    for (const cue of SOUND_CUES) {
      const source = SOUND_FILES[cue];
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
  },
};
