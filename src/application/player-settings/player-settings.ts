/**
 * Player settings (`docs/level-format.md` §10): choices the player makes in the app, kept in
 * their own entry. They apply in release builds too.
 */
export type PlayerSettings = {
  readonly soundEnabled: boolean;
};

export const DEFAULT_PLAYER_SETTINGS: PlayerSettings = {
  soundEnabled: true,
};

/**
 * Reads stored player settings field by field: a missing or non-boolean field takes its default.
 */
export function readPlayerSettings(data: unknown): PlayerSettings {
  const record =
    typeof data === 'object' && data !== null && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : {};
  return {
    soundEnabled:
      typeof record.soundEnabled === 'boolean'
        ? record.soundEnabled
        : DEFAULT_PLAYER_SETTINGS.soundEnabled,
  };
}
