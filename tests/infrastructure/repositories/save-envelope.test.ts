import {
  decodeSaveEnvelope,
  encodeSaveEnvelope,
  GAME_SAVE_VERSION,
  STORAGE_KEYS,
} from '@/infrastructure/repositories/save-envelope';

describe('save envelope', () => {
  it('round-trips a versioned payload', () => {
    const payload = { levelId: 'level-001', movesRemaining: 12 };

    const encoded = encodeSaveEnvelope(GAME_SAVE_VERSION, payload);

    expect(JSON.parse(encoded)).toEqual({
      version: GAME_SAVE_VERSION,
      data: payload,
    });
    expect(decodeSaveEnvelope(encoded, GAME_SAVE_VERSION)).toEqual(payload);
  });

  it('uses a separate key for each document', () => {
    const keys = Object.values(STORAGE_KEYS);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('returns null for missing data', () => {
    expect(decodeSaveEnvelope(null, GAME_SAVE_VERSION)).toBeNull();
  });

  it('returns null for malformed JSON', () => {
    expect(decodeSaveEnvelope('{not-json', GAME_SAVE_VERSION)).toBeNull();
  });

  it.each(['42', '"text"', 'null', '[]', 'true'])(
    'returns null for a non-envelope document %p',
    (raw) => {
      expect(decodeSaveEnvelope(raw, GAME_SAVE_VERSION)).toBeNull();
    },
  );

  it('returns null when the version does not match', () => {
    const encoded = encodeSaveEnvelope(GAME_SAVE_VERSION + 1, { levelId: 'level-001' });

    expect(decodeSaveEnvelope(encoded, GAME_SAVE_VERSION)).toBeNull();
  });

  it('returns null when the envelope has no data field', () => {
    const encoded = JSON.stringify({ version: GAME_SAVE_VERSION });

    expect(decodeSaveEnvelope(encoded, GAME_SAVE_VERSION)).toBeNull();
  });
});
