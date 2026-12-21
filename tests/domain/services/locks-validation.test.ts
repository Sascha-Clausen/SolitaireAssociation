import { validateGameAction } from '@/domain/services/move-validator';
import { validateGameState } from '@/domain/services/game-state-validator';
import { validateLevelDefinition } from '@/domain/services/level-validator';
import { isMoveRejection } from '@/domain/models/game-action';
import { getMovableTableauStack } from '@/domain/rules/stack';
import { validateTableauDestination } from '@/domain/rules/tableau';
import { initializeGameState } from '@/domain/services/game-initializer';
import { deepClone } from '@tests/support/fixtures/deep-freeze';
import { cardId, categoryId } from '@tests/support/fixtures/engine';
import {
  CAT,
  COLORS,
  DOG,
  FLOWERS,
  PETS,
  RED,
  ROSE,
  TOP_LOCK_SPEC,
  TULIP,
  createLockFixture,
  play,
} from '@tests/support/fixtures/locks';

type RawLevel = {
  cards: { id: string; faceUp: boolean }[];
  tableau: string[][];
  drawPile: string[];
  locks?: unknown;
};

function rawLevel(): RawLevel {
  return deepClone(createLockFixture(TOP_LOCK_SPEC).level) as unknown as RawLevel;
}

function expectLevelIssue(raw: unknown, code: string) {
  const result = validateLevelDefinition(raw);
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.issues).toEqual(expect.arrayContaining([expect.objectContaining({ code })]));
  }
}

describe('level lock validation', () => {
  it('accepts a level with locks and keeps the locks', () => {
    const result = validateLevelDefinition(rawLevel());

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.level.locks).toEqual([
        { cardId: COLORS, color: 'red', keyCardIds: [CAT, ROSE] },
      ]);
    }
  });

  it('accepts an empty locks list and leaves it out', () => {
    const raw = rawLevel();
    raw.locks = [];

    const result = validateLevelDefinition(raw);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.level.locks).toBeUndefined();
    }
  });

  it.each([
    ['locks that are not a list', 'LEVEL_LOCKS_INVALID', () => 'nope'],
    ['a lock that is not an object', 'LOCK_INVALID', () => [42]],
    [
      'a lock with an unknown color',
      'LOCK_COLOR_INVALID',
      () => [{ cardId: COLORS, color: 'green', keyCardIds: [CAT] }],
    ],
    [
      'a lock without keys',
      'LOCK_KEYS_INVALID',
      () => [{ cardId: COLORS, color: 'red', keyCardIds: [] }],
    ],
    [
      'a key ID that is not valid',
      'CARD_ID_INVALID',
      () => [{ cardId: COLORS, color: 'red', keyCardIds: [' '] }],
    ],
    [
      'a lock ID that is not valid',
      'CARD_ID_INVALID',
      () => [{ cardId: '', color: 'red', keyCardIds: [CAT] }],
    ],
  ])('rejects %s', (_name, code, locks) => {
    const raw = rawLevel();
    raw.locks = locks();

    expectLevelIssue(raw, code);
  });

  it('rejects more than four locks', () => {
    const raw = rawLevel();
    const lockCards = [COLORS, PETS, FLOWERS, TULIP, DOG];
    raw.locks = lockCards.map((card, index) => ({
      cardId: card,
      color: (['red', 'orange', 'violet', 'white', 'red'] as const)[index],
      keyCardIds: [`key-${index}`],
    }));

    expectLevelIssue(raw, 'LOCK_COUNT_EXCEEDED');
  });

  it('rejects two locks of one color', () => {
    const raw = rawLevel();
    raw.locks = [
      { cardId: COLORS, color: 'red', keyCardIds: [CAT] },
      { cardId: FLOWERS, color: 'red', keyCardIds: [ROSE] },
    ];

    expectLevelIssue(raw, 'LOCK_COLOR_DUPLICATE');
  });

  it('rejects one card that is a lock twice', () => {
    const raw = rawLevel();
    raw.locks = [
      { cardId: COLORS, color: 'red', keyCardIds: [CAT] },
      { cardId: COLORS, color: 'orange', keyCardIds: [ROSE] },
    ];

    expectLevelIssue(raw, 'LOCK_CARD_DUPLICATE');
  });

  it('rejects a lock card that is not defined', () => {
    const raw = rawLevel();
    raw.locks = [{ cardId: 'ghost', color: 'red', keyCardIds: [CAT] }];

    expectLevelIssue(raw, 'LOCK_CARD_UNKNOWN');
  });

  it('rejects a lock card in the draw pile', () => {
    const raw = rawLevel();
    raw.locks = [{ cardId: TULIP, color: 'red', keyCardIds: [CAT] }];

    expectLevelIssue(raw, 'LOCK_CARD_NOT_IN_TABLEAU');
  });

  it('rejects a face-up lock that is not alone on top of its column', () => {
    const raw = rawLevel();
    // Rose and the Flowers card are both face-up in one column.
    raw.cards.find((card) => card.id === ROSE)!.faceUp = true;
    raw.locks = [{ cardId: FLOWERS, color: 'red', keyCardIds: [CAT] }];

    expectLevelIssue(raw, 'LOCK_FACE_UP_INVALID');
  });

  it('rejects a key that is not defined', () => {
    const raw = rawLevel();
    raw.locks = [{ cardId: COLORS, color: 'red', keyCardIds: ['ghost'] }];

    expectLevelIssue(raw, 'KEY_CARD_UNKNOWN');
  });

  it('rejects a key that belongs to two locks or is listed twice', () => {
    const raw = rawLevel();
    raw.locks = [
      { cardId: COLORS, color: 'red', keyCardIds: [CAT] },
      { cardId: FLOWERS, color: 'orange', keyCardIds: [CAT] },
    ];
    expectLevelIssue(raw, 'KEY_CARD_SHARED');

    raw.locks = [{ cardId: COLORS, color: 'red', keyCardIds: [CAT, CAT] }];
    expectLevelIssue(raw, 'KEY_CARD_SHARED');
  });

  it('rejects a lock that is also a key', () => {
    const raw = rawLevel();
    raw.locks = [
      { cardId: COLORS, color: 'red', keyCardIds: [PETS] },
      { cardId: PETS, color: 'orange', keyCardIds: [ROSE] },
    ];

    expectLevelIssue(raw, 'KEY_IS_LOCK');
  });

  it('rejects a key in the draw pile', () => {
    const raw = rawLevel();
    raw.locks = [{ cardId: COLORS, color: 'red', keyCardIds: [TULIP] }];

    expectLevelIssue(raw, 'KEY_NOT_IN_TABLEAU');
  });

  it('rejects a key that starts face-up', () => {
    const raw = rawLevel();
    raw.locks = [{ cardId: COLORS, color: 'red', keyCardIds: [PETS] }];

    expectLevelIssue(raw, 'KEY_FACE_UP');
  });

  it('rejects a key below its own lock in the same column', () => {
    const raw = rawLevel();
    raw.locks = [{ cardId: COLORS, color: 'red', keyCardIds: [wordKey(raw)] }];

    expectLevelIssue(raw, 'KEY_IN_LOCK_COLUMN');
  });

  it('rejects a key above its own lock in the same column', () => {
    const raw = rawLevel();
    // Column 3 is [Blue, Colors]; put the lock below Blue, which is then its key.
    raw.tableau[3] = [COLORS, wordKey(raw)];
    raw.cards.find((card) => card.id === COLORS)!.faceUp = false;
    raw.cards.find((card) => card.id === wordKey(raw))!.faceUp = false;
    raw.locks = [{ cardId: COLORS, color: 'red', keyCardIds: [raw.tableau[3][1]] }];

    expectLevelIssue(raw, 'KEY_IN_LOCK_COLUMN');
  });

  it('accepts a key in another column than its lock', () => {
    const raw = rawLevel();

    expect(validateLevelDefinition(raw).ok).toBe(true);
  });
});

function wordKey(raw: RawLevel): string {
  // The card below the lock in column 3 is Blue.
  return raw.tableau[3][0];
}

describe('moves that touch a locked card', () => {
  const { state } = createLockFixture(TOP_LOCK_SPEC);

  it('rejects selecting a locked card with CARD_LOCKED, before CARD_NOT_FACE_UP', () => {
    const stack = getMovableTableauStack(state, 3, cardId(COLORS));

    expect(stack).toMatchObject({ ok: false, code: 'CARD_LOCKED' });
  });

  it('rejects moving a locked card and moving onto a locked column', () => {
    expect(
      validateGameAction(state, {
        type: 'MOVE_TABLEAU_STACK',
        fromColumnIndex: 3,
        cardId: cardId(COLORS),
        toColumnIndex: 2,
      }),
    ).toMatchObject({
      ok: false,
      rejection: { code: 'CARD_LOCKED', lockedCardId: cardId(COLORS) },
    });

    expect(
      validateGameAction(state, {
        type: 'MOVE_TABLEAU_STACK',
        fromColumnIndex: 2,
        cardId: cardId(RED),
        toColumnIndex: 3,
      }),
    ).toMatchObject({
      ok: false,
      rejection: { code: 'DESTINATION_LOCKED', lockedCardId: cardId(COLORS) },
    });
  });

  it('rejects activating a locked category card as inaccessible', () => {
    expect(
      validateGameAction(state, {
        type: 'ACTIVATE_CATEGORY',
        cardId: cardId(COLORS),
        slotIndex: 0,
      }),
    ).toMatchObject({ ok: false, rejection: { code: 'CARD_NOT_ACCESSIBLE' } });
  });

  it('reports a locked destination for any category', () => {
    const result = validateTableauDestination(state, 3, categoryId('colors'), 2);

    expect(result).toMatchObject({ ok: false, code: 'DESTINATION_LOCKED' });
  });

  it('treats the two lock rejections as rejections the player is told about', () => {
    expect(isMoveRejection('CARD_LOCKED')).toBe(true);
    expect(isMoveRejection('DESTINATION_LOCKED')).toBe(true);
  });
});

describe('game state lock validation', () => {
  function validState() {
    const { level, state } = createLockFixture(TOP_LOCK_SPEC);
    return { level, raw: deepClone(state) as unknown as Record<string, any> };
  }

  function expectStateIssue(level: unknown, raw: unknown, code: string) {
    const result = validateGameState(raw, level as never);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues).toEqual(expect.arrayContaining([expect.objectContaining({ code })]));
    }
  }

  it('accepts a fresh state whose lock is a face-down column top', () => {
    const { level, raw } = validState();

    expect(validateGameState(raw, level).ok).toBe(true);
  });

  it('accepts a state after play', () => {
    const { level, state } = createLockFixture(TOP_LOCK_SPEC);
    const played = play(state, { type: 'DRAW_CARD' });

    expect(validateGameState(deepClone(played), level).ok).toBe(true);
  });

  it('rejects a face-down top that is not a locked card', () => {
    const { level, raw } = validState();
    raw.cards[RED].faceUp = false;

    expectStateIssue(level, raw, 'TABLEAU_TOP_CARD_FACE_DOWN');
  });

  it('rejects a face-down top lock once it is unlocked', () => {
    const { level, raw } = validState();
    raw.collectedKeyIds = [CAT, ROSE];
    raw.cards[CAT].faceUp = true;
    raw.cards[ROSE].faceUp = true;

    expectStateIssue(level, raw, 'TABLEAU_TOP_CARD_FACE_DOWN');
  });

  it('rejects a locked card that is face-up', () => {
    const { level, raw } = validState();
    raw.cards[COLORS].faceUp = true;

    expectStateIssue(level, raw, 'LOCKED_CARD_FACE_UP');
  });

  it('rejects a collected ID that is listed twice or is not a key', () => {
    const { level, raw } = validState();
    raw.collectedKeyIds = [CAT, CAT];
    raw.cards[CAT].faceUp = true;
    expectStateIssue(level, raw, 'COLLECTED_KEY_DUPLICATE');

    raw.collectedKeyIds = [DOG];
    expectStateIssue(level, raw, 'COLLECTED_KEY_UNKNOWN');
  });

  it('rejects a key that is face-up but not collected', () => {
    const { level, raw } = validState();
    raw.cards[ROSE].faceUp = true;

    expectStateIssue(level, raw, 'KEY_NOT_COLLECTED');
  });

  it('accepts a collected key that is face-down again after a recycle', () => {
    const { level, raw } = validState();
    raw.collectedKeyIds = [ROSE];

    expect(validateGameState(raw, level).ok).toBe(true);
  });

  it('rejects locks that differ from the level', () => {
    const { level, raw } = validState();
    raw.locks[0].color = 'white';
    expectStateIssue(level, raw, 'LOCKS_MISMATCH');

    raw.locks = [];
    expectStateIssue(level, raw, 'LOCKS_MISMATCH');
  });

  it('rejects state locks or collected keys of the wrong shape', () => {
    const { level, raw } = validState();
    raw.locks = 'none';
    raw.collectedKeyIds = 7;

    expectStateIssue(level, raw, 'STATE_LOCKS_INVALID');
    expectStateIssue(level, raw, 'STATE_COLLECTED_KEYS_INVALID');
  });

  it('builds the initial state from the level without sharing its arrays', () => {
    const { level, state } = createLockFixture(TOP_LOCK_SPEC);

    expect(state.locks).toEqual(level.locks);
    expect(state.locks[0].keyCardIds).not.toBe(level.locks?.[0].keyCardIds);
    expect(initializeGameState({ ...level, locks: undefined }).locks).toEqual([]);
  });
});
