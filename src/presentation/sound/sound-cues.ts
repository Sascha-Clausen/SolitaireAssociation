import type { AudioSource } from 'expo-audio';

/** The sound cues of `docs/game-rules.md` §12.5. One cue plays per action. */
export type SoundCue =
  | 'select'
  | 'place'
  | 'draw'
  | 'recycle'
  | 'undo'
  | 'restart'
  | 'grant'
  | 'thud'
  | 'error'
  | 'category'
  | 'win'
  | 'lose'
  | 'deal'
  | 'tap';

export const SOUND_CUES: readonly SoundCue[] = [
  'select',
  'place',
  'draw',
  'recycle',
  'undo',
  'restart',
  'grant',
  'thud',
  'error',
  'category',
  'win',
  'lose',
  'deal',
  'tap',
];

const SAMPLE: AudioSource = require('../../../assets/sounds/sample.m4a');

/**
 * The cue → file table. Swapping a sound is a one-line change here. An entry can be `null` to
 * silence that cue (e.g. `draw: null,`): it plays nothing and no player is created for it.
 */
export const SOUND_FILES: Readonly<Record<SoundCue, AudioSource | null>> = {
  select: SAMPLE,
  place: SAMPLE,
  draw: SAMPLE,
  recycle: SAMPLE,
  undo: SAMPLE,
  restart: SAMPLE,
  grant: SAMPLE,
  thud: SAMPLE,
  error: SAMPLE,
  category: SAMPLE,
  win: SAMPLE,
  lose: SAMPLE,
  deal: SAMPLE,
  tap: SAMPLE,
};

/** Priority ranks, higher wins. Cues of one rank: the first in the list wins. */
const CUE_RANK: Readonly<Record<SoundCue, number>> = {
  win: 6,
  lose: 6,
  category: 5,
  place: 4,
  error: 4,
  thud: 4,
  draw: 3,
  recycle: 3,
  undo: 3,
  restart: 3,
  grant: 3,
  deal: 3,
  select: 2,
  tap: 2,
};

/** Picks the single cue to play for one action: highest rank, first in the list on a tie. */
export function pickCue(cues: readonly SoundCue[]): SoundCue | null {
  let best: SoundCue | null = null;
  for (const cue of cues) {
    if (best === null || CUE_RANK[cue] > CUE_RANK[best]) {
      best = cue;
    }
  }
  return best;
}
