/** The look of the game board (`docs/game-rules.md` §12.6), in the order Options lists them. */
export const BOARD_STYLES = ['auto', '3d', 'classic'] as const;

export type BoardStyleSetting = (typeof BOARD_STYLES)[number];

/**
 * Player settings (`docs/level-format.md` §10): choices the player makes in the app, kept in
 * their own entry. They apply in release builds too.
 */
export type PlayerSettings = {
  readonly soundEnabled: boolean;
  readonly boardStyle: BoardStyleSetting;
  /** Throws and near misses on drops (`docs/game-rules.md` §5.6); off lands only under the finger. */
  readonly dragHelpEnabled: boolean;
};

export const DEFAULT_PLAYER_SETTINGS: PlayerSettings = {
  soundEnabled: true,
  boardStyle: 'auto',
  dragHelpEnabled: true,
};

const isBoardStyle = (value: unknown): value is BoardStyleSetting =>
  (BOARD_STYLES as readonly unknown[]).includes(value);

/**
 * Reads stored player settings field by field: a missing or invalid field takes its default.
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
    boardStyle: isBoardStyle(record.boardStyle)
      ? record.boardStyle
      : DEFAULT_PLAYER_SETTINGS.boardStyle,
    dragHelpEnabled:
      typeof record.dragHelpEnabled === 'boolean'
        ? record.dragHelpEnabled
        : DEFAULT_PLAYER_SETTINGS.dragHelpEnabled,
  };
}
