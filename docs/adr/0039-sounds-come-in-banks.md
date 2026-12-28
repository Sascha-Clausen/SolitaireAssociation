# ADR-0039: Sounds come in banks, and each sound picks its own

- **Status:** Amended by ADR-0040, ADR-0060, ADR-0062, ADR-0063 and ADR-0064
- **Decided:** 2026-12-22, by Erik (SOL-69)
- **Origin:** SOL-69
- **Bounded context:** Presentation

## Context

The game gets its own sounds, to be judged on a phone next to today's files. Some may be better than today's and some not, so switching the whole set at once would force an all-or-nothing choice. Android needs a decoder for MIDI that Expo Go does not include.

## Decision

- A **bank** is a full table of cues: `classic` (today's files) and `marimba` (our own). Every bank covers every cue; `null` means silent.
- Each sound picks its bank on its own, as a development option in the sound menu. The default is `classic`. There is no switch for all sounds at once.
- Each of our sounds is composed as a `.mid` file in `sound-sources/<bank>/`, the only source of its notes. `npm run render:sounds` synthesizes it to `assets/sounds/<bank>/<cue>.m4a`. The app ships and plays only the `.m4a`, which is never edited by hand.
- Every shipped file lasts at least 1 s, padded with silence.

## Consequences

- A new cue needs a line in every bank and, if it has a sound, a row in the sound menu.
- A third bank is a new table, one more value of `SoundBank` and of the menu's choices, and its name.
- This replaces only the single cue table of ADR-0012. The rest stands.
- Making Marimba the default for players is a later decision.

## Rules

`docs/game-rules.md` §12.4 and §12.5; `docs/level-format.md` §8.
