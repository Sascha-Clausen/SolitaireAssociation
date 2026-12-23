import { createEmptyFoundationSlot } from '@/domain/entities/foundation-slot';

describe('FoundationSlot', () => {
  it('creates a fresh empty slot', () => {
    const first = createEmptyFoundationSlot();
    const second = createEmptyFoundationSlot();

    expect(first).toEqual({ categoryCardId: null, assignedWordIds: [] });
    expect(first).not.toBe(second);
    expect(first.assignedWordIds).not.toBe(second.assignedWordIds);
  });
});
