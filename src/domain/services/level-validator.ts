import type { Card } from '../entities/card';
import type { LevelDefinition } from '../models/level-definition';
import { isRecord, validationIssue, type ValidationIssue } from '../models/validation';
import type { CardId } from '../value-objects/card-id';
import { validateLevelLocks } from './level-lock-validator';
import { parseLocks } from './lock-parsing';
import {
  parseCategories,
  parseCards,
  validateCategoryCardCounts,
} from './level-definition-parsing';
import {
  parseCardIds,
  readArray,
  readNonEmptyString,
  readPositiveInteger,
  validateTableauColumnInvariants,
} from './validation-helpers';

export type LevelValidationResult =
  | { readonly ok: true; readonly level: LevelDefinition }
  | { readonly ok: false; readonly issues: readonly ValidationIssue[] };

type LevelHeader = {
  readonly id: string | undefined;
  readonly name: string | undefined;
  readonly moves: number | undefined;
  readonly foundationSlots: number | undefined;
  readonly rawCategories: unknown[] | undefined;
  readonly rawCards: unknown[] | undefined;
  readonly rawTableau: unknown[] | undefined;
  readonly rawDrawPile: unknown[] | undefined;
};

type ParsedPlacements = {
  readonly tableau: CardId[][];
  readonly drawPile: CardId[];
  readonly placedAt: ReadonlyMap<string, string>;
};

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

  const header = parseLevelHeader(input, issues);
  const { categories, categoryById } = parseCategories(header.rawCategories, issues);
  const { cards, cardById, cardIds } = parseCards(header.rawCards, categoryById, issues);
  validateCategoryCardCounts(categories, cards, issues);
  const { tableau, drawPile, placedAt } = parsePlacements(
    header.rawTableau,
    header.rawDrawPile,
    cardById,
    cardIds,
    issues,
  );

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

  validateTableauColumnInvariants(tableau, (cardId) => cardById.get(cardId), issues);

  const locks =
    input.locks === undefined
      ? []
      : parseLocks(input.locks, 'locks', 'LEVEL_LOCKS_INVALID', issues);
  validateLevelLocks(locks, cardById, tableau, issues);

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  return {
    ok: true,
    level: {
      id: header.id as string,
      name: header.name as string,
      moves: header.moves as number,
      foundationSlots: header.foundationSlots as number,
      categories,
      cards,
      tableau,
      drawPile,
      ...(locks.length > 0 ? { locks } : {}),
    },
  };
}

function parseLevelHeader(input: Record<string, unknown>, issues: ValidationIssue[]): LevelHeader {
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

  if (rawCategories?.length === 0) {
    issues.push(
      validationIssue('LEVEL_CATEGORIES_INVALID', 'categories', 'A level needs a category.'),
    );
  }
  if (rawCards?.length === 0) {
    issues.push(validationIssue('LEVEL_CARDS_INVALID', 'cards', 'A level needs cards.'));
  }
  if (rawTableau?.length === 0) {
    issues.push(
      validationIssue('LEVEL_TABLEAU_INVALID', 'tableau', 'A level needs a tableau column.'),
    );
  }
  if (rawDrawPile?.length === 0) {
    issues.push(
      validationIssue('LEVEL_DRAW_PILE_EMPTY', 'drawPile', 'The draw pile must contain a card.'),
    );
  }

  return {
    id,
    name,
    moves,
    foundationSlots,
    rawCategories,
    rawCards,
    rawTableau,
    rawDrawPile,
  };
}

function parsePlacements(
  rawTableau: unknown[] | undefined,
  rawDrawPile: unknown[] | undefined,
  cardById: ReadonlyMap<string, Card>,
  cardIds: ReadonlySet<string>,
  issues: ValidationIssue[],
): ParsedPlacements {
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

  rawTableau?.forEach((rawColumn, columnIndex) => {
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

    tableau.push(parseCardIds(rawColumn, columnPath, issues, recordPlacement));
  });

  if (rawDrawPile) {
    drawPile.push(
      ...parseCardIds(rawDrawPile, 'drawPile', issues, (cardId, path) => {
        recordPlacement(cardId, path);
        if (cardById.get(cardId)?.faceUp) {
          issues.push(
            validationIssue(
              'DRAW_PILE_CARD_FACE_UP',
              path,
              'Draw pile cards must start face-down.',
            ),
          );
        }
      }),
    );
  }

  return { tableau, drawPile, placedAt };
}
