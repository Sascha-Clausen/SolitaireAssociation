# ADR-0040: Advanced settings are for every player

- **Status:** Amended by ADR-0045, ADR-0046 and ADR-0057
- **Decided:** 2026-12-22, by Erik (SOL-64)
- **Origin:** SOL-64
- **Bounded context:** Presentation, Persistence, Delivery workflow

## Context

The tuning options were the Developer options: hidden without a development-tools flag, saved only with it, English only and reached from the start screen (ADR-0015, ADR-0038). Every player should be able to use them. Once they are, the flag guards nothing but a frame-rate counter.

## Decision

- **Advanced settings** (`options` in the code) are for every player in every build. They are always saved, and their text follows the Language setting. They open only from the last row of Settings.
- There is no development-tools flag. Something only a development build should show reads `__DEV__`. Today that is the frame-rate counter on the 3D board.
- Still valid from ADR-0011 and ADR-0015: there is one `OptionsStore`; an option is read when work starts, never at import; a new option is a field with a default, a range and a row, and needs no version bump; Reset to defaults leaves the player settings alone.
- The storage entry of the options keeps its key and version, so values saved by an earlier build still apply.
- Players can pick the 3D board. It stays shelved: the default is Classic and it gets no new features (ADR-0034).

## Consequences

- A new option needs its text in both language tables, and its default is what most players get.
- Do not bring back a build switch for these screens. If one is needed, it takes a new ADR.
- This supersedes ADR-0015, and replaces what ADR-0018, ADR-0020, ADR-0031, ADR-0034, ADR-0038 and ADR-0039 say about development tools or development options. The rest of them stands.

## Rules

`docs/game-rules.md` §12.4, §12.6 and §12.7; `docs/level-format.md` §8.
