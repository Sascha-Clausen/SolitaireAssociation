import type { Card, CategoryCard, WordCard } from '../entities/card';
import type { Category } from '../entities/category';
import type { CardRegistry, GameState } from '../models/game-state';
import type { LevelDefinition } from '../models/level-definition';
import { validationIssue, type ValidationIssue } from '../models/validation';
import { locksMatch } from './game-state-locks';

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

export function validateLevelAlignment(
  state: GameState,
  level: LevelDefinition,
  issues: ValidationIssue[],
): void {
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

  if (!locksMatch(state.locks, level.locks ?? [])) {
    issues.push(
      validationIssue(
        'LOCKS_MISMATCH',
        'locks',
        'Game state locks do not match the level definition.',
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
}
