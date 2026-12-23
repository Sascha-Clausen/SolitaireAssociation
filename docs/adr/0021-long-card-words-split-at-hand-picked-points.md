# ADR-0021: A long card word splits at a hand-picked point, never inside a word by chance

- **Status:** Amended by ADR-0035 (the fitter places every line break, not only the split) and ADR-0049 (a word splits below an adjustable limit, 80% by default, not 70%)
- **Decided:** 2026-12-12, by Erik
- **Origin:** PR #73 (SOL-5)
- **Bounded context:** Presentation

## Context

The centred word on a classic-board card is drawn on up to three lines with the native shrink-to-fit. A single word wider than the card wraps onto three lines before the shrink starts, so on a Hard card (6 columns, about 51 points wide) words such as Screwdriver and Strawberry broke at whatever letter hit the edge. Category names had the same fault.

Three ways to choose a split point were weighed:

- A letter rule in code, for example a break between two consonants near the middle of the word. Tried on the bank, it split about half of the long words badly (`Pinea-pple`, `Butte-rfly`, `Recta-ngle`).
- Android's own hyphenation, a `Text` prop. It follows the phone's language, so a German phone applies German patterns to English words; Jest cannot test it; and it hyphenates before it shrinks.
- A hand-picked split point for each long word in the bank. The bank is small and fixed, so the list stays short.

## Decision

- A card label is fitted before it is drawn (`fitCardLabel`). Its width is estimated from a table of bold letter widths, taken from the bundled Droid Sans Bold, which runs wider than the phone's Roboto for most letters, so an estimate mostly errs towards splitting. `npm run report:card-labels` checks the result against Roboto's real widths.
- A word too wide at full size shrinks, down to 70%. A single word still too wide there splits once at its hand-picked point, with a hyphen ending the first line, and goes back to full size.
- Split points are hand-picked, in `src/presentation/layout/word-splits.ts`. A test sweeps every word and category name in the bank over every 4- to 6-column card on a 360- to 480-point phone, so a new long word without a split point fails the build.
- The 3D board does not split words; it shrinks them onto one line.

## Consequences

- Adding a long word or category name to the bank means adding its split point to the list, as the sweep demands. Do not replace the list with a letter rule or the native hyphenation without a new ADR.
- The letter table must not be narrowed below the font it stands in for, or a word judged to fit can still break mid-word on the phone.
- A change to the card padding, the selected border, the card width formula or the column counts changes which words split; the sweep shows which.

## Rules

- `docs/ui.md` §7, the bullet on centred card words.
- `docs/game-rules.md` §12.6, Words.
