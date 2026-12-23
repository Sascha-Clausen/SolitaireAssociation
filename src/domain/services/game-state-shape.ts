import type { Card, CategoryCard, WordCard } from '../entities/card';
import type { Category } from '../entities/category';
import { createEmptyFoundationSlot, type FoundationSlot } from '../entities/foundation-slot';
import type { CardRegistry, GameState, SavedWordIds } from '../models/game-state';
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
import { parseCategoryId, type CategoryId } from '../value-objects/category-id';
import { GAME_STATUS, parseGameStatus, type GameStatus } from '../value-objects/game-status';
import { parseLocks } from './lock-parsing';
import { parseCardIdList, parseCardIds } from './validation-helpers';

export type GameStateShapeResult =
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

    return parseCardIds(rawColumn, columnPath, issues);
  });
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

    let assignedWordIds: CardId[] = [];
    if (!Array.isArray(rawSlot.assignedWordIds)) {
      issues.push(
        validationIssue(
          'FOUNDATION_SLOT_INVALID',
          `${slotPath}.assignedWordIds`,
          'assignedWordIds must be an array.',
        ),
      );
    } else {
      assignedWordIds = parseCardIds(
        rawSlot.assignedWordIds,
        `${slotPath}.assignedWordIds`,
        issues,
      );
    }

    return { categoryCardId, assignedWordIds };
  });
}

function parseSavedWordIds(value: unknown, issues: ValidationIssue[]): SavedWordIds {
  const savedWordIds = Object.create(null) as Record<CardId, readonly CardId[]>;
  if (!isRecord(value)) {
    issues.push(
      validationIssue(
        'STATE_SAVED_WORDS_INVALID',
        'savedWordIds',
        'savedWordIds must be an object keyed by category card ID.',
      ),
    );
    return savedWordIds;
  }

  for (const [key, rawWordIds] of Object.entries(value)) {
    const path = `savedWordIds.${key}`;
    const ownerId = parseCardId(key, path);
    if (!ownerId.ok) {
      issues.push(...ownerId.issues);
      continue;
    }

    const wordIds = parseCardIdList(rawWordIds, path, 'STATE_SAVED_WORDS_INVALID', issues);
    if (Array.isArray(rawWordIds) && rawWordIds.length === 0) {
      issues.push(
        validationIssue('STATE_SAVED_WORDS_INVALID', path, 'A saved word list cannot be empty.'),
      );
    }
    savedWordIds[ownerId.value] = wordIds;
  }

  return savedWordIds;
}

/** Checks the structure of an untrusted game state and builds a typed `GameState` from it. */
export function parseGameStateShape(input: unknown): GameStateShapeResult {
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
  const drawPile = parseCardIdList(input.drawPile, 'drawPile', 'STATE_DRAW_PILE_INVALID', issues);
  const wastePile = parseCardIdList(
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
  const removedCardIds = parseCardIdList(
    input.removedCardIds,
    'removedCardIds',
    'STATE_REMOVED_CARDS_INVALID',
    issues,
  );

  const locks = parseLocks(input.locks, 'locks', 'STATE_LOCKS_INVALID', issues);
  const collectedKeyIds = parseCardIdList(
    input.collectedKeyIds,
    'collectedKeyIds',
    'STATE_COLLECTED_KEYS_INVALID',
    issues,
  );
  const savedWordIds = parseSavedWordIds(input.savedWordIds, issues);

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
      locks,
      collectedKeyIds,
      savedWordIds,
    },
  };
}
