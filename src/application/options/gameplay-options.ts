import { DEFAULT_ASSOCIATION_COST, type AssociationCost } from '../association-cost';
import { MAX_UNDO_DEPTH } from '../undo-history';
import { DEFAULT_UNDO_MODE, type UndoMode } from '../undo-mode';
import { choiceOption, numberOption } from './option-group';

/** The Gameplay section of the Advanced settings (`docs/game-rules.md` §12.4). */
export const GAMEPLAY_OPTIONS = {
  associationCost: choiceOption<AssociationCost>(DEFAULT_ASSOCIATION_COST, ['charge', 'free']),
  undoMode: choiceOption<UndoMode>(DEFAULT_UNDO_MODE, ['charge', 'refund']),
  undoDepth: numberOption(MAX_UNDO_DEPTH, { min: 1, max: 100, step: 1 }),
};
