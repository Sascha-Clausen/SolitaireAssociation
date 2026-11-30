import { fail, ok, validationIssue, type Result } from '../models/validation';

/**
 * A branded identifier for a card.
 *
 * The brand is compile-time only. Values must be created through `parseCardId` when they
 * come from untrusted data such as level JSON or a saved game.
 */
export type CardId = string & { readonly __brand: 'CardId' };

export function parseCardId(value: unknown, path = 'cardId'): Result<CardId> {
  if (typeof value !== 'string' || value.trim().length === 0 || value !== value.trim()) {
    return fail([
      validationIssue(
        'CARD_ID_INVALID',
        path,
        'Card ID must be a non-empty string without surrounding whitespace.',
      ),
    ]);
  }

  return ok(value as CardId);
}

export function isCardId(value: unknown): value is CardId {
  return parseCardId(value).ok;
}

/**
 * Casts a trusted identifier to `CardId` without validation.
 *
 * Use only for constants and test fixtures that are known to be valid.
 */
export function unsafeCardId(value: string): CardId {
  return value as CardId;
}
