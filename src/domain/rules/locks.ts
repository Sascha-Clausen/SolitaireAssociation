import type { Lock } from '../entities/lock';
import type { CardRegistry, GameState } from '../models/game-state';
import type { CardId } from '../value-objects/card-id';

/**
 * The lock rules (`docs/game-rules.md` §13). A lock is a face-down card that stays face-down
 * until every one of its keys has turned face-up once. Everything here is pure.
 */

export function findLock(state: GameState, lockCardId: CardId): Lock | undefined {
  return state.locks.find((lock) => lock.cardId === lockCardId);
}

export function findLockOfKey(state: GameState, keyCardId: CardId): Lock | undefined {
  return state.locks.find((lock) => lock.keyCardIds.includes(keyCardId));
}

/** How many of the lock's keys are not collected yet. 0 for a card that is not a lock. */
export function missingKeyCount(state: GameState, lockCardId: CardId): number {
  const lock = findLock(state, lockCardId);
  if (!lock) {
    return 0;
  }

  return lock.keyCardIds.filter((keyId) => !state.collectedKeyIds.includes(keyId)).length;
}

/** True for a lock card that still misses a key. An unlocked lock is an ordinary card. */
export function isLocked(state: GameState, cardId: CardId): boolean {
  return missingKeyCount(state, cardId) > 0;
}

function setFaceUp(cards: CardRegistry, cardId: CardId): CardRegistry {
  const card = cards[cardId];
  if (!card || card.faceUp) {
    return cards;
  }

  return { ...cards, [cardId]: { ...card, faceUp: true } } as CardRegistry;
}

/**
 * Applies the free consequences of the last action:
 *
 * 1. Every key that is face-up and not yet collected is collected.
 * 2. Every lock that is now unlocked and is a column top flips face-up. An unlocked lock that is
 *    buried stays face-down and flips like any card when it is exposed.
 *
 * Returns the same object when nothing changes.
 */
export function settleLocks(state: GameState): GameState {
  if (state.locks.length === 0) {
    return state;
  }

  const newlyCollected: CardId[] = [];
  for (const lock of state.locks) {
    for (const keyId of lock.keyCardIds) {
      if (
        state.cards[keyId]?.faceUp &&
        !state.collectedKeyIds.includes(keyId) &&
        !newlyCollected.includes(keyId)
      ) {
        newlyCollected.push(keyId);
      }
    }
  }

  const collectedState =
    newlyCollected.length === 0
      ? state
      : { ...state, collectedKeyIds: [...state.collectedKeyIds, ...newlyCollected] };

  let cards = collectedState.cards;
  for (const column of collectedState.tableau) {
    const topId = column[column.length - 1];
    if (
      topId !== undefined &&
      findLock(collectedState, topId) &&
      !isLocked(collectedState, topId)
    ) {
      cards = setFaceUp(cards, topId);
    }
  }

  return cards === collectedState.cards ? collectedState : { ...collectedState, cards };
}
