import type { AssociationCost } from '@/application/association-cost';
import { strings } from '../strings';

export type RulesSection = { readonly heading: string; readonly body: string };

/**
 * The How to play sections. The "Moves" text follows the Wrong association option
 * (`docs/game-rules.md` §9).
 */
export function selectRulesSections(associationCost: AssociationCost): readonly RulesSection[] {
  if (associationCost === 'charge') {
    return strings.rules.sections;
  }
  return strings.rules.sections.map((section) =>
    section.heading === strings.rules.movesHeading
      ? { ...section, body: strings.rules.movesFreeAssociation }
      : section,
  );
}
