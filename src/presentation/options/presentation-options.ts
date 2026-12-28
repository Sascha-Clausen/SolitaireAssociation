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

/**
 * A full set of sounds: the Classic files, the game's own on Marimba, or the Mix of both
 * (`docs/adr/0039-sounds-come-in-banks.md`).
 */
export type SoundBank = 'classic' | 'marimba' | 'mix';

/**
 * The versions of the Foundation sound, both made from the Category sound of the Mix
 * (`docs/adr/0063-a-foundation-placement-has-its-own-sound.md`).
 */
export const FOUNDATION_SOUNDS = ['chord', 'hop'] as const;

export type FoundationSound = (typeof FOUNDATION_SOUNDS)[number];

/** The Place sound: a bank, or Kalimba, a second version of its Mix. */
export type PlaceSound = SoundBank | 'kalimba';

/** The sound menu's options, one per sound, in the order its rows are listed. */
export const SOUND_OPTION_KEYS = [
  'tapSound',
  'drawSound',
  'placeSound',
  'foundationSound',
  'undoSound',
  'thudSound',
  'recycleSound',
  'sendBackSound',
  'restartSound',
  'dealSound',
  'errorSound',
  'unlockSound',
  'grantSound',
  'categorySound',
  'winSound',
  'loseSound',
] as const;

/** The option of a sound that picks a bank: every sound but Foundation. */
export type SoundBankOptionKey = Exclude<(typeof SOUND_OPTION_KEYS)[number], 'foundationSound'>;

export const SOUND_BANK_OPTION_KEYS: readonly SoundBankOptionKey[] = SOUND_OPTION_KEYS.filter(
  (key) => key !== 'foundationSound',
);

/**
 * Every sound of the banks but Draw starts on the Mix
 * (`docs/adr/0062-every-sound-but-draw-starts-with-the-mix.md`). The fields are named `…Sound`, so
 * that a `sound…` choice saved before the Mix existed is not read.
 */
const SOUND_BANK_OPTIONS = Object.fromEntries(
  SOUND_BANK_OPTION_KEYS.map((key) => [
    key,
    choiceOption<SoundBank>(key === 'drawSound' ? 'classic' : 'mix', ['classic', 'marimba', 'mix']),
  ]),
) as Readonly<Record<SoundBankOptionKey, ChoiceOption<SoundBank>>>;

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
  ...SOUND_BANK_OPTIONS,
  placeSound: choiceOption<PlaceSound>('mix', ['classic', 'marimba', 'mix', 'kalimba']),
  foundationSound: choiceOption<FoundationSound>('hop', FOUNDATION_SOUNDS),
};

export type PresentationOptions = OptionsOf<typeof PRESENTATION_OPTIONS>;

export const DEFAULT_PRESENTATION_OPTIONS: PresentationOptions = defaultsOf(PRESENTATION_OPTIONS);
