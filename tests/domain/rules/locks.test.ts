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
  BURIED_LOCK_SPEC,
  CAT,
  CHAIN_SOLUTION,
  CHAIN_SPEC,
  COLORS,
  FLOWERS,
  PETS,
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

  it('flips the lock once the last key is in', () => {
    const { state } = createLockFixture(TOP_LOCK_SPEC);

    const withCat = play(state, { type: 'ACTIVATE_CATEGORY', cardId: cardId(PETS), slotIndex: 0 });
    const open = play(withCat, {
      type: 'ACTIVATE_CATEGORY',
      cardId: cardId(FLOWERS),
      slotIndex: 1,
    });

    expect(open.collectedKeyIds).toEqual([CAT, ROSE]);
    expect(faceUp(open, COLORS)).toBe(true);
    expect(open.movesRemaining).toBe(withCat.movesRemaining - 1);
  });

  it('keeps a key collected when the waste is drawn and recycled', () => {
    const { state } = createLockFixture(TOP_LOCK_SPEC);

    const withCat = play(state, { type: 'ACTIVATE_CATEGORY', cardId: cardId(PETS), slotIndex: 0 });
    const recycled = playAll(withCat, [{ type: 'DRAW_CARD' }, { type: 'RECYCLE_WASTE' }]);

    expect(recycled.collectedKeyIds).toEqual([CAT]);
    expect(missingKeyCount(recycled, cardId(COLORS))).toBe(1);
  });

  it('settles to the same object when nothing changes', () => {
    const { state } = createLockFixture(TOP_LOCK_SPEC);

    expect(settleLocks(state)).toBe(state);
  });
});

describe('a buried lock', () => {
  const exposeWithFlowers = [
    { type: 'ACTIVATE_CATEGORY', cardId: cardId(FLOWERS), slotIndex: 0 },
    { type: 'ASSIGN_WORD', cardId: cardId(TULIP), slotIndex: 0 },
  ] as const;

  it('stays face-down when exposed while a key is missing', () => {
    const { state } = createLockFixture(BURIED_LOCK_SPEC);

    const exposed = playAll(state, exposeWithFlowers);

    expect(exposed.tableau[0]).toEqual([PETS]);
    expect(faceUp(exposed, PETS)).toBe(false);
  });

  it('becomes an ordinary face-down card once unlocked and flips when exposed', () => {
    const { state } = createLockFixture(BURIED_LOCK_SPEC);

    const unlocked = play(state, {
      type: 'ACTIVATE_CATEGORY',
      cardId: cardId(COLORS),
      slotIndex: 1,
    });
    expect(unlocked.collectedKeyIds).toEqual([CAT]);
    expect(isLocked(unlocked, cardId(PETS))).toBe(false);
    expect(faceUp(unlocked, PETS)).toBe(false);

    const exposed = playAll(unlocked, exposeWithFlowers);

    expect(faceUp(exposed, PETS)).toBe(true);
    expect(exposed.movesRemaining).toBe(unlocked.movesRemaining - 2);
  });
});

describe('a chain of locks', () => {
  it('opens lock B first, which exposes the key of lock A', () => {
    const { state } = createLockFixture(CHAIN_SPEC);
    expect(faceUp(state, PETS)).toBe(false);
    expect(faceUp(state, COLORS)).toBe(false);

    const bOpen = play(state, { type: 'ACTIVATE_CATEGORY', cardId: cardId(FLOWERS), slotIndex: 0 });
    expect(faceUp(bOpen, COLORS)).toBe(true);
    expect(faceUp(bOpen, PETS)).toBe(false);

    const aOpen = play(bOpen, { type: 'ACTIVATE_CATEGORY', cardId: cardId(COLORS), slotIndex: 1 });
    expect(aOpen.collectedKeyIds).toEqual([ROSE, CAT]);
    expect(faceUp(aOpen, CAT)).toBe(true);
    expect(faceUp(aOpen, PETS)).toBe(true);
  });

  it('plays through to the end of the level', () => {
    const { state } = createLockFixture(CHAIN_SPEC);

    expect(playAll(state, CHAIN_SOLUTION).status).toBe('LEVEL_COMPLETED');
  });
});
