import { deepClone, deepFreeze } from '@tests/support/fixtures/deep-freeze';

describe('deepFreeze', () => {
  it('freezes nested objects and arrays', () => {
    const value = deepFreeze({ nested: { list: [1, 2, 3] } });

    expect(Object.isFrozen(value)).toBe(true);
    expect(Object.isFrozen(value.nested)).toBe(true);
    expect(Object.isFrozen(value.nested.list)).toBe(true);
  });

  it('returns primitives unchanged', () => {
    expect(deepFreeze(42)).toBe(42);
    expect(deepFreeze('value')).toBe('value');
    expect(deepFreeze(null)).toBeNull();
  });
});

describe('deepClone', () => {
  it('clones nested objects and arrays', () => {
    const original = { nested: { list: [1, 2] } };
    const clone = deepClone(original);

    expect(clone).toEqual(original);
    expect(clone).not.toBe(original);
    expect(clone.nested).not.toBe(original.nested);
    expect(clone.nested.list).not.toBe(original.nested.list);
  });
});
