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
  readonly wordsPerCategory: number;
  readonly foundationSlots: number;
  /** Tableau columns. */
  readonly columns: number;
  readonly maxFaceDownPerColumn: number;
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
  /** A card landing on a column turns the old top face-down, when the rules allow it. */
  readonly faceDown: number;
  /** A step is an extra tableau or waste-to-tableau move, when one is possible. */
  readonly extraMove: number;
  /** A step is a draw, when the waste is not empty. */
  readonly draw: number;
};

/** Bump when a change makes the same seed give a different level. */
export const GENERATOR_VERSION = 1;

export const DIFFICULTY_CONFIG: Readonly<Record<Difficulty, DifficultyConfig>> = {
  easy: {
    name: 'Easy',
    categories: 3,
    wordsPerCategory: 4,
    foundationSlots: 3,
    columns: 5,
    maxFaceDownPerColumn: 1,
    drawPile: { min: 4, max: 6 },
    recycles: { min: 0, max: 0 },
    mixing: 0.3,
    mixingTolerance: 0.15,
    slack: 0.6,
    maxExtraMoves: 2,
    steering: { faceDown: 0.5, extraMove: 0.1, draw: 0.5 },
  },
  medium: {
    name: 'Medium',
    categories: 4,
    wordsPerCategory: 4,
    foundationSlots: 3,
    columns: 6,
    maxFaceDownPerColumn: 2,
    drawPile: { min: 7, max: 9 },
    recycles: { min: 0, max: 1 },
    mixing: 0.55,
    mixingTolerance: 0.15,
    slack: 0.35,
    maxExtraMoves: 3,
    steering: { faceDown: 0.6, extraMove: 0.15, draw: 0.4 },
  },
  hard: {
    name: 'Hard',
    categories: 5,
    wordsPerCategory: 4,
    foundationSlots: 3,
    columns: 7,
    maxFaceDownPerColumn: 3,
    drawPile: { min: 10, max: 12 },
    recycles: { min: 1, max: Number.POSITIVE_INFINITY },
    mixing: 0.8,
    mixingTolerance: 0.15,
    slack: 0.15,
    maxExtraMoves: 4,
    steering: { faceDown: 0.7, extraMove: 0.2, draw: 0.3 },
  },
};
