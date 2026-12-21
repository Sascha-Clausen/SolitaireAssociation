import type { Lock } from '../entities/lock';
import type { GameState } from '../models/game-state';
import { validationIssue, type ValidationIssue } from '../models/validation';
import { isLocked } from '../rules/locks';

/** Whether the state's locks are the level's locks, in the same order. */
export function locksMatch(stateLocks: readonly Lock[], levelLocks: readonly Lock[]): boolean {
  return (
    stateLocks.length === levelLocks.length &&
    stateLocks.every((lock, index) => {
      const expected = levelLocks[index];
      return (
        lock.cardId === expected.cardId &&
        lock.color === expected.color &&
        lock.keyCardIds.length === expected.keyCardIds.length &&
        lock.keyCardIds.every((keyId, keyIndex) => keyId === expected.keyCardIds[keyIndex])
      );
    })
  );
}

/**
 * The lock invariants of a game state (`docs/game-rules.md` §11): collected IDs are listed once
 * and are keys, a locked card is face-down, and a key that has turned face-up or left the board
 * is collected.
 */
export function validateStateLocks(state: GameState, issues: ValidationIssue[]): void {
  if (state.locks.length === 0 && state.collectedKeyIds.length === 0) {
    return;
  }

  const keyIds = new Set<string>(state.locks.flatMap((lock) => lock.keyCardIds));
  const collected = new Set<string>();
  state.collectedKeyIds.forEach((keyId, index) => {
    const path = `collectedKeyIds[${index}]`;
    if (collected.has(keyId)) {
      issues.push(
        validationIssue('COLLECTED_KEY_DUPLICATE', path, `Key "${keyId}" is collected twice.`),
      );
    }
    collected.add(keyId);

    if (!keyIds.has(keyId)) {
      issues.push(
        validationIssue('COLLECTED_KEY_UNKNOWN', path, `Collected card "${keyId}" is not a key.`),
      );
    }
  });

  const removed = new Set<string>(state.removedCardIds);
  for (const lock of state.locks) {
    if (state.cards[lock.cardId]?.faceUp && isLocked(state, lock.cardId)) {
      issues.push(
        validationIssue(
          'LOCKED_CARD_FACE_UP',
          `cards.${lock.cardId}`,
          `Lock "${lock.cardId}" is face-up but still misses a key.`,
        ),
      );
    }

    for (const keyId of lock.keyCardIds) {
      if ((state.cards[keyId]?.faceUp || removed.has(keyId)) && !collected.has(keyId)) {
        issues.push(
          validationIssue(
            'KEY_NOT_COLLECTED',
            `cards.${keyId}`,
            `Key "${keyId}" has been face-up but is not collected.`,
          ),
        );
      }
    }
  }
}
