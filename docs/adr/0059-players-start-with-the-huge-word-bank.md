# ADR-0059: Players start with the huge word bank

- **Status:** Accepted
- **Decided:** 2026-12-27, by Erik
- **Origin:** the PR "Start with the huge word bank and eight Marimba sounds"; amends ADR-0031 and ADR-0055
- **Bounded context:** Presentation, Persistence

## Context

A language started with its small, hand-written bank, which repeats itself quickly (ADR-0055). The larger banks had to be found on the Advanced settings screen.

## Decision

- The default bank of a language is its huge one: on first start, after a change of language, after Reset to defaults on Advanced settings, and when a stored bank is missing, invalid or of another language.
- The default is named per language in `src/application/player-settings/word-banks.ts`. It does not follow from the order of the catalog, which lists the banks as small, large, huge.
- There is no migration. A saved bank of the stored language stays.

## Consequences

- A new language names its default bank as well as its catalog entries.
- Do not reorder the catalog to change a default: the order is the order of the buttons.
- The selection sweep and both measurement scripts use the default bank of the default language. A change of default changes them too.

## Rules

`docs/game-rules.md` §12.4 and §12.7; `docs/level-format.md` §8 and §10.
