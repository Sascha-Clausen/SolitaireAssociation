import {
  encodeSaveEnvelope,
  GAME_SAVE_VERSION,
  readSaveEnvelope,
  READABLE_GAME_SAVE_VERSIONS,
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
    expect(readSaveEnvelope(encoded, [GAME_SAVE_VERSION])).toEqual({
      version: GAME_SAVE_VERSION,
      data: payload,
    });
  });

  it('uses a separate key for each document', () => {
    const keys = Object.values(STORAGE_KEYS);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('returns null for missing data', () => {
    expect(readSaveEnvelope(null, [GAME_SAVE_VERSION])).toBeNull();
  });

  it('returns null for malformed JSON', () => {
    expect(readSaveEnvelope('{not-json', [GAME_SAVE_VERSION])).toBeNull();
  });

  it.each(['42', '"text"', 'null', '[]', 'true'])(
    'returns null for a non-envelope document %p',
    (raw) => {
      expect(readSaveEnvelope(raw, [GAME_SAVE_VERSION])).toBeNull();
    },
  );

  it('returns null when the version does not match', () => {
    const encoded = encodeSaveEnvelope(GAME_SAVE_VERSION + 1, { levelId: 'level-001' });

    expect(readSaveEnvelope(encoded, [GAME_SAVE_VERSION])).toBeNull();
  });

  it('returns null when the envelope has no data field', () => {
    const encoded = JSON.stringify({ version: GAME_SAVE_VERSION });

    expect(readSaveEnvelope(encoded, [GAME_SAVE_VERSION])).toBeNull();
  });
});

describe('readSaveEnvelope', () => {
  it('reads the version an envelope was written in, when it is accepted', () => {
    const encoded = encodeSaveEnvelope(2, { levelId: 'level-001' });

    expect(readSaveEnvelope(encoded, READABLE_GAME_SAVE_VERSIONS)).toEqual({
      version: 2,
      data: { levelId: 'level-001' },
    });
  });

  it('reads the current game save version and nothing newer', () => {
    expect(READABLE_GAME_SAVE_VERSIONS).toEqual([2, 3, GAME_SAVE_VERSION]);
    expect(GAME_SAVE_VERSION).toBe(4);
    expect(
      readSaveEnvelope(encodeSaveEnvelope(GAME_SAVE_VERSION + 1, {}), READABLE_GAME_SAVE_VERSIONS),
    ).toBeNull();
    expect(readSaveEnvelope(encodeSaveEnvelope(1, {}), READABLE_GAME_SAVE_VERSIONS)).toBeNull();
  });

  it('returns null for a version that is not a number', () => {
    const raw = JSON.stringify({ version: '3', data: {} });

    expect(readSaveEnvelope(raw, READABLE_GAME_SAVE_VERSIONS)).toBeNull();
  });
});
