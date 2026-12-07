import type { CategoryCard, Card, WordCard } from '../entities/card';
import type { Category } from '../entities/category';
import type { LevelDefinition } from '../models/level-definition';
import {
  isNonEmptyString,
  isPositiveInteger,
  isRecord,
  validationIssue,
  type ValidationIssue,
  type ValidationIssueCode,
} from '../models/validation';
import { parseCardId, type CardId } from '../value-objects/card-id';
import { parseCategoryId, type CategoryId } from '../value-objects/category-id';

export type LevelValidationResult =
  | { readonly ok: true; readonly level: LevelDefinition }
  | { readonly ok: false; readonly issues: readonly ValidationIssue[] };

function readNonEmptyString(
  value: unknown,
  path: string,
  code: ValidationIssueCode,
  message: string,
  issues: ValidationIssue[],
): string | undefined {
  if (!isNonEmptyString(value)) {
    issues.push(validationIssue(code, path, message));
    return undefined;
  }
  return value;
}

function readPositiveInteger(
  value: unknown,
  path: string,
  code: ValidationIssueCode,
  message: string,
  issues: ValidationIssue[],
): number | undefined {
  if (!isPositiveInteger(value)) {
    issues.push(validationIssue(code, path, message));
    return undefined;
  }
  return value;
}

function readArray(
  value: unknown,
  path: string,
  code: ValidationIssueCode,
  message: string,
  issues: ValidationIssue[],
): unknown[] | undefined {
  if (!Array.isArray(value)) {
    issues.push(validationIssue(code, path, message));
    return undefined;
  }
  return value;
}

/**
 * Validates an untrusted level definition and returns a typed `LevelDefinition`.
 *
 * Validation reports every independent issue it can find rather than stopping at the first
 * one, so authoring mistakes are fixed in a single pass.
 */
export function validateLevelDefinition(input: unknown): LevelValidationResult {
  const issues: ValidationIssue[] = [];

  if (!isRecord(input)) {
    return {
      ok: false,
      issues: [validationIssue('LEVEL_NOT_OBJECT', 'level', 'Level definition must be an object.')],
    };
  }

  const id = readNonEmptyString(
    input.id,
    'id',
    'LEVEL_ID_INVALID',
    'Level ID must be a non-empty string.',
    issues,
  );
  const name = readNonEmptyString(
    input.name,
    'name',
    'LEVEL_NAME_INVALID',
    'Level name must be a non-empty string.',
    issues,
  );
  const moves = readPositiveInteger(
    input.moves,
    'moves',
    'LEVEL_MOVES_INVALID',
    'Level moves must be a positive integer.',
    issues,
  );
  const foundationSlots = readPositiveInteger(
    input.foundationSlots,
    'foundationSlots',
    'LEVEL_FOUNDATION_SLOTS_INVALID',
    'Foundation slots must be a positive integer.',
    issues,
  );

  const rawCategories = readArray(
    input.categories,
    'categories',
    'LEVEL_CATEGORIES_INVALID',
    'Categories must be an array.',
    issues,
  );
  const rawCards = readArray(
    input.cards,
    'cards',
    'LEVEL_CARDS_INVALID',
    'Cards must be an array.',
    issues,
  );
  const rawTableau = readArray(
    input.tableau,
    'tableau',
    'LEVEL_TABLEAU_INVALID',
    'Tableau must be an array of columns.',
    issues,
  );
  const rawDrawPile = readArray(
    input.drawPile,
    'drawPile',
    'LEVEL_DRAW_PILE_INVALID',
    'Draw pile must be an array of card IDs.',
    issues,
  );

  if (rawCategories !== undefined && rawCategories.length === 0) {
    issues.push(
      validationIssue('LEVEL_CATEGORIES_INVALID', 'categories', 'A level needs a category.'),
    );
  }
  if (rawCards !== undefined && rawCards.length === 0) {
    issues.push(validationIssue('LEVEL_CARDS_INVALID', 'cards', 'A level needs cards.'));
  }
  if (rawTableau !== undefined && rawTableau.length === 0) {
    issues.push(
      validationIssue('LEVEL_TABLEAU_INVALID', 'tableau', 'A level needs a tableau column.'),
    );
  }
  if (rawDrawPile !== undefined && rawDrawPile.length === 0) {
    issues.push(
      validationIssue('LEVEL_DRAW_PILE_EMPTY', 'drawPile', 'The draw pile must contain a card.'),
    );
  }

  const categories: Category[] = [];
  const categoryById = new Map<string, Category>();
  const categoryIds = new Set<string>();
  const categoryNames = new Set<string>();

  if (rawCategories) {
    rawCategories.forEach((rawCategory, index) => {
      const path = `categories[${index}]`;
      if (!isRecord(rawCategory)) {
        issues.push(validationIssue('CATEGORY_INVALID', path, 'Category must be an object.'));
        return;
      }

      const parsedId = parseCategoryId(rawCategory.id, `${path}.id`);
      let categoryId: CategoryId | undefined;
      if (!parsedId.ok) {
        issues.push(...parsedId.issues);
      } else if (categoryIds.has(parsedId.value)) {
        issues.push(
          validationIssue(
            'CATEGORY_ID_DUPLICATE',
            `${path}.id`,
            `Category ID "${parsedId.value}" is duplicated.`,
          ),
        );
      } else {
        categoryIds.add(parsedId.value);
        categoryId = parsedId.value;
      }

      const categoryName = readNonEmptyString(
        rawCategory.name,
        `${path}.name`,
        'CATEGORY_NAME_INVALID',
        'Category name must be a non-empty string.',
        issues,
      );
      if (categoryName !== undefined) {
        const nameKey = categoryName.toLowerCase();
        if (categoryNames.has(nameKey)) {
          issues.push(
            validationIssue(
              'CATEGORY_NAME_DUPLICATE',
              `${path}.name`,
              `Category name "${categoryName}" is duplicated.`,
            ),
          );
        } else {
          categoryNames.add(nameKey);
        }
      }

      const requiredCount = readPositiveInteger(
        rawCategory.requiredCount,
        `${path}.requiredCount`,
        'CATEGORY_REQUIRED_COUNT_INVALID',
        'Category requiredCount must be a positive integer.',
        issues,
      );

      if (categoryId && categoryName !== undefined && requiredCount !== undefined) {
        const category: Category = { id: categoryId, name: categoryName, requiredCount };
        categories.push(category);
        categoryById.set(categoryId, category);
      }
    });
  }

  const cards: Card[] = [];
  const cardById = new Map<string, Card>();
  const cardIds = new Set<string>();
  const wordTexts = new Set<string>();

  if (rawCards) {
    rawCards.forEach((rawCard, index) => {
      const path = `cards[${index}]`;
      if (!isRecord(rawCard)) {
        issues.push(validationIssue('CARD_INVALID', path, 'Card must be an object.'));
        return;
      }

      const parsedId = parseCardId(rawCard.id, `${path}.id`);
      let cardId: CardId | undefined;
      if (!parsedId.ok) {
        issues.push(...parsedId.issues);
      } else if (cardIds.has(parsedId.value)) {
        issues.push(
          validationIssue(
            'CARD_ID_DUPLICATE',
            `${path}.id`,
            `Card ID "${parsedId.value}" is duplicated.`,
          ),
        );
      } else {
        cardIds.add(parsedId.value);
        cardId = parsedId.value;
      }

      if (rawCard.type !== 'word' && rawCard.type !== 'category') {
        issues.push(
          validationIssue(
            'CARD_TYPE_INVALID',
            `${path}.type`,
            'Card type must be "word" or "category".',
          ),
        );
      }

      const parsedCategoryId = parseCategoryId(rawCard.categoryId, `${path}.categoryId`);
      let categoryId: CategoryId | undefined;
      if (!parsedCategoryId.ok) {
        issues.push(...parsedCategoryId.issues);
      } else if (!categoryById.has(parsedCategoryId.value)) {
        issues.push(
          validationIssue(
            'CARD_CATEGORY_UNKNOWN',
            `${path}.categoryId`,
            `Card references unknown category "${parsedCategoryId.value}".`,
          ),
        );
      } else {
        categoryId = parsedCategoryId.value;
      }

      let faceUp: boolean | undefined;
      if (typeof rawCard.faceUp !== 'boolean') {
        issues.push(
          validationIssue('CARD_FACE_UP_INVALID', `${path}.faceUp`, 'faceUp must be a boolean.'),
        );
      } else {
        faceUp = rawCard.faceUp;
      }

      if (rawCard.type === 'word') {
        const text = readNonEmptyString(
          rawCard.text,
          `${path}.text`,
          'CARD_TEXT_INVALID',
          'Word card text must be a non-empty string.',
          issues,
        );
        if (text !== undefined) {
          const textKey = text.toLowerCase();
          if (wordTexts.has(textKey)) {
            issues.push(
              validationIssue(
                'CARD_WORD_TEXT_DUPLICATE',
                `${path}.text`,
                `Word text "${text}" is duplicated.`,
              ),
            );
          } else {
            wordTexts.add(textKey);
          }
        }

        if (cardId && categoryId && text !== undefined && faceUp !== undefined) {
          const card: WordCard = {
            id: cardId,
            type: 'word',
            categoryId,
            text,
            faceUp,
          };
          cards.push(card);
          cardById.set(cardId, card);
        }
      } else if (rawCard.type === 'category') {
        const cardName = readNonEmptyString(
          rawCard.name,
          `${path}.name`,
          'CARD_NAME_INVALID',
          'Category card name must be a non-empty string.',
          issues,
        );
        if (cardName !== undefined && categoryId) {
          const category = categoryById.get(categoryId);
          if (category && cardName !== category.name) {
            issues.push(
              validationIssue(
                'CARD_NAME_MISMATCH',
                `${path}.name`,
                `Category card name "${cardName}" does not match category name "${category.name}".`,
              ),
            );
          }
        }

        if (cardId && categoryId && cardName !== undefined && faceUp !== undefined) {
          const card: CategoryCard = {
            id: cardId,
            type: 'category',
            categoryId,
            name: cardName,
            faceUp,
          };
          cards.push(card);
          cardById.set(cardId, card);
        }
      }
    });
  }

  for (const category of categories) {
    const categoryCards = cards.filter(
      (card) => card.type === 'category' && card.categoryId === category.id,
    );
    const wordCards = cards.filter(
      (card) => card.type === 'word' && card.categoryId === category.id,
    );

    if (categoryCards.length === 0) {
      issues.push(
        validationIssue(
          'CATEGORY_CARD_MISSING',
          `categories.${category.id}`,
          `Category "${category.id}" needs exactly one category card.`,
        ),
      );
    } else if (categoryCards.length > 1) {
      issues.push(
        validationIssue(
          'CATEGORY_CARD_DUPLICATE',
          `categories.${category.id}`,
          `Category "${category.id}" has more than one category card.`,
        ),
      );
    }

    if (wordCards.length !== category.requiredCount) {
      issues.push(
        validationIssue(
          'CATEGORY_WORD_COUNT_MISMATCH',
          `categories.${category.id}`,
          `Category "${category.id}" needs ${category.requiredCount} words but has ${wordCards.length}.`,
        ),
      );
    }
  }

  const placedAt = new Map<string, string>();
  const tableau: CardId[][] = [];
  const drawPile: CardId[] = [];

  const recordPlacement = (cardId: CardId, path: string) => {
    if (!cardIds.has(cardId)) {
      issues.push(
        validationIssue(
          'CARD_PLACED_UNKNOWN',
          path,
          `Placed card "${cardId}" is not defined in the card list.`,
        ),
      );
    }

    const firstPath = placedAt.get(cardId);
    if (firstPath !== undefined) {
      issues.push(
        validationIssue(
          'CARD_PLACED_MULTIPLE_TIMES',
          path,
          `Card "${cardId}" is already placed at ${firstPath}.`,
        ),
      );
    } else {
      placedAt.set(cardId, path);
    }
  };

  if (rawTableau) {
    rawTableau.forEach((rawColumn, columnIndex) => {
      const columnPath = `tableau[${columnIndex}]`;
      if (!Array.isArray(rawColumn)) {
        issues.push(
          validationIssue(
            'TABLEAU_COLUMN_INVALID',
            columnPath,
            'Each tableau column must be an array of card IDs.',
          ),
        );
        return;
      }

      const column: CardId[] = [];
      rawColumn.forEach((rawCardId, cardIndex) => {
        const path = `${columnPath}[${cardIndex}]`;
        const parsed = parseCardId(rawCardId, path);
        if (!parsed.ok) {
          issues.push(...parsed.issues);
          return;
        }

        column.push(parsed.value);
        recordPlacement(parsed.value, path);
      });
      tableau.push(column);
    });
  }

  if (rawDrawPile) {
    rawDrawPile.forEach((rawCardId, index) => {
      const path = `drawPile[${index}]`;
      const parsed = parseCardId(rawCardId, path);
      if (!parsed.ok) {
        issues.push(...parsed.issues);
        return;
      }

      drawPile.push(parsed.value);
      recordPlacement(parsed.value, path);

      const card = cardById.get(parsed.value);
      if (card && card.faceUp) {
        issues.push(
          validationIssue('DRAW_PILE_CARD_FACE_UP', path, 'Draw pile cards must start face-down.'),
        );
      }
    });
  }

  for (const card of cards) {
    if (!placedAt.has(card.id)) {
      issues.push(
        validationIssue(
          'CARD_UNPLACED',
          `cards.${card.id}`,
          `Card "${card.id}" is defined but never placed.`,
        ),
      );
    }
  }

  tableau.forEach((column, columnIndex) => {
    if (column.length === 0) {
      return;
    }

    const topIndex = column.length - 1;
    const topCard = cardById.get(column[topIndex]);
    if (topCard && !topCard.faceUp) {
      issues.push(
        validationIssue(
          'TABLEAU_TOP_CARD_FACE_DOWN',
          `tableau[${columnIndex}][${topIndex}]`,
          'A non-empty tableau column must have a face-up top card.',
        ),
      );
    }

    let seenFaceUp = false;
    column.forEach((cardId, cardIndex) => {
      const card = cardById.get(cardId);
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

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  return {
    ok: true,
    level: {
      id: id as string,
      name: name as string,
      moves: moves as number,
      foundationSlots: foundationSlots as number,
      categories,
      cards,
      tableau,
      drawPile,
    },
  };
}
