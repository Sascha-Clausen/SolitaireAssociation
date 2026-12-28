/** The sound cues of `docs/game-rules.md` §12.5. One cue plays per action. */
export type SoundCue =
  | 'select'
  | 'place'
  | 'foundation'
  | 'draw'
  | 'recycle'
  | 'sendBack'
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
  'foundation',
  'draw',
  'recycle',
  'sendBack',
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

/** A cue that plays from a bank: every cue but Foundation, which has versions of its own. */
export type BankCue = Exclude<SoundCue, 'foundation'>;

export const BANK_CUES: readonly BankCue[] = SOUND_CUES.filter((cue) => cue !== 'foundation');

/** Priority ranks, higher wins. Cues of one rank: the first in the list wins. */
const CUE_RANK: Readonly<Record<SoundCue, number>> = {
  win: 6,
  lose: 6,
  category: 5,
  unlock: 5,
  place: 4,
  foundation: 4,
  error: 4,
  thud: 4,
  draw: 3,
  recycle: 3,
  sendBack: 3,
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
