export const STORAGE_KEYS = {
  game: '@solitaire-associations/game',
  progress: '@solitaire-associations/progress',
  customSettings: '@solitaire-associations/custom-settings',
  options: '@solitaire-associations/options',
  playerSettings: '@solitaire-associations/player-settings',
} as const;

export const GAME_SAVE_VERSION = 2;
export const PROGRESS_SAVE_VERSION = 1;
export const CUSTOM_SETTINGS_VERSION = 1;
export const OPTIONS_VERSION = 1;
export const PLAYER_SETTINGS_VERSION = 1;

type Envelope = {
  readonly version: number;
  readonly data: unknown;
};

/**
 * Serializes a versioned save envelope. The version is part of the stored document so a future
 * schema can reject old data instead of feeding it to the validator.
 */
export function encodeSaveEnvelope(version: number, data: unknown): string {
  const envelope: Envelope = { version, data };
  return JSON.stringify(envelope);
}

/**
 * Reads a versioned envelope.
 *
 * Missing data, malformed JSON, a non-object document, and a version mismatch all return `null`
 * so callers can fall back to a fresh game without crashing.
 */
export function decodeSaveEnvelope(raw: string | null, expectedVersion: number): unknown | null {
  if (raw === null) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return null;
  }

  const envelope = parsed as { readonly version?: unknown; readonly data?: unknown };
  if (envelope.version !== expectedVersion || !('data' in envelope)) {
    return null;
  }

  return envelope.data ?? null;
}
