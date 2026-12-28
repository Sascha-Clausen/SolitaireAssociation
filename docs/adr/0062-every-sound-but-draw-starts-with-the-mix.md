# ADR-0062: Every sound but Draw starts with the Mix

- **Status:** Amended by ADR-0063 and ADR-0064
- **Decided:** 2026-12-28, by Erik
- **Origin:** the PR "Start every sound but Draw with a Mix of Classic and Marimba"; amends ADR-0039, supersedes ADR-0060
- **Bounded context:** Presentation

## Context

Each sound had two versions, the Classic file and our own on Marimba. Erik compared blends of the two and chose one for every sound. For Draw the choice then went back to the plain Classic sound.

## Decision

- A third bank, `mix`, holds those blends, and every sound but Draw starts on it. Draw starts on `classic`; its blend stays in the bank, because every bank covers every cue.
- Thirteen are **fused**: in a card sound, the Classic sound strikes the Marimba's notes; in a tune, the Marimba gives each note its attack and the saxophone its body. Draw and Category are **tuned**: the Classic sound with its notes beside it. Category is the opening of the tuned Win, not of the Win that ships.
- A Mix sound has two sources: the notes in `sound-sources/mix/<cue>.mid` and the Classic file, joined by the recipe of its cue in `scripts/sound-mix.mjs`. `npm run render:sounds` writes `assets/sounds/mix/<cue>.m4a`, which is never edited by hand.
- A sound menu choice saved before the Mix existed is not read, so that every player hears the new defaults once. The fields are named `…Sound`; the old `sound…` fields are ignored.

## Consequences

- A changed Classic file changes the Mix: run `npm run render:sounds` again.
- A new sound needs a recipe and a MIDI file in the Mix bank.
- Classic and Marimba stay complete, because a player can pick either for every sound.

## Rules

`docs/game-rules.md` §12.4 and §12.5; `docs/level-format.md` §8.
