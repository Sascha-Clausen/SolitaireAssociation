/** A level that was just won by a move (`docs/game-rules.md` §12.2). */
export type Win = {
  readonly id: number;
  /** The slot of the last category, where the burst starts. */
  readonly slotIndex: number;
  /** The flight of the last card and the completion animation. */
  readonly delayMs: number;
};
