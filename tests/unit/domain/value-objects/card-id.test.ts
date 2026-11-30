import { isCardId, parseCardId, unsafeCardId } from '@/domain/value-objects/card-id';

describe('CardId', () => {
  it('parses a non-empty identifier', () => {
    const result = parseCardId('word-flowers-tulip');

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBe('word-flowers-tulip');
    }
  });

  it('preserves the identifier as a branded string at runtime', () => {
    expect(typeof unsafeCardId('card-1')).toBe('string');
    expect(unsafeCardId('card-1')).toBe('card-1');
  });

  it.each(['', '   ', ' card-1', 'card-1 ', 42, null, undefined, {}, []])(
    'rejects the invalid value %p',
    (value) => {
      const result = parseCardId(value);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.issues).toEqual([
          expect.objectContaining({
            code: 'CARD_ID_INVALID',
            path: 'cardId',
          }),
        ]);
      }
    },
  );

  it('uses the supplied issue path', () => {
    const result = parseCardId('', 'cards[0].id');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues[0].path).toBe('cards[0].id');
    }
  });

  it('narrows with isCardId', () => {
    expect(isCardId('card-1')).toBe(true);
    expect(isCardId('')).toBe(false);
    expect(isCardId(42)).toBe(false);
  });
});
