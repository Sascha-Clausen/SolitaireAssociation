# ADR-0027: Player settings live in the Settings sheet; the word bank is one of them

- **Status:** Amended by ADR-0029 (Settings opens only from the start screen), ADR-0030 (Settings is a route, not a sheet), ADR-0031 (German is the default; the bank follows the language) and ADR-0057 (Drag help and Word bank are on Advanced settings)
- **Decided:** 2026-12-17, by Erik (SOL-45)
- **Origin:** SOL-45, which also delivers SOL-22
- **Bounded context:** Presentation, Persistence, Level generation

## Context

A store build has no Options screen, so the player could not pick Board, Drag help or the German word bank, and the Settings sheet held only Sound and Theme. The word bank was a development option that cancelled the game in progress (ADR-0023).

## Decision

- Every player setting lives in the **Settings sheet**: Sound, Drag help, Board, Word bank and Theme. It shows in every build, from a Settings row on the start screen and the gear in the game. The development-only screen is captioned **Developer options**, so the two are never confused. Each change applies at once and is saved in the player-settings entry.
- **Word bank** (English or German, English by default) is a player setting, a field of that entry. The word bank repository reads it at each load.
- A word bank change applies to the **next** new game (difficulty, Custom, New level). The game in progress keeps its words, because its save holds the full level definition (ADR-0005). The sheet says so after a change. Changing the bank never clears a save.
- The Options screen (development tools only) holds development options only. Its Reset restores them and touches no player setting.
- A stored `wordBank` in the options entry is ignored. There is no migration: only preview builds could set it.

## Consequences

- A new player setting is a field of `PlayerSettings`, a row in the sheet, and a rule in `docs/game-rules.md` §12.7; never a row on the Options screen.
- A rebuild of a level from its ID alone still uses the bank set at that moment (ADR-0023).

## Rules

`docs/game-rules.md` §12.1, §12.4 and §12.7; `docs/level-format.md` §8 and §10.
