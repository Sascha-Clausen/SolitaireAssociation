import type { AssociationCost } from '@/application/association-cost';
import type { Strings } from '../i18n/types';

export type RulesSection = { readonly heading: string; readonly body: string };

/**
 * The How to play sections in the given language. The "Moves" text follows the Wrong association
 * option (`docs/game-rules.md` §9).
 */
export function selectRulesSections(
  associationCost: AssociationCost,
  strings: Strings,
): readonly RulesSection[] {
  if (associationCost === 'charge') {
    return strings.rules.sections;
  }
  return strings.rules.sections.map((section) =>
    section.heading === strings.rules.movesHeading
      ? { ...section, body: strings.rules.movesFreeAssociation }
      : section,
  );
}
