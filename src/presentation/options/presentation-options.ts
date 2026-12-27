import {
  choiceOption,
  defaultsOf,
  numberOption,
  type ChoiceOption,
  type OptionsOf,
} from '@/application/options/option-group';
import { DEFAULT_CARD_SPLIT_SCALE } from '../layout/card-label';

/** How a foundation category card animates when a word joins it (`docs/game-rules.md` §8.2). */
export type JoinAnimation = 'dip' | 'glow';

/** How a completed category card animates before it leaves (`docs/game-rules.md` §8.3). */
export type CompleteAnimation = 'dip' | 'glow';

/** How strong the game vibrates (`docs/game-rules.md` §12.4). */
export type HapticStrength = 'off' | 'light' | 'medium' | 'strong';

/** A full set of sounds: today's files, or the game's own (`docs/adr/0039-sounds-come-in-banks.md`). */
export type SoundBank = 'classic' | 'marimba';

/** The sound menu's options, one per sound, in the order its rows are listed. */
export const SOUND_OPTION_KEYS = [
  'soundTap',
  'soundDraw',
  'soundPlace',
  'soundUndo',
  'soundThud',
  'soundRecycle',
  'soundSendBack',
  'soundRestart',
  'soundDeal',
  'soundError',
  'soundUnlock',
  'soundGrant',
  'soundCategory',
  'soundWin',
  'soundLose',
] as const;

export type SoundOptionKey = (typeof SOUND_OPTION_KEYS)[number];

/** The bank each sound starts with (`docs/adr/0060-eight-sounds-start-with-marimba.md`). */
const DEFAULT_SOUND_BANKS: Readonly<Record<SoundOptionKey, SoundBank>> = {
  soundTap: 'marimba',
  soundDraw: 'classic',
  soundPlace: 'classic',
  soundUndo: 'classic',
  soundThud: 'marimba',
  soundRecycle: 'classic',
  soundSendBack: 'classic',
  soundRestart: 'classic',
  soundDeal: 'classic',
  soundError: 'marimba',
  soundUnlock: 'marimba',
  soundGrant: 'marimba',
  soundCategory: 'marimba',
  soundWin: 'marimba',
  soundLose: 'marimba',
};

const SOUND_OPTIONS = Object.fromEntries(
  SOUND_OPTION_KEYS.map((key) => [
    key,
    choiceOption<SoundBank>(DEFAULT_SOUND_BANKS[key], ['classic', 'marimba']),
  ]),
) as Readonly<Record<SoundOptionKey, ChoiceOption<SoundBank>>>;

/** The Cards, Drag, Motion, Haptics and Sound sections of the Advanced settings (`docs/game-rules.md` §12.4). */
export const PRESENTATION_OPTIONS = {
  /** A card word splits once it would shrink below this share of its size. */
  cardSplitScale: numberOption(DEFAULT_CARD_SPLIT_SCALE, { min: 0.7, max: 1, step: 0.05 }),
  dragMinDistance: numberOption(7, { min: 0, max: 30, step: 1 }),
  dragSnapBackMs: numberOption(180, { min: 0, max: 600, step: 20 }),
  dragGhostScale: numberOption(1.05, { min: 1, max: 1.3, step: 0.01 }),
  dragThrowSpeed: numberOption(900, { min: 200, max: 3000, step: 100 }),
  dragThrowAngle: numberOption(30, { min: 5, max: 60, step: 5 }),
  dragNearMiss: numberOption(1, { min: 0, max: 2, step: 0.1 }),
  dragThrowFlightMs: numberOption(260, { min: 60, max: 800, step: 20 }),
  dragTiltDegrees: numberOption(10, { min: 0, max: 25, step: 1 }),
  /** How far a thrown card turns as it leaves the finger. */
  dragThrowSpin: numberOption(15, { min: 0, max: 45, step: 1 }),
  /** How far a thrown card dips as it lands, as a part of its size. */
  dragLandingBounce: numberOption(0.08, { min: 0, max: 0.3, step: 0.01 }),
  /** The strip of a covered card in a dragged run, as a part of the normal strip. */
  dragRunSpacing: numberOption(0.25, { min: 0.1, max: 1, step: 0.05 }),
  joinAnimation: choiceOption<JoinAnimation>('dip', ['dip', 'glow']),
  completeAnimation: choiceOption<CompleteAnimation>('dip', ['dip', 'glow']),
  hapticStrength: choiceOption<HapticStrength>('light', ['off', 'light', 'medium', 'strong']),
  ...SOUND_OPTIONS,
};

export type PresentationOptions = OptionsOf<typeof PRESENTATION_OPTIONS>;

export const DEFAULT_PRESENTATION_OPTIONS: PresentationOptions = defaultsOf(PRESENTATION_OPTIONS);
