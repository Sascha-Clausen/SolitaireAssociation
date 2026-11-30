import {
  EMPTY_FOUNDATION_SLOT,
  createEmptyFoundationSlot,
  isEmptyFoundationSlot,
  isFoundationSlot,
} from '@/domain/entities/foundation-slot';
import { unsafeCardId } from '@/domain/value-objects/card-id';

describe('FoundationSlot', () => {
  it('exposes a frozen empty slot', () => {
    expect(EMPTY_FOUNDATION_SLOT).toEqual({
      categoryCardId: null,
      assignedWordIds: [],
    });
    expect(Object.isFrozen(EMPTY_FOUNDATION_SLOT)).toBe(true);
    expect(Object.isFrozen(EMPTY_FOUNDATION_SLOT.assignedWordIds)).toBe(true);
  });

  it('creates a fresh empty slot', () => {
    const first = createEmptyFoundationSlot();
    const second = createEmptyFoundationSlot();

    expect(first).toEqual(EMPTY_FOUNDATION_SLOT);
    expect(first).not.toBe(second);
    expect(first.assignedWordIds).not.toBe(second.assignedWordIds);
  });

  it('detects empty slots', () => {
    expect(isEmptyFoundationSlot(createEmptyFoundationSlot())).toBe(true);
    expect(
      isEmptyFoundationSlot({
        categoryCardId: unsafeCardId('category-flowers'),
        assignedWordIds: [],
      }),
    ).toBe(false);
    expect(
      isEmptyFoundationSlot({
        categoryCardId: null,
        assignedWordIds: [unsafeCardId('word-flowers-tulip')],
      }),
    ).toBe(false);
  });

  it('accepts structurally valid slots', () => {
    expect(isFoundationSlot(createEmptyFoundationSlot())).toBe(true);
    expect(
      isFoundationSlot({
        categoryCardId: unsafeCardId('category-flowers'),
        assignedWordIds: [unsafeCardId('word-flowers-tulip')],
      }),
    ).toBe(true);
  });

  it.each([
    null,
    {},
    { categoryCardId: 42, assignedWordIds: [] },
    { categoryCardId: '', assignedWordIds: [] },
    { categoryCardId: null, assignedWordIds: 'nope' },
    { categoryCardId: null, assignedWordIds: [''] },
    { categoryCardId: null, assignedWordIds: [42] },
  ])('rejects the invalid slot %p', (value) => {
    expect(isFoundationSlot(value)).toBe(false);
  });
});
