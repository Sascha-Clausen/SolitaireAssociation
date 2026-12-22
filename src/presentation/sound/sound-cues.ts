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
  | 'unlock'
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
  'unlock',
  'tap',
];

const CLICK3: AudioSource = require('../../../assets/sounds/click3.m4a');
const CARD_FAN_1: AudioSource = require('../../../assets/sounds/card-fan-1.m4a');
const CARD_PLACE_1: AudioSource = require('../../../assets/sounds/card-place-1.m4a');
const CARD_PLACE_3: AudioSource = require('../../../assets/sounds/card-place-3.m4a');
const CARD_SHOVE_2: AudioSource = require('../../../assets/sounds/card-shove-2.m4a');
const CARD_PACK_OPEN_2: AudioSource = require('../../../assets/sounds/cards-pack-open-2.m4a');
const JINGLES_SAX02: AudioSource = require('../../../assets/sounds/jingles_SAX02.m4a');
const JINGLES_SAX07: AudioSource = require('../../../assets/sounds/jingles_SAX07.m4a');
const JINGLES_SAX10: AudioSource = require('../../../assets/sounds/jingles_SAX10.m4a');
const JINGLES_SAX15: AudioSource = require('../../../assets/sounds/jingles_SAX15.m4a');
const SELECT_6: AudioSource = require('../../../assets/sounds/select_006.m4a');
const BACK_3: AudioSource = require('../../../assets/sounds/back_003.m4a');

/**
 * The cue → file table. Swapping a sound is a one-line change here. An entry can be `null` to
 * silence that cue (e.g. `draw: null,`): it plays nothing and no player is created for it.
 *
 * A file must last at least 1 s, padded with silence at the end: on Android, expo-audio 58 keeps the
 * first play of a shorter preloaded file silent (https://github.com/expo/expo/issues/52724).
 */
export const SOUND_FILES: Readonly<Record<SoundCue, AudioSource | null>> = {
  select: null,
  place: CARD_PLACE_3,
  draw: CARD_PLACE_1,
  recycle: CARD_PACK_OPEN_2,
  undo: CARD_SHOVE_2,
  restart: CARD_FAN_1,
  grant: JINGLES_SAX02,
  thud: BACK_3,
  error: SELECT_6,
  category: JINGLES_SAX15,
  win: JINGLES_SAX10,
  lose: JINGLES_SAX07,
  deal: CARD_FAN_1,
  unlock: CARD_PACK_OPEN_2,
  tap: CLICK3,
};

/** Priority ranks, higher wins. Cues of one rank: the first in the list wins. */
const CUE_RANK: Readonly<Record<SoundCue, number>> = {
  win: 6,
  lose: 6,
  category: 5,
  unlock: 5,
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
