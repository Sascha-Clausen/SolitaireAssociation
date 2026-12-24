import type { WordRating } from './word-ratings';

/**
 * The generator's knobs per difficulty. `docs/level-format.md` section 9.2 mirrors this table:
 * change both together.
 */

export type Difficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

/** An inclusive range. */
export type Band = { readonly min: number; readonly max: number };

export type DifficultyConfig = {
  /** The generated level's `name`. */
  readonly name: string;
  /** Each category draws its word count (`requiredCount`) from this band. */
  readonly wordsPerCategory: Band;
  /** The rarest words and category names a level may use (`docs/level-format.md` §10.4). */
  readonly maxWordRating: WordRating;
  readonly foundationSlots: number;
  /** Tableau columns. Their face-down counts are `tableauLayout(config)`. */
  readonly columns: number;
  /** Face-down cards in the leftmost tableau column. Each column to the right holds one more. */
  readonly firstColumnFaceDown: number;
  /**
   * The draw pile holds the cards left after the tableau: `Σ (1 + requiredCount) − tableauSize(config)`.
   * Categories are added until it reaches `drawPile.min`.
   */
  readonly drawPile: Band;
  /** `RECYCLE_WASTE` actions in the witness solution. */
  readonly recycles: Band;
  /** Target share of vertically adjacent tableau pairs with different categories. */
  readonly mixing: number;
  /** A level is accepted when its mixing is within this distance of the target. */
  readonly mixingTolerance: number;
  /** `moves = ceil(solutionLength × (1 + slack))`. */
  readonly slack: number;
  /** The most tableau and waste-to-tableau moves the witness may add over the lower bound. */
  readonly maxExtraMoves: number;
  /** The fewest moves the witness solution may take. A filter: a shorter one is rejected. */
  readonly minSolutionLength: number;
  /** Locks in the level (`docs/generation.md` §3.4). The most is `MAX_LOCKS`. */
  readonly locks: Band;
  /** Each lock draws its key count from this band. */
  readonly keysPerLock: Band;
  /** Chances that steer the reverse construction's random choices. Not measured on the level. */
  readonly steering: Steering;
};

export type Steering = {
  /** A step is a draw, when the waste is not empty. */
  readonly draw: number;
};

/** The face-down card count of each tableau column, left to right. */
export function tableauLayout(config: DifficultyConfig): readonly number[] {
  return Array.from({ length: config.columns }, (_, column) => config.firstColumnFaceDown + column);
}

/** Cards dealt to the tableau: every face-down card plus one face-up card per column. */
export function tableauSize(config: DifficultyConfig): number {
  return tableauLayout(config).reduce((total, faceDown) => total + faceDown + 1, 0);
}

/** Bump when a change makes the same seed give a different level. */
export const GENERATOR_VERSION = 7;

/** No locks: Easy's bands. */
const NO_LOCKS: Band = { min: 0, max: 0 };

export const DIFFICULTY_CONFIG: Readonly<Record<Difficulty, DifficultyConfig>> = {
  easy: {
    name: 'Easy',
    wordsPerCategory: { min: 3, max: 9 },
    maxWordRating: 1,
    foundationSlots: 3,
    columns: 4,
    firstColumnFaceDown: 2,
    drawPile: { min: 50, max: Number.POSITIVE_INFINITY },
    recycles: { min: 0, max: 1 },
    mixing: 0.45,
    mixingTolerance: 0.15,
    slack: 0.6,
    maxExtraMoves: 0,
    minSolutionLength: 0,
    locks: NO_LOCKS,
    keysPerLock: NO_LOCKS,
    steering: { draw: 0.5 },
  },
  medium: {
    name: 'Medium',
    wordsPerCategory: { min: 3, max: 9 },
    maxWordRating: 2,
    foundationSlots: 3,
    columns: 5,
    firstColumnFaceDown: 2,
    drawPile: { min: 50, max: Number.POSITIVE_INFINITY },
    recycles: { min: 0, max: 1 },
    mixing: 0.55,
    mixingTolerance: 0.15,
    slack: 0.35,
    maxExtraMoves: 0,
    minSolutionLength: 0,
    locks: { min: 1, max: 2 },
    keysPerLock: { min: 1, max: 2 },
    steering: { draw: 0.4 },
  },
  hard: {
    name: 'Hard',
    wordsPerCategory: { min: 3, max: 9 },
    maxWordRating: 3,
    foundationSlots: 3,
    columns: 6,
    firstColumnFaceDown: 2,
    drawPile: { min: 50, max: Number.POSITIVE_INFINITY },
    recycles: { min: 1, max: Number.POSITIVE_INFINITY },
    mixing: 0.8,
    mixingTolerance: 0.15,
    slack: 0.15,
    maxExtraMoves: 0,
    minSolutionLength: 0,
    locks: { min: 3, max: 4 },
    keysPerLock: { min: 1, max: 3 },
    steering: { draw: 0.3 },
  },
};
