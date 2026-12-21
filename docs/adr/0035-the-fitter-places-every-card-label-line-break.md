# ADR-0035: The fitter, not Android, places every line break on a card label

- **Status:** Accepted
- **Decided:** 2026-12-21, by Erik (SOL-39)
- **Origin:** SOL-39
- **Bounded context:** Presentation

## Context

ADR-0021 fitted the centred label of a card and placed a line break only for a hand-picked split. For a space or a hyphen it sized the font so that each piece fit and left the wrapping to Android. On the phone that failed: `Flip-Flops` on the waste pile was drawn as `Flip-Flo` over `ps`, because Android's line breaker did not break after the hyphen and filled the line instead. `npm run report:card-labels` had modelled Android as breaking after hyphens, so it reported nothing.

## Decision

- `fitCardLabel` decides every line break and returns the text with a newline at each one. Android only draws the lines; it never picks a break.
- A label that fits on one line at full size stays on one line. Otherwise it breaks between its words and after its own hyphen, never inside a word, and fills each line greedily. A word too wide at 70% still splits at its hand-picked point (ADR-0021).
- A label never gets more lines than its Text allows: 3 on a word card, 2 on a category card, one shared constant for each. It shrinks first, because a smaller size lets more words share a line. When no size down to 70% fits the limit, a split word stays whole and the label may shrink down to 60% (`Workshop Tools` on the narrowest Hard card).
- The card report treats a hyphen without a planned newline as no break opportunity.

## Consequences

- A new view that draws a centred card label passes its Text's line limit to `fitCardLabel`. Do not leave a break to the native line breaker.
- Android's own line breaking is not relied on anywhere in a fitted label; a test sweeps every bank label for lines that fit, the line limit and breaks inside a word.
- The phone's Large and Largest font sizes are not covered; the report lists the labels that break there.

## Rules

- `docs/ui.md` §7, the bullet on centred card words.
