import type { Card } from '../entities/card';
import { MAX_LOCKS, type Lock } from '../entities/lock';
import { validationIssue, type ValidationIssue } from '../models/validation';
import type { CardId } from '../value-objects/card-id';

type CardPlace = { readonly columnIndex: number; readonly cardIndex: number };

/**
 * The lock rules of a level definition (`docs/level-format.md` §5.7). Whether the keys can be
 * collected in an order that opens every lock is not checked here: the generator proves that by
 * replaying its solution.
 */
export function validateLevelLocks(
  locks: readonly Lock[],
  cardById: ReadonlyMap<string, Card>,
  tableau: readonly (readonly CardId[])[],
  issues: ValidationIssue[],
): void {
  if (locks.length > MAX_LOCKS) {
    issues.push(
      validationIssue(
        'LOCK_COUNT_EXCEEDED',
        'locks',
        `A level has at most ${MAX_LOCKS} locks, but defines ${locks.length}.`,
      ),
    );
  }

  const placeOf = new Map<string, CardPlace>();
  tableau.forEach((column, columnIndex) => {
    column.forEach((cardId, cardIndex) => placeOf.set(cardId, { columnIndex, cardIndex }));
  });

  const lockCardIds = new Set<string>(locks.map((lock) => lock.cardId));
  const colors = new Set<string>();
  const seenLocks = new Set<string>();
  const keyOwner = new Map<string, string>();

  locks.forEach((lock, index) => {
    const path = `locks[${index}]`;

    if (colors.has(lock.color)) {
      issues.push(
        validationIssue(
          'LOCK_COLOR_DUPLICATE',
          `${path}.color`,
          `Lock color "${lock.color}" is used twice.`,
        ),
      );
    }
    colors.add(lock.color);

    if (seenLocks.has(lock.cardId)) {
      issues.push(
        validationIssue(
          'LOCK_CARD_DUPLICATE',
          `${path}.cardId`,
          `Card "${lock.cardId}" is a lock twice.`,
        ),
      );
    }
    seenLocks.add(lock.cardId);

    validateLockCard(lock, path, cardById, tableau, placeOf, issues);

    lock.keyCardIds.forEach((keyId, keyIndex) => {
      const keyPath = `${path}.keyCardIds[${keyIndex}]`;
      const owner = keyOwner.get(keyId);
      if (owner !== undefined) {
        issues.push(
          validationIssue(
            'KEY_CARD_SHARED',
            keyPath,
            `Key "${keyId}" already belongs to the lock "${owner}".`,
          ),
        );
      }
      keyOwner.set(keyId, lock.cardId);

      validateKeyCard(lock, keyId, keyPath, cardById, lockCardIds, placeOf, issues);
    });
  });
}

function validateLockCard(
  lock: Lock,
  path: string,
  cardById: ReadonlyMap<string, Card>,
  tableau: readonly (readonly CardId[])[],
  placeOf: ReadonlyMap<string, CardPlace>,
  issues: ValidationIssue[],
): void {
  const card = cardById.get(lock.cardId);
  if (!card) {
    issues.push(
      validationIssue(
        'LOCK_CARD_UNKNOWN',
        `${path}.cardId`,
        `Lock card "${lock.cardId}" is not defined.`,
      ),
    );
    return;
  }

  const place = placeOf.get(lock.cardId);
  if (!place) {
    issues.push(
      validationIssue(
        'LOCK_CARD_NOT_IN_TABLEAU',
        `${path}.cardId`,
        `Lock card "${lock.cardId}" must be dealt to the tableau.`,
      ),
    );
    return;
  }

  // A lock dealt face-up is a column top. The initializer turns it face-down, so no face-up
  // card may lie below it.
  if (card.faceUp) {
    const column = tableau[place.columnIndex];
    const below = place.cardIndex > 0 ? cardById.get(column[place.cardIndex - 1]) : undefined;
    if (place.cardIndex !== column.length - 1 || below?.faceUp) {
      issues.push(
        validationIssue(
          'LOCK_FACE_UP_INVALID',
          `${path}.cardId`,
          'A lock dealt face-up must be the top of its column, with a face-down card below.',
        ),
      );
    }
  }
}

function validateKeyCard(
  lock: Lock,
  keyId: CardId,
  path: string,
  cardById: ReadonlyMap<string, Card>,
  lockCardIds: ReadonlySet<string>,
  placeOf: ReadonlyMap<string, CardPlace>,
  issues: ValidationIssue[],
): void {
  const key = cardById.get(keyId);
  if (!key) {
    issues.push(validationIssue('KEY_CARD_UNKNOWN', path, `Key card "${keyId}" is not defined.`));
    return;
  }

  if (lockCardIds.has(keyId)) {
    issues.push(validationIssue('KEY_IS_LOCK', path, `Key card "${keyId}" is itself a lock.`));
  }

  if (key.faceUp) {
    issues.push(validationIssue('KEY_FACE_UP', path, `Key card "${keyId}" must start face-down.`));
  }

  const keyPlace = placeOf.get(keyId);
  if (!keyPlace) {
    issues.push(
      validationIssue('KEY_NOT_IN_TABLEAU', path, `Key card "${keyId}" must lie in the tableau.`),
    );
  }

  const lockPlace = placeOf.get(lock.cardId);
  if (
    keyPlace &&
    lockPlace &&
    keyPlace.columnIndex === lockPlace.columnIndex &&
    keyPlace.cardIndex < lockPlace.cardIndex
  ) {
    issues.push(
      validationIssue(
        'KEY_BELOW_OWN_LOCK',
        path,
        `Key "${keyId}" lies below its own lock "${lock.cardId}" in the same column.`,
      ),
    );
  }
}
