import type { MoveRules } from '../domain/models/move-rules';

/**
 * The Wrong association option (`docs/game-rules.md` §9): `charge` makes an incorrect association
 * cost one move, `free` makes it cost none. The session reads it from the options at each action.
 */
export type AssociationCost = 'charge' | 'free';

export const DEFAULT_ASSOCIATION_COST: AssociationCost = 'charge';

export function moveRulesFor(cost: AssociationCost): MoveRules {
  return { incorrectAssociationCost: cost === 'free' ? 0 : 1 };
}
