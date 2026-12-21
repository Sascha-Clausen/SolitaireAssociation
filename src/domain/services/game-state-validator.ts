import type { GameState } from '../models/game-state';
import type { LevelDefinition } from '../models/level-definition';
import { isLocked } from '../rules/locks';
import { validationIssue, type ValidationIssue } from '../models/validation';
import type { CardId } from '../value-objects/card-id';
import type { CardLocation } from '../value-objects/card-location';
import { GAME_STATUS } from '../value-objects/game-status';
import { validateFoundationInvariants } from './game-state-foundation';
import { validateLevelAlignment } from './game-state-level-alignment';
import { validateStateLocks } from './game-state-locks';
import { validateSavedWords } from './game-state-saved-words';
import { parseGameStateShape } from './game-state-shape';
import { validateTableauColumnInvariants } from './validation-helpers';

export type GameStateValidationResult =
  | { readonly ok: true; readonly state: GameState }
  | { readonly ok: false; readonly issues: readonly ValidationIssue[] };

type Locations = ReadonlyMap<string, CardLocation>;

/** Where every active card sits; reports unknown cards and cards in more than one place. */
function validateCardLocations(state: GameState, issues: ValidationIssue[]): Locations {
  const locations = new Map<string, CardLocation>();
  const addLocation = (cardId: CardId, location: CardLocation, path: string) => {
    if (!state.cards[cardId]) {
      issues.push(
        validationIssue('CARD_UNKNOWN', path, `Card "${cardId}" is not in the card registry.`),
      );
    }

    if (locations.has(cardId)) {
      issues.push(
        validationIssue(
          'CARD_LOCATION_DUPLICATE',
          path,
          `Card "${cardId}" appears in more than one active location.`,
        ),
      );
    } else {
      locations.set(cardId, location);
    }
  };

  state.tableau.forEach((column, columnIndex) => {
    column.forEach((cardId, cardIndex) => {
      addLocation(
        cardId,
        { kind: 'tableau', columnIndex, cardIndex },
        `tableau[${columnIndex}][${cardIndex}]`,
      );
    });
  });

  state.drawPile.forEach((cardId, index) => {
    addLocation(cardId, { kind: 'drawPile', index }, `drawPile[${index}]`);
  });

  state.wastePile.forEach((cardId, index) => {
    addLocation(cardId, { kind: 'wastePile', index }, `wastePile[${index}]`);
  });

  state.foundation.forEach((slot, slotIndex) => {
    if (slot.categoryCardId !== null) {
      addLocation(
        slot.categoryCardId,
        { kind: 'foundation', slotIndex, role: 'category' },
        `foundation[${slotIndex}].categoryCardId`,
      );
    }

    slot.assignedWordIds.forEach((cardId, wordIndex) => {
      addLocation(
        cardId,
        { kind: 'foundation', slotIndex, role: 'word', wordIndex },
        `foundation[${slotIndex}].assignedWordIds[${wordIndex}]`,
      );
    });
  });

  for (const [ownerId, wordIds] of Object.entries(state.savedWordIds)) {
    wordIds.forEach((cardId, wordIndex) => {
      addLocation(
        cardId,
        { kind: 'saved', categoryCardId: ownerId as CardId, wordIndex },
        `savedWordIds.${ownerId}[${wordIndex}]`,
      );
    });
  }

  return locations;
}

/** Removed cards are known, listed once, and not also active; every card is active or removed. */
function validateRemovedCards(
  state: GameState,
  locations: Locations,
  issues: ValidationIssue[],
): void {
  const removed = new Set<string>();
  state.removedCardIds.forEach((cardId, index) => {
    const path = `removedCardIds[${index}]`;
    if (removed.has(cardId)) {
      issues.push(
        validationIssue(
          'REMOVED_CARD_DUPLICATE',
          path,
          `Card "${cardId}" is listed as removed more than once.`,
        ),
      );
    } else {
      removed.add(cardId);
    }

    if (!state.cards[cardId]) {
      issues.push(
        validationIssue(
          'REMOVED_CARD_UNKNOWN',
          path,
          `Removed card "${cardId}" is not in the card registry.`,
        ),
      );
    }
  });

  for (const card of Object.values(state.cards)) {
    const isActive = locations.has(card.id);
    const isRemoved = removed.has(card.id);

    if (isActive && isRemoved) {
      issues.push(
        validationIssue(
          'CARD_REMOVED_AND_ACTIVE',
          `cards.${card.id}`,
          `Card "${card.id}" is both active and removed.`,
        ),
      );
    } else if (!isActive && !isRemoved) {
      issues.push(
        validationIssue(
          'CARD_LOCATION_MISSING',
          `cards.${card.id}`,
          `Card "${card.id}" has no active location and is not removed.`,
        ),
      );
    }
  }
}

/** Completed categories are known, listed once, and have no cards left on the board. */
function validateCompletedCategories(
  state: GameState,
  locations: Locations,
  issues: ValidationIssue[],
): ReadonlySet<string> {
  const completed = new Set<string>();
  state.completedCategoryIds.forEach((categoryId, index) => {
    const path = `completedCategoryIds[${index}]`;
    if (completed.has(categoryId)) {
      issues.push(
        validationIssue(
          'COMPLETED_CATEGORY_DUPLICATE',
          path,
          `Category "${categoryId}" is completed more than once.`,
        ),
      );
    } else {
      completed.add(categoryId);
    }

    if (!state.categories.some((category) => category.id === categoryId)) {
      issues.push(
        validationIssue(
          'COMPLETED_CATEGORY_UNKNOWN',
          path,
          `Completed category "${categoryId}" does not exist.`,
        ),
      );
    }
  });

  for (const categoryId of completed) {
    const hasActiveCards = Object.values(state.cards).some(
      (card) => card.categoryId === categoryId && locations.has(card.id),
    );
    if (hasActiveCards) {
      issues.push(
        validationIssue(
          'COMPLETED_CATEGORY_HAS_ACTIVE_CARDS',
          `completedCategoryIds.${categoryId}`,
          `Completed category "${categoryId}" still has cards on the board.`,
        ),
      );
    }
  }

  return completed;
}

/** The draw pile is face-down, the waste pile face-up, and the tableau columns are well formed. */
function validatePileFaceStates(state: GameState, issues: ValidationIssue[]): void {
  state.drawPile.forEach((cardId, index) => {
    const card = state.cards[cardId];
    if (card && card.faceUp) {
      issues.push(
        validationIssue(
          'DRAW_PILE_CARD_FACE_UP',
          `drawPile[${index}]`,
          'Draw pile cards must be face-down.',
        ),
      );
    }
  });

  state.wastePile.forEach((cardId, index) => {
    const card = state.cards[cardId];
    if (card && !card.faceUp) {
      issues.push(
        validationIssue(
          'WASTE_CARD_FACE_DOWN',
          `wastePile[${index}]`,
          'Waste pile cards must be face-up.',
        ),
      );
    }
  });

  validateTableauColumnInvariants(
    state.tableau,
    (cardId) => state.cards[cardId],
    issues,
    (cardId) => isLocked(state, cardId),
  );
}

function validateStatusConsistency(
  state: GameState,
  level: LevelDefinition,
  completed: ReadonlySet<string>,
  issues: ValidationIssue[],
): void {
  const allCategoriesComplete = level.categories.every((category) => completed.has(category.id));
  const expectedStatus = allCategoriesComplete
    ? GAME_STATUS.LEVEL_COMPLETED
    : state.movesRemaining === 0
      ? GAME_STATUS.OUT_OF_MOVES
      : GAME_STATUS.PLAYING;

  if (state.status !== expectedStatus) {
    issues.push(
      validationIssue(
        'STATUS_INCONSISTENT',
        'status',
        `Status should be ${expectedStatus} for this state.`,
      ),
    );
  }
}

function validateInvariants(state: GameState, level: LevelDefinition): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  validateLevelAlignment(state, level, issues);
  const locations = validateCardLocations(state, issues);
  validateRemovedCards(state, locations, issues);
  const completed = validateCompletedCategories(state, locations, issues);
  validateFoundationInvariants(state, issues);
  validateSavedWords(state, issues);
  validatePileFaceStates(state, issues);
  validateStateLocks(state, issues);
  validateStatusConsistency(state, level, completed, issues);

  return issues;
}

/**
 * Validates an untrusted game state against a level definition and returns the typed state.
 *
 * The shape is checked first, then every invariant from `docs/game-rules.md` section 11.
 */
export function validateGameState(
  input: unknown,
  level: LevelDefinition,
): GameStateValidationResult {
  const shape = parseGameStateShape(input);
  if (!shape.ok) {
    return shape;
  }

  const issues = validateInvariants(shape.state, level);
  if (issues.length > 0) {
    return { ok: false, issues };
  }

  return { ok: true, state: shape.state };
}

export function isGameState(input: unknown, level: LevelDefinition): input is GameState {
  return validateGameState(input, level).ok;
}
