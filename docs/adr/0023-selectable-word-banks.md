# ADR-0023: The word bank is a development option; changing it cancels the game

- **Status:** Amended by ADR-0026 (the word bank is a player setting and a change keeps the game in progress)
- **Decided:** 2026-12-15, by Erik (SOL-40)
- **Origin:** PR #79 (SOL-40)
- **Bounded context:** Level generation, Presentation

## Context

The game ships one English word bank. A second bank, the English one translated to German, should be selectable while the product is tuned. A game in progress holds words of one bank, and a game mixing banks would be wrong.

## Decision

- Several word banks ship, each a JSON file validated on load. The **Word bank** development option (English or German, English by default) names the bank every new generated or custom game uses.
- The German bank is a translation, with a shorter synonym where a card cannot show the literal word: it has the same category IDs and `neverTogether` pairs as the English bank, so one rule set covers both.
- The word rule is per language: English allows ASCII letters; German also allows `ä ö ü Ä Ö Ü ß`.
- Changing the option (or a reset that changes it) clears the saved game. A save keeps its full level definition (ADR-0005), so a restored game never changes language by itself.
- The bank is not part of the level ID. A level restores from its save; a rebuild from an ID alone uses the bank the option names at that moment.

## Consequences

- A new category goes into every bank. A bank test checks that the German bank mirrors the English category IDs.
- Every bank is swept for long words (ADR-0021): a long word in any bank needs its split point in `word-splits.ts`, and a word too wide for one split is replaced by a shorter synonym. The card-label letter table gives an umlaut its base letter's width, and `report:card-labels` measures both banks the same way with Roboto; still check German labels on a phone.
- The 3D board draws words from a bundled typeface subset (`assets/fonts/`); every character of every bank must be in it, and a test checks that.
- The option is a development option (ADR-0011); a release build uses English until a player setting is designed.

## Rules

`docs/level-format.md` §12, `docs/game-rules.md` §12.4, `docs/generation.md` §1.
