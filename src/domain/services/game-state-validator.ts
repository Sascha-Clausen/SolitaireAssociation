import type { Card, CategoryCard, WordCard } from '../entities/card';
import type { Category } from '../entities/category';
import { createEmptyFoundationSlot, type FoundationSlot } from '../entities/foundation-slot';
import type { CardRegistry, GameState } from '../models/game-state';
import type { LevelDefinition } from '../models/level-definition';
import {
  isNonEmptyString,
  isNonNegativeInteger,
  isPositiveInteger,
  isRecord,
  validationIssue,
  type ValidationIssue,
  type ValidationIssueCode,
} from '../models/validation';
import { parseCardId, type CardId } from '../value-objects/card-id';
import type { CardLocation } from '../value-objects/card-location';
import { parseCategoryId, type CategoryId } from '../value-objects/category-id';
import { GAME_STATUS, parseGameStatus, type GameStatus } from '../value-objects/game-status';

export type GameStateValidationResult =
  | { readonly ok: true; readonly state: GameState }
  | { readonly ok: false; readonly issues: readonly ValidationIssue[] };

type ShapeResult =
  | { readonly ok: true; readonly state: GameState }
  | { readonly ok: false; readonly issues: readonly ValidationIssue[] };

function parseStateCategories(value: unknown, issues: ValidationIssue[]): Category[] {
  if (!Array.isArray(value)) {
    issues.push(
      validationIssue(
        'STATE_CATEGORIES_INVALID',
        'categories',
        'State categories must be an array.',
      ),
    );
    return [];
  }

  const categories: Category[] = [];
  value.forEach((rawCategory, index) => {
    const path = `categories[${index}]`;
    if (!isRecord(rawCategory)) {
      issues.push(validationIssue('STATE_CATEGORIES_INVALID', path, 'Category must be an object.'));
      return;
    }

    const parsedId = parseCategoryId(rawCategory.id, `${path}.id`);
    if (!parsedId.ok) {
      issues.push(...parsedId.issues);
      return;
    }

    if (!isNonEmptyString(rawCategory.name)) {
      issues.push(
        validationIssue(
          'STATE_CATEGORIES_INVALID',
          `${path}.name`,
          'Category name must be a non-empty string.',
        ),
      );
      return;
    }

    if (!isPositiveInteger(rawCategory.requiredCount)) {
      issues.push(
        validationIssue(
          'STATE_CATEGORIES_INVALID',
          `${path}.requiredCount`,
          'Category requiredCount must be a positive integer.',
        ),
      );
      return;
    }

    categories.push({
      id: parsedId.value,
      name: rawCategory.name,
      requiredCount: rawCategory.requiredCount,
    });
  });

  return categories;
}

function parseCardRegistry(value: unknown, issues: ValidationIssue[]): CardRegistry {
  if (!isRecord(value)) {
    issues.push(
      validationIssue(
        'STATE_CARDS_INVALID',
        'cards',
        'State cards must be an object keyed by card ID.',
      ),
    );
    return {};
  }

  const registry = Object.create(null) as Record<string, Card>;
  for (const [key, rawCard] of Object.entries(value)) {
    const path = `cards.${key}`;
    if (!isRecord(rawCard)) {
      issues.push(validationIssue('STATE_CARDS_INVALID', path, 'Card must be an object.'));
      continue;
    }

    const parsedId = parseCardId(rawCard.id, `${path}.id`);
    if (!parsedId.ok) {
      issues.push(...parsedId.issues);
      continue;
    }

    if (parsedId.value !== key) {
      issues.push(
        validationIssue(
          'CARD_REGISTRY_KEY_MISMATCH',
          path,
          `Card registry key "${key}" does not match card ID "${parsedId.value}".`,
        ),
      );
      continue;
    }

    const parsedCategoryId = parseCategoryId(rawCard.categoryId, `${path}.categoryId`);
    if (!parsedCategoryId.ok) {
      issues.push(...parsedCategoryId.issues);
      continue;
    }

    if (typeof rawCard.faceUp !== 'boolean') {
      issues.push(
        validationIssue('STATE_CARDS_INVALID', `${path}.faceUp`, 'faceUp must be a boolean.'),
      );
      continue;
    }

    if (rawCard.type === 'word') {
      if (!isNonEmptyString(rawCard.text)) {
        issues.push(
          validationIssue(
            'STATE_CARDS_INVALID',
            `${path}.text`,
            'Word card text must be a non-empty string.',
          ),
        );
        continue;
      }

      const wordCard: WordCard = {
        id: parsedId.value,
        type: 'word',
        categoryId: parsedCategoryId.value,
        text: rawCard.text,
        faceUp: rawCard.faceUp,
      };
      registry[key] = wordCard;
    } else if (rawCard.type === 'category') {
      if (!isNonEmptyString(rawCard.name)) {
        issues.push(
          validationIssue(
            'STATE_CARDS_INVALID',
            `${path}.name`,
            'Category card name must be a non-empty string.',
          ),
        );
        continue;
      }

      const categoryCard: CategoryCard = {
        id: parsedId.value,
        type: 'category',
        categoryId: parsedCategoryId.value,
        name: rawCard.name,
        faceUp: rawCard.faceUp,
      };
      registry[key] = categoryCard;
    } else {
      issues.push(
        validationIssue(
          'CARD_TYPE_INVALID',
          `${path}.type`,
          'Card type must be "word" or "category".',
        ),
      );
    }
  }

  return registry;
}

function parseTableau(value: unknown, issues: ValidationIssue[]): CardId[][] {
  if (!Array.isArray(value)) {
    issues.push(
      validationIssue('STATE_TABLEAU_INVALID', 'tableau', 'State tableau must be an array.'),
    );
    return [];
  }

  return value.map((rawColumn, columnIndex) => {
    const columnPath = `tableau[${columnIndex}]`;
    if (!Array.isArray(rawColumn)) {
      issues.push(
        validationIssue(
          'STATE_TABLEAU_INVALID',
          columnPath,
          'Each tableau column must be an array of card IDs.',
        ),
      );
      return [];
    }

    const column: CardId[] = [];
    rawColumn.forEach((rawCardId, cardIndex) => {
      const parsed = parseCardId(rawCardId, `${columnPath}[${cardIndex}]`);
      if (!parsed.ok) {
        issues.push(...parsed.issues);
        return;
      }
      column.push(parsed.value);
    });
    return column;
  });
}

function parseCardIdArray(
  value: unknown,
  path: string,
  code: ValidationIssueCode,
  issues: ValidationIssue[],
): CardId[] {
  if (!Array.isArray(value)) {
    issues.push(validationIssue(code, path, `${path} must be an array of card IDs.`));
    return [];
  }

  const result: CardId[] = [];
  value.forEach((rawCardId, index) => {
    const parsed = parseCardId(rawCardId, `${path}[${index}]`);
    if (!parsed.ok) {
      issues.push(...parsed.issues);
      return;
    }
    result.push(parsed.value);
  });
  return result;
}

function parseCategoryIdArray(
  value: unknown,
  path: string,
  code: ValidationIssueCode,
  issues: ValidationIssue[],
): CategoryId[] {
  if (!Array.isArray(value)) {
    issues.push(validationIssue(code, path, `${path} must be an array of category IDs.`));
    return [];
  }

  const result: CategoryId[] = [];
  value.forEach((rawCategoryId, index) => {
    const parsed = parseCategoryId(rawCategoryId, `${path}[${index}]`);
    if (!parsed.ok) {
      issues.push(...parsed.issues);
      return;
    }
    result.push(parsed.value);
  });
  return result;
}

function parseFoundation(value: unknown, issues: ValidationIssue[]): FoundationSlot[] {
  if (!Array.isArray(value)) {
    issues.push(
      validationIssue(
        'STATE_FOUNDATION_INVALID',
        'foundation',
        'State foundation must be an array of slots.',
      ),
    );
    return [];
  }

  return value.map((rawSlot, slotIndex) => {
    const slotPath = `foundation[${slotIndex}]`;
    if (!isRecord(rawSlot)) {
      issues.push(
        validationIssue('FOUNDATION_SLOT_INVALID', slotPath, 'Foundation slot must be an object.'),
      );
      return createEmptyFoundationSlot();
    }

    let categoryCardId: CardId | null = null;
    if (rawSlot.categoryCardId !== null) {
      const parsed = parseCardId(rawSlot.categoryCardId, `${slotPath}.categoryCardId`);
      if (!parsed.ok) {
        issues.push(...parsed.issues);
      } else {
        categoryCardId = parsed.value;
      }
    }

    const assignedWordIds: CardId[] = [];
    if (!Array.isArray(rawSlot.assignedWordIds)) {
      issues.push(
        validationIssue(
          'FOUNDATION_SLOT_INVALID',
          `${slotPath}.assignedWordIds`,
          'assignedWordIds must be an array.',
        ),
      );
    } else {
      rawSlot.assignedWordIds.forEach((rawWordId, wordIndex) => {
        const parsed = parseCardId(rawWordId, `${slotPath}.assignedWordIds[${wordIndex}]`);
        if (!parsed.ok) {
          issues.push(...parsed.issues);
          return;
        }
        assignedWordIds.push(parsed.value);
      });
    }

    return { categoryCardId, assignedWordIds };
  });
}

function parseGameStateShape(input: unknown): ShapeResult {
  const issues: ValidationIssue[] = [];

  if (!isRecord(input)) {
    return {
      ok: false,
      issues: [validationIssue('GAME_STATE_NOT_OBJECT', 'state', 'Game state must be an object.')],
    };
  }

  let levelId: string | undefined;
  if (!isNonEmptyString(input.levelId)) {
    issues.push(
      validationIssue('STATE_LEVEL_ID_INVALID', 'levelId', 'levelId must be a non-empty string.'),
    );
  } else {
    levelId = input.levelId;
  }

  const parsedStatus = parseGameStatus(input.status, 'status');
  if (!parsedStatus.ok) {
    issues.push(...parsedStatus.issues);
  }

  const movesRemaining = input.movesRemaining;
  if (!isNonNegativeInteger(movesRemaining)) {
    issues.push(
      validationIssue(
        'MOVES_REMAINING_INVALID',
        'movesRemaining',
        'movesRemaining must be a non-negative integer.',
      ),
    );
  }

  const categories = parseStateCategories(input.categories, issues);
  const cards = parseCardRegistry(input.cards, issues);
  const tableau = parseTableau(input.tableau, issues);
  const drawPile = parseCardIdArray(input.drawPile, 'drawPile', 'STATE_DRAW_PILE_INVALID', issues);
  const wastePile = parseCardIdArray(
    input.wastePile,
    'wastePile',
    'STATE_WASTE_PILE_INVALID',
    issues,
  );
  const foundation = parseFoundation(input.foundation, issues);
  const completedCategoryIds = parseCategoryIdArray(
    input.completedCategoryIds,
    'completedCategoryIds',
    'STATE_COMPLETED_CATEGORIES_INVALID',
    issues,
  );
  const removedCardIds = parseCardIdArray(
    input.removedCardIds,
    'removedCardIds',
    'STATE_REMOVED_CARDS_INVALID',
    issues,
  );

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  const status: GameStatus = parsedStatus.ok ? parsedStatus.value : GAME_STATUS.PLAYING;

  return {
    ok: true,
    state: {
      levelId: levelId as string,
      status,
      categories,
      cards,
      tableau,
      drawPile,
      wastePile,
      foundation,
      completedCategoryIds,
      removedCardIds,
      movesRemaining: movesRemaining as number,
    },
  };
}

function categoriesMatch(
  stateCategories: readonly Category[],
  levelCategories: readonly Category[],
): boolean {
  if (stateCategories.length !== levelCategories.length) {
    return false;
  }

  const expectedById = new Map(levelCategories.map((category) => [category.id, category]));
  const seen = new Set<string>();
  return stateCategories.every((category) => {
    if (seen.has(category.id)) {
      return false;
    }
    seen.add(category.id);

    const expected = expectedById.get(category.id);
    return (
      expected !== undefined &&
      expected.name === category.name &&
      expected.requiredCount === category.requiredCount
    );
  });
}

function cardsMatch(registry: CardRegistry, levelCards: readonly Card[]): boolean {
  const cards = Object.values(registry);
  if (cards.length !== levelCards.length) {
    return false;
  }

  const expectedById = new Map(levelCards.map((card) => [card.id, card]));
  return cards.every((card) => {
    const expected = expectedById.get(card.id);
    if (!expected || expected.type !== card.type || expected.categoryId !== card.categoryId) {
      return false;
    }

    return card.type === 'word'
      ? card.text === (expected as WordCard).text
      : card.name === (expected as CategoryCard).name;
  });
}

function validateInvariants(state: GameState, level: LevelDefinition): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (state.levelId !== level.id) {
    issues.push(
      validationIssue(
        'LEVEL_MISMATCH',
        'levelId',
        `Game state belongs to "${state.levelId}", not "${level.id}".`,
      ),
    );
  }

  if (!categoriesMatch(state.categories, level.categories)) {
    issues.push(
      validationIssue(
        'CATEGORIES_MISMATCH',
        'categories',
        'Game state categories do not match the level definition.',
      ),
    );
  }

  if (!cardsMatch(state.cards, level.cards)) {
    issues.push(
      validationIssue(
        'CARDS_MISMATCH',
        'cards',
        'Game state card definitions do not match the level definition.',
      ),
    );
  }

  if (state.tableau.length !== level.tableau.length) {
    issues.push(
      validationIssue(
        'TABLEAU_LENGTH_INVALID',
        'tableau',
        `Game state has ${state.tableau.length} columns; the level defines ${level.tableau.length}.`,
      ),
    );
  }

  if (state.foundation.length !== level.foundationSlots) {
    issues.push(
      validationIssue(
        'FOUNDATION_LENGTH_INVALID',
        'foundation',
        `Game state has ${state.foundation.length} foundation slots; the level defines ${level.foundationSlots}.`,
      ),
    );
  }

  for (const card of Object.values(state.cards)) {
    if (!state.categories.some((category) => category.id === card.categoryId)) {
      issues.push(
        validationIssue(
          'CARD_CATEGORY_UNKNOWN',
          `cards.${card.id}.categoryId`,
          `Card "${card.id}" references unknown category "${card.categoryId}".`,
        ),
      );
    }
  }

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

  state.foundation.forEach((slot, slotIndex) => {
    const slotPath = `foundation[${slotIndex}]`;
    const categoryCard =
      slot.categoryCardId !== null ? state.cards[slot.categoryCardId] : undefined;
    let activeCategoryId: CategoryId | undefined;

    if (slot.categoryCardId !== null) {
      if (!categoryCard) {
        issues.push(
          validationIssue(
            'FOUNDATION_CATEGORY_CARD_INVALID',
            `${slotPath}.categoryCardId`,
            `Foundation category card "${slot.categoryCardId}" is not in the card registry.`,
          ),
        );
      } else if (categoryCard.type !== 'category') {
        issues.push(
          validationIssue(
            'FOUNDATION_CATEGORY_CARD_INVALID',
            `${slotPath}.categoryCardId`,
            'A foundation slot can only be activated with a category card.',
          ),
        );
      } else {
        activeCategoryId = categoryCard.categoryId;
        if (!categoryCard.faceUp) {
          issues.push(
            validationIssue(
              'FOUNDATION_CARD_FACE_DOWN',
              `${slotPath}.categoryCardId`,
              'Foundation cards must be face-up.',
            ),
          );
        }
      }
    }

    if (slot.categoryCardId === null && slot.assignedWordIds.length > 0) {
      issues.push(
        validationIssue(
          'FOUNDATION_WORD_WITHOUT_CATEGORY',
          `${slotPath}.assignedWordIds`,
          'Words cannot be assigned to a slot without an active category card.',
        ),
      );
    }

    slot.assignedWordIds.forEach((wordId, wordIndex) => {
      const wordPath = `${slotPath}.assignedWordIds[${wordIndex}]`;
      const word = state.cards[wordId];

      if (!word) {
        issues.push(
          validationIssue(
            'FOUNDATION_WORD_INVALID',
            wordPath,
            `Assigned word "${wordId}" is not in the card registry.`,
          ),
        );
        return;
      }

      if (word.type !== 'word') {
        issues.push(
          validationIssue(
            'FOUNDATION_WORD_INVALID',
            wordPath,
            'Only word cards can be assigned to a category.',
          ),
        );
        return;
      }

      if (!word.faceUp) {
        issues.push(
          validationIssue(
            'FOUNDATION_CARD_FACE_DOWN',
            wordPath,
            'Foundation cards must be face-up.',
          ),
        );
      }

      if (activeCategoryId !== undefined && word.categoryId !== activeCategoryId) {
        issues.push(
          validationIssue(
            'FOUNDATION_WORD_CATEGORY_MISMATCH',
            wordPath,
            `Word "${word.id}" does not belong to the active category.`,
          ),
        );
      }
    });

    if (activeCategoryId !== undefined) {
      const category = state.categories.find((candidate) => candidate.id === activeCategoryId);
      if (category && slot.assignedWordIds.length > category.requiredCount) {
        issues.push(
          validationIssue(
            'FOUNDATION_TOO_MANY_WORDS',
            `${slotPath}.assignedWordIds`,
            `Category "${category.id}" has more assigned words than required.`,
          ),
        );
      }
    }
  });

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

  state.tableau.forEach((column, columnIndex) => {
    if (column.length > 0) {
      const topIndex = column.length - 1;
      const topCard = state.cards[column[topIndex]];
      if (topCard && !topCard.faceUp) {
        issues.push(
          validationIssue(
            'TABLEAU_TOP_CARD_FACE_DOWN',
            `tableau[${columnIndex}][${topIndex}]`,
            'A non-empty tableau column must have a face-up top card.',
          ),
        );
      }
    }

    let seenFaceUp = false;
    column.forEach((cardId, cardIndex) => {
      const card = state.cards[cardId];
      if (!card) {
        return;
      }

      if (card.faceUp) {
        seenFaceUp = true;
      } else if (seenFaceUp) {
        issues.push(
          validationIssue(
            'TABLEAU_FACE_UP_BELOW_FACE_DOWN',
            `tableau[${columnIndex}][${cardIndex}]`,
            'Face-up cards must not appear below face-down cards in a column.',
          ),
        );
      }

      if (card.faceUp && card.type === 'category' && cardIndex !== column.length - 1) {
        issues.push(
          validationIssue(
            'TABLEAU_CATEGORY_NOT_TOP',
            `tableau[${columnIndex}][${cardIndex}]`,
            'A face-up category card must be the top card of its column.',
          ),
        );
      }
    });
  });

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
