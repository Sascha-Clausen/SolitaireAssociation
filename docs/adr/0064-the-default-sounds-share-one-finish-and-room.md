# ADR-0064: The default sounds share one finish and one tiny room

- **Status:** Accepted
- **Decided:** 2026-12-28, by Erik
- **Origin:** the PR "Give the default sounds one finish and one tiny room"; amends ADR-0039, ADR-0062 and ADR-0063
- **Bounded context:** Presentation

## Context

The sounds are made from eleven recordings, and nothing tied them together. Draw stood out most: its plain recording started 0.12 s late, was 6.5 dB louder than Place and peaked above full scale. Erik asked for the same processing on every sound. He compared a shared finish alone, the finish in rooms of three sizes, and one shared card strike for every note, and chose the finish with the tiny room.

## Decision

- Every sound of the Mix bank, both Foundation versions, Place's Kalimba and Draw's Classic go through `scripts/sound-room.mjs` when they are rendered: the same low cut, the same high cut and the same tiny room, a reverb of about 0.09 s. Then each gets the loudness of its row in `CUES` (`scripts/render-sounds.mjs`).
- The room is one fixed response for all of them. Its seed is chosen, not random: a room this small swallows some notes, and this one treats the game's notes most evenly.
- Draw still starts on Classic. That version is now rendered to `assets/sounds/mix/draw-classic.m4a`: the recording without the silence before it, with the finish and the room, at Draw's loudness.
- The other Classic files and Marimba stay as they were. The Classic files are also the sources of the Mix, so they must stay dry; a finished file as a source would get the room twice.

## Consequences

- A new default sound is rendered with the Mix, so that it gets the finish and the room.
- Do not give one sound a room or a filter of its own at the end. Change the shared one and render them all again.
- A sound may ring 0.075 s longer than its limit in `CUES`, which is the room.

## Rules

`docs/game-rules.md` §12.4 and §12.5.
