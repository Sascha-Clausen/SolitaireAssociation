import { isLockColor, type Lock } from '../entities/lock';
import {
  isRecord,
  validationIssue,
  type ValidationIssue,
  type ValidationIssueCode,
} from '../models/validation';
import { parseCardId, type CardId } from '../value-objects/card-id';

/**
 * Parses an untrusted `locks` list, from a level definition or from a saved game state. Reports
 * every structural problem under `invalidCode`, except a bad color. What the locks mean for the
 * board is checked by the level and state validators.
 */
export function parseLocks(
  rawLocks: unknown,
  path: string,
  invalidCode: ValidationIssueCode,
  issues: ValidationIssue[],
): Lock[] {
  if (!Array.isArray(rawLocks)) {
    issues.push(validationIssue(invalidCode, path, 'Locks must be an array.'));
    return [];
  }

  const locks: Lock[] = [];
  rawLocks.forEach((rawLock, index) => {
    const lockPath = `${path}[${index}]`;
    if (!isRecord(rawLock)) {
      issues.push(validationIssue('LOCK_INVALID', lockPath, 'Lock must be an object.'));
      return;
    }

    const cardId = parseCardId(rawLock.cardId, `${lockPath}.cardId`);
    if (!cardId.ok) {
      issues.push(...cardId.issues);
    }

    if (!isLockColor(rawLock.color)) {
      issues.push(
        validationIssue(
          'LOCK_COLOR_INVALID',
          `${lockPath}.color`,
          'Lock color must be red, orange, violet or white.',
        ),
      );
    }

    const keyCardIds = parseKeyCardIds(rawLock.keyCardIds, `${lockPath}.keyCardIds`, issues);

    if (cardId.ok && isLockColor(rawLock.color) && keyCardIds !== null) {
      locks.push({ cardId: cardId.value, color: rawLock.color, keyCardIds });
    }
  });

  return locks;
}

function parseKeyCardIds(
  rawKeys: unknown,
  path: string,
  issues: ValidationIssue[],
): CardId[] | null {
  if (!Array.isArray(rawKeys) || rawKeys.length === 0) {
    issues.push(
      validationIssue('LOCK_KEYS_INVALID', path, 'A lock needs a non-empty list of key card IDs.'),
    );
    return null;
  }

  const keys: CardId[] = [];
  let allValid = true;
  rawKeys.forEach((rawKey, index) => {
    const parsed = parseCardId(rawKey, `${path}[${index}]`);
    if (parsed.ok) {
      keys.push(parsed.value);
    } else {
      allValid = false;
      issues.push(...parsed.issues);
    }
  });

  return allValid ? keys : null;
}
