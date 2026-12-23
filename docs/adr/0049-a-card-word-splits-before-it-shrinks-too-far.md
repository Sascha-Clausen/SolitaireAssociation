# ADR-0049: A card word splits before it shrinks too far

- **Status:** Accepted
- **Decided:** 2026-12-23, by Erik (SOL-65)
- **Origin:** PR #116 (SOL-65)
- **Bounded context:** Presentation

## Context

ADR-0021 split a long word only when it did not fit at 70% of its font size. A word just above that limit stayed on one line and became the smallest text on the board: `Volleyball` was drawn at about 73% beside `Mozza-` over `rella` at full size.

Where the limit reads best is a matter of taste that only a real phone shows. 80% catches the worst words. 85% also catches `Titanium` (83%) and `Countries` (81%), and splits more words that read well whole.

## Decision

- A word that would shrink below a limit splits at its hand-picked point, and only when the split draws it larger than the whole word.
- The limit is the advanced setting **Break words below**, 80% by default, from 70% to 100%.
- The split points cover every bank word that would shrink below 85%. Above that, a word without a split point stays whole.
- Half of a split word never shares its line with another word (`Work-` over `shop Tools` reads badly). A two-word category name therefore never splits, because a category card allows two lines.
- The 70% minimum for a word that cannot split, and the 60% floor for a label at its line limit (ADR-0035) or for a half that is still too wide, stay as they are.
- A word of one syllable, or with no split that reads well, stays whole. The sweep test lists these words.

## Consequences

- A new bank word that would shrink below 85% on any card needs a split point in `word-splits.ts`, or an entry in the sweep test's list of words that stay whole. The sweep names it.
- A default above 85% needs more split points first.
- Code that fits a card label in a game passes the limit from `useCardSplitScale()`, so the face and the word turn agree on the size.

## Rules

- `docs/game-rules.md` §12.4; `docs/ui.md` §7, the bullet on centred card words.
