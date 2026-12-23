import { spacing } from '../theme';
import { appTitleHeight } from './app-title';

/** The sizes of the start screen that change with the screen height (`docs/ui.md` §7). */
export type PickerSizes = {
  readonly paddingTop: number;
  readonly paddingBottom: number;
  /** The space between the title, Continue and the games. */
  readonly gap: number;
  readonly continueHeight: number;
  readonly gameHeight: number;
  /** The space above and below a button's text. */
  readonly buttonPadding: number;
};

const REGULAR: PickerSizes = {
  paddingTop: spacing.lg,
  paddingBottom: spacing.xxl,
  gap: spacing.lg,
  continueHeight: 64,
  gameHeight: 64,
  buttonPadding: spacing.md,
};

const COMPACT: PickerSizes = {
  // The title has its own top padding.
  paddingTop: 0,
  paddingBottom: spacing.sm,
  gap: spacing.md,
  continueHeight: 60,
  gameHeight: 52,
  buttonPadding: spacing.sm,
};

export const GAME_GAP = spacing.sm;
/** Settings follows the games after a wider gap. */
export const SETTINGS_EXTRA_GAP = spacing.sm;
export const SETTINGS_HEIGHT = 44;
/** The greeting under Settings. Its line fits Dancing Script's tallest and lowest letters. */
export const GREETING_SIZE = 24;
export const GREETING_LINE_HEIGHT = 30;

const GAME_COUNT = 4;

/**
 * The height of the start screen with these sizes. Continue always counts, even when it is hidden,
 * so that the buttons do not shrink when the save is read and Continue appears.
 */
export function pickerHeight(windowWidth: number, sizes: PickerSizes): number {
  return (
    sizes.paddingTop +
    appTitleHeight(windowWidth) +
    sizes.gap +
    sizes.continueHeight +
    sizes.gap +
    GAME_COUNT * sizes.gameHeight +
    (GAME_COUNT - 1) * GAME_GAP +
    sizes.gap +
    SETTINGS_EXTRA_GAP +
    SETTINGS_HEIGHT +
    sizes.gap +
    GREETING_LINE_HEIGHT +
    sizes.paddingBottom
  );
}

/** The regular sizes if everything fits `availableHeight`, otherwise the compact ones. */
export function pickerSizes(windowWidth: number, availableHeight: number): PickerSizes {
  return pickerHeight(windowWidth, REGULAR) <= availableHeight ? REGULAR : COMPACT;
}
