# ADR-0049: A card word splits before it shrinks below 85%

- **Status:** Accepted
- **Decided:** 2026-12-23, by Erik (SOL-65)
- **Origin:** SOL-65
- **Bounded context:** Presentation

## Context

ADR-0021 split a long word only when it did not fit at 70% of its font size. A word just above that limit stayed on one line and became the smallest text on the board: `Volleyball` was drawn at about 73% beside `Mozza-` over `rella` at full size.

A limit of 80% was weighed. It needs fewer split points, but `Titanium` (83%) and `Countries` (81%), both on the ticket's screenshots, would have stayed small.

## Decision

- A word that would shrink below 85% of its font size splits at its hand-picked point, and only when the split draws it larger than the whole word.
- Half of a split word never shares its line with another word (`Work-` over `shop Tools` reads badly). A two-word category name therefore never splits, because a category card allows two lines.
- The 70% minimum, and the 60% floor that keeps a label within its line limit (ADR-0035), stay as they are. They bound words that cannot split.
- A word of one syllable, or with no split that reads well, stays whole. The sweep test lists these words.

## Consequences

- A new bank word that would shrink below 85% on any card needs a split point in `word-splits.ts`, or an entry in the sweep test's list of words that stay whole. The sweep names it.
- Split points stay hand-picked (ADR-0021). Lowering the limit brings the small words back; raising it splits words that read well whole.

## Rules

- `docs/ui.md` §7, the bullet on centred card words.
