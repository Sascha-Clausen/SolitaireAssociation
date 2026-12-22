# ADR-0012: Player settings are separate from development options; sound is presentation-only

- **Status:** Amended by ADR-0027 (every player setting lives in the Settings sheet) and ADR-0039 (the cue table is one table per bank) and ADR-0041 (haptics have a strength setting)
- **Decided:** 2026-12-10, by Erik (the sound plan decisions)
- **Origin:** PR #45
- **Bounded context:** Presentation (sound), Persistence (player settings)

## Context

The Sound switch is the player's choice. A release build ignores the development options, so the player's choice must not depend on them, and Options Reset must not undo it. Sound is feedback for an action. It must not change the rules or the saves.

## Decision

- The Sound switch is a player setting with its own versioned entry, `@solitaire-associations/player-settings`, read field by field. A release build reads and writes it. Reset to defaults leaves it alone.
- Each applied action plays at most one cue: the one with the highest priority in `docs/game-rules.md` §12.5.
- Playback uses `expo-audio` and lives in presentation only. Sounds play with the silent switch on, mix with other audio, and do not play in the background.
- Haptics are unchanged and have no switch.

## Consequences

- To add a cue, extend the cue table and the priority table together. Never play two cues for one action.
- Swapping a sound is one line in `SOUND_FILES` (`src/presentation/sound/sound-cues.ts`).
- The player setting never goes into the game save or the options entry.

## Rules

- `docs/game-rules.md` §12.4 and §12.5; `docs/level-format.md` §8.
