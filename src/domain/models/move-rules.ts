/**
 * The move costs that can change at run time (`docs/game-rules.md` §9). The application passes
 * them to the reducer; generation, the solver and replay use the defaults.
 */
export type MoveRules = {
  /** What an incorrect association costs: 1 (`charge`, default) or 0 (`free`). */
  readonly incorrectAssociationCost: 0 | 1;
};

export const DEFAULT_MOVE_RULES: MoveRules = { incorrectAssociationCost: 1 };
