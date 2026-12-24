/** The whole opening, from the open fan to the visible screens. */
export const OPENING_MS = 1200;
export const OPENING_CARDS = 3;
/** The card width of the fan; `assets/images/splash-icon.png` shows the same fan at this size. */
export const OPENING_CARD_WIDTH = 76;

/** Where each part starts and ends, as shares of the opening. The system splash fades out first. */
const FLOURISH = { from: 0.2, to: 0.6 };
const TITLE = { from: 0.25, to: 0.55 };
const LEAVE_FROM = 0.83;

/** How far an outer card lies from the middle one, as shares of the card width. */
const SPREAD = 0.42;
const DROP = 0.06;
const TILT_DEGREES = 12;
const TITLE_RISE = 16;

function share(t: number, from: number, to: number): number {
  'worklet';
  return Math.min(1, Math.max(0, (t - from) / (to - from)));
}

/** Where a card of the fan is at `t` (0 to 1) of the opening: the fan closes and opens again once. */
export function openingCardPose(
  t: number,
  index: number,
  cardWidth: number,
): { translateX: number; translateY: number; rotate: number } {
  'worklet';
  const side = index - (OPENING_CARDS - 1) / 2;
  const open = 1 - Math.sin(Math.PI * share(t, FLOURISH.from, FLOURISH.to));
  return {
    translateX: side * open * cardWidth * SPREAD,
    translateY: Math.abs(side) * open * cardWidth * DROP,
    rotate: side * open * TILT_DEGREES,
  };
}

/** The title fades in under the fan while it rises to its place. */
export function openingTitlePose(t: number): { opacity: number; translateY: number } {
  'worklet';
  const shown = share(t, TITLE.from, TITLE.to);
  return { opacity: shown, translateY: (1 - shown) * TITLE_RISE };
}

/** The screens fade in at the end, while the fan and the title fade out. */
export function screensOpacity(t: number): number {
  'worklet';
  return share(t, LEAVE_FROM, 1);
}
