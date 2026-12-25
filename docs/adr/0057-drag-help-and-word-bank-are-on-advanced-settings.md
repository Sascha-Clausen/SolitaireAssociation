# ADR-0057: Drag help and Word bank are on the Advanced settings screen

- **Status:** Accepted
- **Decided:** 2026-12-25, by Erik
- **Origin:** the PR "Move Drag help and Word bank to Advanced settings"; amends ADR-0027, ADR-0030 and ADR-0040
- **Bounded context:** Presentation, Persistence

## Context

ADR-0027 put every player setting on one screen, because store builds had no other. Since ADR-0040 every player has the Advanced settings. Drag help and Word bank are fine-tuning that few players need, and they made the Settings screen longer.

## Decision

- Settings shows Sound, Language and Theme. Advanced settings shows Word bank, first in Generation, and Drag help, first in Drag.
- Both stay player settings: fields of the player-settings entry, not options. Saved choices keep working, and the word bank keeps following the language in one write (ADR-0031).
- Reset to defaults on Advanced settings covers everything that screen shows, so also these two: Drag help goes On, Word bank to the default bank of the current language. Sound, Language and Theme stay.
- A word bank change still applies to the next new game only. Both screens say so while the bank differs from the one they opened with.

## Consequences

- Where a setting is shown and where it is stored are separate questions. Do not move these two fields into the `OptionsStore`.
- A player setting added to the Advanced settings screen must also join its Reset (`withAdvancedDefaults`).

## Rules

`docs/game-rules.md` §12.4 and §12.7; `docs/level-format.md` §8.
