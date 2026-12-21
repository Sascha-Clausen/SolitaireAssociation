import type { GameState } from '@/domain/models/game-state';
import {
  findLock,
  findLockOfKey,
  isLocked,
  missingKeyCount,
  settleLocks,
} from '@/domain/rules/locks';
import { cardId } from '@tests/support/fixtures/engine';
import {
  BLUE,
  BURIED_LOCK_SPEC,
  CAT,
  CHAIN_SPEC,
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
  playAll,
} from '@tests/support/fixtures/locks';

const faceUp = (state: GameState, id: string) => state.cards[cardId(id)].faceUp;

describe('lock lookups', () => {
  const { state } = createLockFixture(TOP_LOCK_SPEC);

  it('finds a lock by its card and by one of its keys', () => {
    expect(findLock(state, cardId(COLORS))?.color).toBe('red');
    expect(findLock(state, cardId(CAT))).toBeUndefined();
    expect(findLockOfKey(state, cardId(ROSE))?.cardId).toBe(COLORS);
    expect(findLockOfKey(state, cardId(COLORS))).toBeUndefined();
  });

  it('counts the keys not collected and reports a lock as locked until none is missing', () => {
    expect(missingKeyCount(state, cardId(COLORS))).toBe(2);
    expect(missingKeyCount(state, cardId(TULIP))).toBe(0);
    expect(isLocked(state, cardId(COLORS))).toBe(true);
    expect(isLocked(state, cardId(TULIP))).toBe(false);

    const collected = { ...state, collectedKeyIds: [cardId(CAT), cardId(ROSE)] };
    expect(isLocked(collected, cardId(COLORS))).toBe(false);
  });
});

describe('a lock on a column top', () => {
  it('starts face-down although the level deals it face-up', () => {
    const { level, state } = createLockFixture(TOP_LOCK_SPEC);

    expect(level.cards.find((card) => card.id === COLORS)?.faceUp).toBe(true);
    expect(faceUp(state, COLORS)).toBe(false);
    expect(state.collectedKeyIds).toEqual([]);
  });

  it('collects a key that flips as a new column top, at no cost', () => {
    const { state } = createLockFixture(TOP_LOCK_SPEC);

    const next = play(state, { type: 'ACTIVATE_CATEGORY', cardId: cardId(PETS), slotIndex: 0 });

    expect(next.collectedKeyIds).toEqual([CAT]);
    expect(next.movesRemaining).toBe(state.movesRemaining - 1);
    expect(faceUp(next, COLORS)).toBe(false);
  });

  it('collects a key drawn to the waste and flips the lock once the last key is in', () => {
    const { state } = createLockFixture(TOP_LOCK_SPEC);

    const withCat = play(state, { type: 'ACTIVATE_CATEGORY', cardId: cardId(PETS), slotIndex: 0 });
    const drawn = play(withCat, { type: 'DRAW_CARD' });

    expect(drawn.collectedKeyIds).toEqual([CAT, ROSE]);
    expect(faceUp(drawn, COLORS)).toBe(true);
    expect(drawn.movesRemaining).toBe(withCat.movesRemaining - 1);
  });

  it('keeps a key collected when the waste is recycled', () => {
    const { state } = createLockFixture(TOP_LOCK_SPEC);

    const drawn = play(state, { type: 'DRAW_CARD' });
    const recycled = play(drawn, { type: 'RECYCLE_WASTE' });

    expect(faceUp(recycled, ROSE)).toBe(false);
    expect(recycled.collectedKeyIds).toEqual([ROSE]);
    expect(missingKeyCount(recycled, cardId(COLORS))).toBe(1);
  });

  it('settles to the same object when nothing changes', () => {
    const { state } = createLockFixture(TOP_LOCK_SPEC);

    expect(settleLocks(state)).toBe(state);
  });
});

describe('a buried lock', () => {
  it('stays face-down when exposed while a key is missing', () => {
    const { state } = createLockFixture(BURIED_LOCK_SPEC);

    const flowersOpen = playAll(state, [
      { type: 'ACTIVATE_CATEGORY', cardId: cardId(FLOWERS), slotIndex: 0 },
      { type: 'ASSIGN_WORD', cardId: cardId(TULIP), slotIndex: 0 },
    ]);

    expect(flowersOpen.tableau[0]).toEqual([PETS]);
    expect(faceUp(flowersOpen, PETS)).toBe(false);
  });

  it('becomes an ordinary face-down card once unlocked and flips when exposed', () => {
    const { state } = createLockFixture(BURIED_LOCK_SPEC);

    const unlocked = play(state, { type: 'DRAW_CARD' });
    expect(unlocked.collectedKeyIds).toEqual([CAT]);
    expect(isLocked(unlocked, cardId(PETS))).toBe(false);
    expect(faceUp(unlocked, PETS)).toBe(false);

    const exposed = playAll(unlocked, [
      { type: 'ACTIVATE_CATEGORY', cardId: cardId(FLOWERS), slotIndex: 0 },
      { type: 'ASSIGN_WORD', cardId: cardId(TULIP), slotIndex: 0 },
    ]);

    expect(faceUp(exposed, PETS)).toBe(true);
    expect(exposed.movesRemaining).toBe(unlocked.movesRemaining - 2);
  });
});

describe('a chain of locks', () => {
  it('opens lock B first, which exposes the key of lock A', () => {
    const { state } = createLockFixture(CHAIN_SPEC);
    expect(faceUp(state, PETS)).toBe(false);
    expect(faceUp(state, COLORS)).toBe(false);

    const bOpen = play(state, { type: 'DRAW_CARD' });
    expect(faceUp(bOpen, COLORS)).toBe(true);
    expect(faceUp(bOpen, PETS)).toBe(false);

    const aOpen = play(bOpen, { type: 'ACTIVATE_CATEGORY', cardId: cardId(COLORS), slotIndex: 0 });
    expect(aOpen.collectedKeyIds).toEqual([ROSE, CAT]);
    expect(faceUp(aOpen, CAT)).toBe(true);
    expect(faceUp(aOpen, PETS)).toBe(true);
  });

  it('plays through to the end of the level', () => {
    const { state } = createLockFixture(CHAIN_SPEC);

    const done = playAll(state, [
      { type: 'DRAW_CARD' },
      { type: 'ACTIVATE_CATEGORY', cardId: cardId(COLORS), slotIndex: 0 },
      { type: 'ASSIGN_WORD', cardId: cardId(RED), slotIndex: 0 },
      { type: 'ASSIGN_WORD', cardId: cardId(BLUE), slotIndex: 0 },
      { type: 'ACTIVATE_CATEGORY', cardId: cardId(PETS), slotIndex: 0 },
      { type: 'ASSIGN_WORD', cardId: cardId(CAT), slotIndex: 0 },
      { type: 'ASSIGN_WORD', cardId: cardId(DOG), slotIndex: 0 },
      { type: 'ACTIVATE_CATEGORY', cardId: cardId(FLOWERS), slotIndex: 0 },
      { type: 'ASSIGN_WORD', cardId: cardId(TULIP), slotIndex: 0 },
      { type: 'ASSIGN_WORD', cardId: cardId(ROSE), slotIndex: 0 },
    ]);

    expect(done.status).toBe('LEVEL_COMPLETED');
  });
});
