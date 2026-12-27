import { spacing } from '../theme';
import {
  calculateCardSize,
  calculateFoundationSpacing,
  CARD_ASPECT_RATIO,
  cardLayout,
  tableauStripHeight,
  type CardSize,
  type FoundationSpacing,
} from './card-layout';
import { PILE_GAP } from './draw-turn';

/** Every size and position the game board needs (`docs/ui.md` §7). */
export type BoardLayout = {
  readonly cardSize: CardSize;
  /** The space between the tableau columns. */
  readonly columnGap: number;
  /** The space beside the piles and the tableau. */
  readonly sidePadding: number;
  readonly foundation: FoundationSpacing;
  /** The strip a covered tableau card shows. */
  readonly stripHeight: number;
};

export type BoardLayoutInput = {
  readonly windowWidth: number;
  readonly windowHeight: number;
  /** The part of the window height the game does not get, such as the system bars. */
  readonly reservedHeight: number;
  readonly columnCount: number;
  readonly slotCount: number;
};

/** A window whose shorter side is at least this is a tablet, as Android's own `sw600dp`. */
const TABLET_MIN_SIDE = 600;

export const tabletLayout = {
  /** The widest board, as a share of the window width; more if its cards would be under phone size. */
  boardShare: 0.875,
  /** Between the columns, and as between the piles; less when the cards need the width. */
  maxColumnGap: PILE_GAP,
  maxCardWidth: 200,
  /** The height never makes cards narrower than this: in a low window the board scrolls instead. */
  minHeightLimitedWidth: 64,
  /** The cards are as large as a column of this many cards fits the height. */
  fittedCards: 7,
  /** Spare height widens the strips as long as a column of this many cards still fits. */
  fannedCards: 10,
  /** The widest strip, as a multiple of the regular one. */
  maxStripStretch: 1.35,
} as const;

/** The header and the action bar, also with a larger font. */
const BARS_HEIGHT = 148;
/** The space around the piles, the foundation and the tableau. */
const BOARD_SPACING = spacing.sm * 4 + spacing.md * 2;

const cardHeightOf = (cardWidth: number) => Math.round(cardWidth * CARD_ASPECT_RATIO);

/** What the piles and the foundation leave for the strips above a column's top card. */
function heightForStrips(availableHeight: number, cardWidth: number): number {
  return availableHeight - 3 * cardHeightOf(cardWidth);
}

/**
 * The board of a tablet: cards as large as the width and the height allow, whichever is smaller,
 * in the middle of the screen. In a window too low for readable cards, the board scrolls. The
 * piles, the foundation and the tableau share the same edges.
 */
function tabletBoard(input: BoardLayoutInput): BoardLayout {
  const {
    boardShare,
    maxColumnGap,
    maxCardWidth,
    minHeightLimitedWidth,
    fittedCards,
    fannedCards,
    maxStripStretch,
  } = tabletLayout;
  const { windowWidth } = input;
  const slotCount = Math.max(1, input.slotCount);
  const places = Math.max(1, input.columnCount, slotCount);
  const availableHeight = input.windowHeight - input.reservedHeight - BARS_HEIGHT - BOARD_SPACING;

  const sharedWidth = (windowWidth * boardShare - (places - 1) * maxColumnGap) / places;
  let width = Math.max(
    Math.floor(Math.min(maxCardWidth, sharedWidth)),
    calculateCardSize(windowWidth, places).width,
  );
  while (
    width > minHeightLimitedWidth &&
    heightForStrips(availableHeight, width) < (fittedCards - 1) * tableauStripHeight(width)
  ) {
    width -= 1;
  }

  const regularStrip = tableauStripHeight(width);
  const roomyStrip = Math.floor(heightForStrips(availableHeight, width) / (fannedCards - 1));
  const stripHeight = Math.max(
    regularStrip,
    Math.min(roomyStrip, Math.round(regularStrip * maxStripStretch)),
  );

  // Cards as wide as a phone board's leave at least the phone's gap.
  const freeWidth = windowWidth - 2 * cardLayout.boardPadding - places * width;
  const columnGap = Math.min(maxColumnGap, Math.floor(freeWidth / Math.max(1, places - 1)));
  const boardWidth = places * width + (places - 1) * columnGap;
  const sidePadding = (windowWidth - boardWidth) / 2;
  // The outer slots line up with the outer columns; a single slot stands in the middle.
  const foundation =
    slotCount === 1
      ? { gap: columnGap, edge: (windowWidth - width) / 2 }
      : { gap: (boardWidth - slotCount * width) / (slotCount - 1), edge: sidePadding };

  return {
    cardSize: { width, height: cardHeightOf(width) },
    columnGap,
    sidePadding,
    foundation,
    stripHeight,
  };
}

/** The board of a phone: it fills the width, and a long column scrolls. */
function phoneBoard({ windowWidth, columnCount, slotCount }: BoardLayoutInput): BoardLayout {
  const cardSize = calculateCardSize(windowWidth, columnCount, slotCount);
  return {
    cardSize,
    columnGap: cardLayout.columnGap,
    sidePadding: cardLayout.boardPadding,
    foundation: calculateFoundationSpacing(windowWidth, slotCount, cardSize.width),
    stripHeight: tableauStripHeight(cardSize.width),
  };
}

export function calculateBoardLayout(input: BoardLayoutInput): BoardLayout {
  const isTablet = Math.min(input.windowWidth, input.windowHeight) >= TABLET_MIN_SIDE;
  return isTablet ? tabletBoard(input) : phoneBoard(input);
}
