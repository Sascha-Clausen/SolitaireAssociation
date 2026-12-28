# ADR-0063: A foundation placement has its own sound

- **Status:** Accepted
- **Decided:** 2026-12-28, by Erik
- **Origin:** the PR "Give foundation placements their own sound"; amends ADR-0039 and ADR-0062
- **Bounded context:** Presentation

## Context

A category or a word that lands in a foundation slot is progress, but it sounded like any tableau move. Erik asked for a slightly cheerful sound related to Category, and chose two of four mock-ups, Chord and Hop, to compare in play. After playing both he chose Hop as the default. He also found Place too dull, almost like a rejected move: in the Mix its note was lower than that of Thud.

## Decision

- **Foundation** is a cue of its own, for a category activation and a correct word assignment. It has the priority of Place, so a completed category, a completed level or an opened lock still plays only its own sound.
- Foundation is in no bank. It has versions of its own, `chord` and `hop`, and its row in the sound menu switches between them. The default is `hop`.
- Both versions are made from Category's notes and its blend of saxophone and Marimba, with a little of Place's card sound. They are shorter and quieter than Category, which must stay the bigger moment.
- In the Mix, the sounds of progress climb: Place strikes the D and F♯ of Category together, Foundation is louder and longer, and Category plays the whole phrase. Place stays above the note of Thud, so that a move never sounds rejected.
- The Foundation sounds are rendered like the Mix sounds: notes in `sound-sources/mix/foundation-<version>.mid`, a recipe in `scripts/sound-mix.mjs`, and `npm run render:sounds`.

## Consequences

- The rule that every bank covers every cue holds for every cue but Foundation. Do not add Foundation to the banks without a Classic and a Marimba version.
- A new note for Place, Foundation, Category or Thud in the Mix must keep this order.

## Rules

`docs/game-rules.md` §12.4 and §12.5; `docs/level-format.md` §8.
