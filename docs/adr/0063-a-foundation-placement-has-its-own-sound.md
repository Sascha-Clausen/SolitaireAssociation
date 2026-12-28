# ADR-0063: A foundation placement has its own sound

- **Status:** Accepted
- **Decided:** 2026-12-28, by Erik
- **Origin:** the PR "Give foundation placements their own sound"; amends ADR-0039 and ADR-0062
- **Bounded context:** Presentation

## Context

A category or a word that lands in a foundation slot is progress, but it sounded like any tableau move. Erik asked for a slightly cheerful sound related to Category, and chose two of four mock-ups, Chord and Hop, to compare in play.

## Decision

- **Foundation** is a cue of its own, for a category activation and a correct word assignment. It has the priority of Place, so a completed category, a completed level or an opened lock still plays only its own sound.
- Foundation is in no bank. It has versions of its own, `chord` and `hop`, and its row in the sound menu switches between them. The default is `hop`.
- Both versions are made from Category's notes and its blend of saxophone and Marimba, with a little of Place's card sound. They are shorter and quieter than Category, which must stay the bigger moment.
- They are rendered like the Mix sounds: notes in `sound-sources/mix/foundation-<version>.mid`, a recipe in `scripts/sound-mix.mjs`, and `npm run render:sounds`.

## Consequences

- The rule that every bank covers every cue holds for every cue but Foundation. Do not add Foundation to the banks without a Classic and a Marimba version.
- When one version wins, remove the other with its files and its menu choice.

## Rules

`docs/game-rules.md` §12.4 and §12.5; `docs/level-format.md` §8.
