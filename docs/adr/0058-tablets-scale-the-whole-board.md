# ADR-0058: Tablets scale the whole board, and card words ignore the phone's font size

- **Status:** Accepted
- **Decided:** 2026-12-25, by Erik
- **Origin:** the PR "Scale the game board for tablets"
- **Bounded context:** Presentation

## Context

Cards were at most 104 points wide, so a tablet showed a phone-sized tableau with empty space around it, and foundation slots spread much wider than the columns. Stretching only the columns to the full width would have made long columns run off the screen. The tablet also broke card words inside a word (`Rührg` over `erät`): the fitter had sized the lines for the card, and then the font size set in Android made them larger.

## Decision

- A window whose shorter side is at least 600 points gets the tablet board. Smaller windows keep the phone board unchanged.
- The tablet board scales as one piece. The card takes the smaller of a width limit and a height limit and keeps its aspect ratio; gaps, strips, words and marks follow from it.
- The height limit stops at 64-point cards. In a window too low for them the board scrolls, because smaller cards cannot be read or grabbed.
- The board is capped at 87.5% of the window width and centred. It takes more only where the cap would make cards smaller than the phone board's (small tablets, many columns). The piles, the foundation and the tableau share its edges.
- Card size depends on the window and on the column and slot counts only, never on how long the columns are, so cards never change size during a game.
- Card words are drawn at the size the fitter chose, on every device. The phone's font size scales every other text.

## Consequences

- Board sizes come from `calculateBoardLayout`; a component does not derive its own from the window.
- A view that needs the tableau strip reads `useTableauStrip`, not `tableauStripHeight`, or it is wrong on a tablet with height to spare.
- A new text that shows a fitted card word sets `allowFontScaling={false}`.
- A player with a larger font set sees card words at the normal size, because the card leaves no more room for a long one.

## Rules

- `docs/ui.md` §7.
