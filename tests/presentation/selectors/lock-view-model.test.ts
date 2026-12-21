import { selectGameViewModel } from '@/presentation/selectors/game-view-model';
import { cardId } from '@tests/support/fixtures/engine';
import {
  BURIED_LOCK_SPEC,
  CAT,
  COLORS,
  FLOWERS,
  PETS,
  ROSE,
  TOP_LOCK_SPEC,
  createLockFixture,
  play,
  playAll,
} from '@tests/support/fixtures/locks';

const cardOf = (viewModel: ReturnType<typeof selectGameViewModel>, id: string) => {
  const card = viewModel.tableauColumns.flatMap((column) => column.cards).find((c) => c.id === id);
  if (!card) {
    throw new Error(`No card ${id} on the board.`);
  }
  return card;
};

describe('selectGameViewModel with locks', () => {
  it('marks a locked top lock with its color, its key count and no drag', () => {
    const { level, state } = createLockFixture(TOP_LOCK_SPEC);

    const lock = cardOf(selectGameViewModel(state, level), COLORS);

    expect(lock.faceUp).toBe(false);
    expect(lock.locked).toBe(true);
    expect(lock.lockMark).toEqual({ role: 'lock', color: 'red' });
    expect(lock.keyCount).toEqual({ current: 0, total: 2 });
    expect(lock.draggable).toBe(false);
  });

  it('marks an uncollected face-down key with the color of its lock', () => {
    const { level, state } = createLockFixture(TOP_LOCK_SPEC);

    const key = cardOf(selectGameViewModel(state, level), CAT);

    expect(key.lockMark).toEqual({ role: 'key', color: 'red' });
    expect(key.locked).toBeFalsy();
  });

  it('marks a buried lock without making it a locked card', () => {
    const { level, state } = createLockFixture(BURIED_LOCK_SPEC);

    const lock = cardOf(selectGameViewModel(state, level), PETS);

    expect(lock.lockMark).toEqual({ role: 'lock', color: 'violet' });
    expect(lock.locked).toBeFalsy();
    expect(lock.keyCount).toBeUndefined();
  });

  it('counts the collected keys on the lock', () => {
    const { level, state } = createLockFixture(TOP_LOCK_SPEC);
    const drawn = play(state, { type: 'ACTIVATE_CATEGORY', cardId: cardId(PETS), slotIndex: 0 });

    expect(cardOf(selectGameViewModel(drawn, level), COLORS).keyCount).toEqual({
      current: 1,
      total: 2,
    });
  });

  it('shows no mark on a face-up card, a collected key or an unlocked lock', () => {
    const { level, state } = createLockFixture(TOP_LOCK_SPEC);
    const open = playAll(state, [
      { type: 'ACTIVATE_CATEGORY', cardId: cardId(FLOWERS), slotIndex: 1 },
      { type: 'ACTIVATE_CATEGORY', cardId: cardId(PETS), slotIndex: 0 },
    ]);
    const viewModel = selectGameViewModel(open, level);

    expect(open.cards[cardId(ROSE)]?.faceUp).toBe(true);
    for (const id of [CAT, COLORS]) {
      const card = cardOf(viewModel, id);
      expect(card.faceUp).toBe(true);
      expect(card.lockMark).toBeNull();
      expect(card.locked).toBeFalsy();
    }
  });
});
