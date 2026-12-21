export const STORAGE_KEYS = {
  game: '@solitaire-associations/game',
  customSettings: '@solitaire-associations/custom-settings',
  options: '@solitaire-associations/options',
  playerSettings: '@solitaire-associations/player-settings',
} as const;

/** The version a game save is written in. */
export const GAME_SAVE_VERSION = 4;
/**
 * The versions a game save is read in. Version 2 has no locks, and versions 2 and 3 have no saved
 * words; both are upgraded on load.
 */
export const READABLE_GAME_SAVE_VERSIONS: readonly number[] = [2, 3, GAME_SAVE_VERSION];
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

/** A decoded envelope: the version it was written in and its data. */
export type DecodedEnvelope = { readonly version: number; readonly data: unknown };

/**
 * Reads a versioned envelope, accepting any of `acceptedVersions`.
 *
 * Missing data, malformed JSON, a non-object document, and a version that is not accepted all
 * return `null` so callers can fall back to a fresh game without crashing.
 */
export function readSaveEnvelope(
  raw: string | null,
  acceptedVersions: readonly number[],
): DecodedEnvelope | null {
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
  if (
    typeof envelope.version !== 'number' ||
    !acceptedVersions.includes(envelope.version) ||
    !('data' in envelope)
  ) {
    return null;
  }

  return { version: envelope.version, data: envelope.data ?? null };
}

/** Reads a versioned envelope that must have exactly `expectedVersion`; see `readSaveEnvelope`. */
export function decodeSaveEnvelope(raw: string | null, expectedVersion: number): unknown | null {
  return readSaveEnvelope(raw, [expectedVersion])?.data ?? null;
}
