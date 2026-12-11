import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioSource,
} from 'expo-audio';
import { SOUND_FILES, type SoundCue } from './sound-cues';

/**
 * Sound playback. Failures are ignored, as in haptics: sound is optional polish and must never
 * interrupt a move.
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

function playerFor(source: AudioSource): AudioPlayer {
  let player = players.get(source);
  if (player === undefined) {
    player = createAudioPlayer(source);
    players.set(source, player);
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
      const player = playerFor(source);
      ignoreFailure(player.seekTo(0));
      player.play();
    } catch {
      // A missing or broken player must not interrupt the game.
    }
  },
  preload(): void {
    try {
      for (const source of new Set(Object.values(SOUND_FILES))) {
        if (source !== null) {
          playerFor(source);
        }
      }
    } catch {
      // Preloading is an optimisation; play() creates players on demand.
    }
  },
};
