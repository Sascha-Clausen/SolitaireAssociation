/** Lets the caller stop a level search before it writes the game save. */
export type SearchControl = {
  /** Read after every yield and once more before saving. */
  readonly isCancelled: () => boolean;
  /** Called right before the save starts. From here on the search can't be cancelled. */
  readonly onSaving: () => void;
};
