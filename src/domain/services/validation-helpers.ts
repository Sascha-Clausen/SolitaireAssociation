import type { Card } from '../entities/card';
import {
  isNonEmptyString,
  isPositiveInteger,
  validationIssue,
  type ValidationIssue,
  type ValidationIssueCode,
} from '../models/validation';
import { parseCardId, type CardId } from '../value-objects/card-id';

/**
 * Shared building blocks of the level and game state validators: primitive readers that report
 * an issue instead of throwing, card-ID list parsing, and the tableau column invariants.
 */

export function readNonEmptyString(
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

export function readPositiveInteger(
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

export function readArray(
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
 * Parses the items of an already-checked array as card IDs, reporting each invalid one.
 * `onParsed` runs for every valid ID with its path, in order.
 */
export function parseCardIds(
  rawIds: readonly unknown[],
  path: string,
  issues: ValidationIssue[],
  onParsed?: (cardId: CardId, itemPath: string) => void,
): CardId[] {
  const result: CardId[] = [];
  rawIds.forEach((rawCardId, index) => {
    const itemPath = `${path}[${index}]`;
    const parsed = parseCardId(rawCardId, itemPath);
    if (!parsed.ok) {
      issues.push(...parsed.issues);
      return;
    }
    result.push(parsed.value);
    onParsed?.(parsed.value, itemPath);
  });
  return result;
}

/** Parses an untrusted value as a list of card IDs; a non-array reports `invalidArrayCode`. */
export function parseCardIdList(
  value: unknown,
  path: string,
  invalidArrayCode: ValidationIssueCode,
  issues: ValidationIssue[],
): CardId[] {
  if (!Array.isArray(value)) {
    issues.push(validationIssue(invalidArrayCode, path, `${path} must be an array of card IDs.`));
    return [];
  }
  return parseCardIds(value, path, issues);
}

/**
 * The tableau column rules shared by levels and game states: a non-empty column has a face-up
 * top card, no face-up card sits below a face-down one, and a face-up category card is on top.
 * Cards the lookup cannot find are skipped; other rules report them. A card `isLocked` accepts
 * is the one exception to the face-up top: a lock that still misses a key (game-rules §11).
 */
export function validateTableauColumnInvariants(
  tableau: readonly (readonly CardId[])[],
  lookupCard: (cardId: CardId) => Card | undefined,
  issues: ValidationIssue[],
  isLocked: (cardId: CardId) => boolean = () => false,
): void {
  tableau.forEach((column, columnIndex) => {
    if (column.length > 0) {
      const topIndex = column.length - 1;
      const topCard = lookupCard(column[topIndex]);
      if (topCard && !topCard.faceUp && !isLocked(column[topIndex])) {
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
      const card = lookupCard(cardId);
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
}
