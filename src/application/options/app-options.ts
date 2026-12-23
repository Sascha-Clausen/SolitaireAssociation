import {
  BRANCH_LIMIT,
  CANDIDATE_LIMIT,
  UNSOLVED_RANK,
  type UnsolvedRank,
} from '../../domain/generation/selection-config';
import type { AssociationCost } from '../association-cost';
import type { UndoMode } from '../undo-mode';

/** How a foundation category card animates when a word joins it (`docs/game-rules.md` §8.2). */
export type JoinAnimation = 'dip' | 'glow';

/** How a completed category card animates before it leaves (`docs/game-rules.md` §8.3). */
export type CompleteAnimation = 'dip' | 'glow';

/** The look of the game board (`docs/game-rules.md` §12.6); the 3D board is shelved (ADR-0034). */
export type BoardStyle = 'classic' | '3d';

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

/** The same value for every sound. */
function everySound<T>(value: T): Readonly<Record<SoundOptionKey, T>> {
  return Object.fromEntries(SOUND_OPTION_KEYS.map((key) => [key, value])) as Record<
    SoundOptionKey,
    T
  >;
}

/**
 * The advanced settings (`docs/game-rules.md` §12.4): tuning values the app reads while it
 * runs. A player who changes nothing gets `DEFAULT_APP_OPTIONS`.
 */
export type AppOptions = {
  readonly quickPlayTimeLimitMs: number;
  readonly customTimeLimitMs: number;
  readonly seedsPerRequest: number;
  readonly candidateLimit: number;
  readonly branchLimit: number;
  readonly unsolvedRank: UnsolvedRank;
  readonly associationCost: AssociationCost;
  readonly undoMode: UndoMode;
  readonly undoDepth: number;
  readonly dragMinDistance: number;
  readonly dragSnapBackMs: number;
  readonly dragGhostScale: number;
  readonly dragThrowSpeed: number;
  readonly dragThrowAngle: number;
  readonly dragNearMiss: number;
  readonly dragThrowFlightMs: number;
  readonly dragTiltDegrees: number;
  /** The strip of a covered card in a dragged run, as a part of the normal strip. */
  readonly dragRunSpacing: number;
  readonly joinAnimation: JoinAnimation;
  readonly completeAnimation: CompleteAnimation;
  readonly boardStyle: BoardStyle;
  readonly hapticStrength: HapticStrength;
} & Readonly<Record<SoundOptionKey, SoundBank>>;

export type AppOptionKey = keyof AppOptions;
export type ChoiceOptionKey =
  | 'unsolvedRank'
  | 'associationCost'
  | 'undoMode'
  | 'joinAnimation'
  | 'completeAnimation'
  | 'boardStyle'
  | 'hapticStrength'
  | SoundOptionKey;
export type NumericOptionKey = Exclude<AppOptionKey, ChoiceOptionKey>;

export type NumericOptionRange = {
  readonly min: number;
  readonly max: number;
  readonly step: number;
};

export const DEFAULT_APP_OPTIONS: AppOptions = {
  quickPlayTimeLimitMs: 3000,
  customTimeLimitMs: 5000,
  seedsPerRequest: 50,
  candidateLimit: CANDIDATE_LIMIT,
  branchLimit: BRANCH_LIMIT,
  unsolvedRank: UNSOLVED_RANK,
  associationCost: 'charge',
  undoMode: 'charge',
  undoDepth: 50,
  dragMinDistance: 7,
  dragSnapBackMs: 180,
  dragGhostScale: 1.05,
  dragThrowSpeed: 900,
  dragThrowAngle: 30,
  dragNearMiss: 1,
  dragThrowFlightMs: 260,
  dragTiltDegrees: 10,
  dragRunSpacing: 0.25,
  joinAnimation: 'dip',
  completeAnimation: 'dip',
  boardStyle: 'classic',
  hapticStrength: 'light',
  ...everySound('classic'),
};

export const NUMERIC_OPTION_RANGES: Readonly<Record<NumericOptionKey, NumericOptionRange>> = {
  quickPlayTimeLimitMs: { min: 500, max: 15000, step: 500 },
  customTimeLimitMs: { min: 1000, max: 30000, step: 1000 },
  seedsPerRequest: { min: 5, max: 200, step: 5 },
  candidateLimit: { min: 1, max: 30, step: 1 },
  branchLimit: { min: 1, max: 50, step: 1 },
  undoDepth: { min: 1, max: 100, step: 1 },
  dragMinDistance: { min: 0, max: 30, step: 1 },
  dragSnapBackMs: { min: 0, max: 600, step: 20 },
  dragGhostScale: { min: 1, max: 1.3, step: 0.01 },
  dragThrowSpeed: { min: 200, max: 3000, step: 100 },
  dragThrowAngle: { min: 5, max: 60, step: 5 },
  dragNearMiss: { min: 0, max: 2, step: 0.1 },
  dragThrowFlightMs: { min: 60, max: 800, step: 20 },
  dragTiltDegrees: { min: 0, max: 25, step: 1 },
  dragRunSpacing: { min: 0.1, max: 1, step: 0.05 },
};

/** Each choice option's values, in the order its stepper walks them. */
export const CHOICE_OPTIONS = {
  unsolvedRank: ['first', 'last'],
  associationCost: ['charge', 'free'],
  undoMode: ['charge', 'refund'],
  joinAnimation: ['dip', 'glow'],
  completeAnimation: ['dip', 'glow'],
  boardStyle: ['classic', '3d'],
  hapticStrength: ['off', 'light', 'medium', 'strong'],
  ...everySound(['classic', 'marimba'] as const),
} as const satisfies { readonly [K in ChoiceOptionKey]: readonly AppOptions[K][] };

export function isChoiceOption(key: AppOptionKey): key is ChoiceOptionKey {
  return key in CHOICE_OPTIONS;
}

function isValidField(key: AppOptionKey, value: unknown): boolean {
  if (isChoiceOption(key)) {
    return (CHOICE_OPTIONS[key] as readonly unknown[]).includes(value);
  }
  const { min, max } = NUMERIC_OPTION_RANGES[key];
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

/**
 * Reads stored options field by field: a missing or invalid field takes its default, the others
 * are kept, and unknown fields are dropped (`docs/level-format.md` §8).
 */
export function readAppOptions(raw: unknown): AppOptions {
  const record =
    typeof raw === 'object' && raw !== null && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const keys = Object.keys(DEFAULT_APP_OPTIONS) as AppOptionKey[];
  return Object.fromEntries(
    keys.map((key) => [
      key,
      isValidField(key, record[key]) ? record[key] : DEFAULT_APP_OPTIONS[key],
    ]),
  ) as AppOptions;
}

function decimalsOf(step: number): number {
  const [, fraction = ''] = String(step).split('.');
  return fraction.length;
}

/** One step up (+1) or down (-1) for an option, clamped to its range or choice list. */
export function stepAppOption(
  options: AppOptions,
  key: AppOptionKey,
  direction: 1 | -1,
): AppOptions {
  if (isChoiceOption(key)) {
    const choices: readonly string[] = CHOICE_OPTIONS[key];
    const index = Math.min(
      choices.length - 1,
      Math.max(0, choices.indexOf(options[key]) + direction),
    );
    return { ...options, [key]: choices[index] };
  }
  const { min, max, step } = NUMERIC_OPTION_RANGES[key];
  const next = Number((options[key] + direction * step).toFixed(decimalsOf(step)));
  return { ...options, [key]: Math.min(max, Math.max(min, next)) };
}
