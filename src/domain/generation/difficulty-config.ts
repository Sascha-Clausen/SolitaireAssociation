/**
 * The generator's knobs per difficulty. `docs/level-format.md` section 11.2 mirrors this table:
 * change both together.
 */

export type Difficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

/** An inclusive range. */
export type Band = { readonly min: number; readonly max: number };

export type DifficultyConfig = {
  /** The generated level's `name`. */
  readonly name: string;
  readonly categories: number;
  /** Each category draws its word count (`requiredCount`) from this band. */
  readonly wordsPerCategory: Band;
  readonly foundationSlots: number;
  /** Tableau columns. Their face-down counts are `tableauLayout(config)`. */
  readonly columns: number;
  /** The draw pile holds the cards left after the tableau: `Σ (1 + requiredCount) − tableauSize(config)`. */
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
  /** Chances that steer the reverse construction's random choices. Not measured on the level. */
  readonly steering: Steering;
};

export type Steering = {
  /** A step is a draw, when the waste is not empty. */
  readonly draw: number;
};

/** Face-down cards in the leftmost tableau column. Each column to the right holds one more. */
const FIRST_COLUMN_FACE_DOWN = 2;

/** The face-down card count of each tableau column, left to right. */
export function tableauLayout(config: DifficultyConfig): readonly number[] {
  return Array.from({ length: config.columns }, (_, column) => FIRST_COLUMN_FACE_DOWN + column);
}

/** Cards dealt to the tableau: every face-down card plus one face-up card per column. */
export function tableauSize(config: DifficultyConfig): number {
  return tableauLayout(config).reduce((total, faceDown) => total + faceDown + 1, 0);
}

/** Bump when a change makes the same seed give a different level. */
export const GENERATOR_VERSION = 4;

export const DIFFICULTY_CONFIG: Readonly<Record<Difficulty, DifficultyConfig>> = {
  easy: {
    name: 'Easy',
    categories: 5,
    wordsPerCategory: { min: 3, max: 9 },
    foundationSlots: 3,
    columns: 4,
    drawPile: { min: 2, max: Number.POSITIVE_INFINITY },
    recycles: { min: 0, max: 0 },
    mixing: 0.3,
    mixingTolerance: 0.15,
    slack: 0.6,
    maxExtraMoves: 0,
    steering: { draw: 0.5 },
  },
  medium: {
    name: 'Medium',
    categories: 7,
    wordsPerCategory: { min: 3, max: 9 },
    foundationSlots: 3,
    columns: 5,
    drawPile: { min: 3, max: Number.POSITIVE_INFINITY },
    recycles: { min: 0, max: 1 },
    mixing: 0.55,
    mixingTolerance: 0.15,
    slack: 0.35,
    maxExtraMoves: 0,
    steering: { draw: 0.4 },
  },
  hard: {
    name: 'Hard',
    categories: 9,
    wordsPerCategory: { min: 3, max: 9 },
    foundationSlots: 3,
    columns: 6,
    drawPile: { min: 3, max: Number.POSITIVE_INFINITY },
    recycles: { min: 1, max: Number.POSITIVE_INFINITY },
    mixing: 0.8,
    mixingTolerance: 0.15,
    slack: 0.15,
    maxExtraMoves: 0,
    steering: { draw: 0.3 },
  },
};
