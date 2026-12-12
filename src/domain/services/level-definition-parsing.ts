import type { CategoryCard, Card, WordCard } from '../entities/card';
import type { Category } from '../entities/category';
import { isRecord, validationIssue, type ValidationIssue } from '../models/validation';
import { parseCardId, type CardId } from '../value-objects/card-id';
import { parseCategoryId, type CategoryId } from '../value-objects/category-id';
import { readNonEmptyString, readPositiveInteger } from './validation-helpers';

export type ParsedCategories = {
  readonly categories: Category[];
  readonly categoryById: ReadonlyMap<string, Category>;
};

export type ParsedCards = {
  readonly cards: Card[];
  readonly cardById: ReadonlyMap<string, Card>;
  readonly cardIds: ReadonlySet<string>;
};

// Level validation phases for the category and card lists (see `level-validator.ts`).

export function parseCategories(
  rawCategories: unknown[] | undefined,
  issues: ValidationIssue[],
): ParsedCategories {
  const categories: Category[] = [];
  const categoryById = new Map<string, Category>();
  const categoryIds = new Set<string>();
  const categoryNames = new Set<string>();

  rawCategories?.forEach((rawCategory, index) => {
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

  return { categories, categoryById };
}

export function parseCards(
  rawCards: unknown[] | undefined,
  categoryById: ReadonlyMap<string, Category>,
  issues: ValidationIssue[],
): ParsedCards {
  const cards: Card[] = [];
  const cardById = new Map<string, Card>();
  const cardIds = new Set<string>();
  const wordTexts = new Set<string>();

  rawCards?.forEach((rawCard, index) => {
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
        const card: WordCard = { id: cardId, type: 'word', categoryId, text, faceUp };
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

  return { cards, cardById, cardIds };
}

export function validateCategoryCardCounts(
  categories: readonly Category[],
  cards: readonly Card[],
  issues: ValidationIssue[],
): void {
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
}
