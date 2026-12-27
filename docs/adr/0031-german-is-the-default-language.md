# ADR-0031: German is the default language, a player setting that switches at once

- **Status:** Amended by ADR-0038, ADR-0040 and ADR-0059
- **Decided:** 2026-12-20, by Erik (SOL-1)
- **Origin:** SOL-1
- **Bounded context:** Presentation, Persistence, Level generation

## Context

The app was English only, and its word bank was a separate player setting (ADR-0027). The players are German speakers, so the app should start in German, offer English as the only other language, and switch without a restart. More word banks per language are planned.

## Decision

- **Language** is a player setting, German (default) or English, in the player-settings entry. The language is never read from the phone's locale. There is no i18n library and no `expo-localization`.
- The text of every player screen (start, game, menu, How to play, overlays, Settings) comes from one table per language, `src/presentation/i18n/`. `useStrings()` returns the current table, so a change of the setting re-renders every screen at once. Pure modules take the table as an argument; they never import a language.
- The development screens (Custom game options, Developer options, the frame-rate counter) stay English in both languages.
- A word bank has a **language**, a field of its JSON file. The Word bank row lists only the banks of the chosen language, and changing the language switches to that language's first bank. The stored `wordBank` is always a bank of the stored `language`; a read repairs a mismatch to the language's default bank.
- A difficulty's name is shown from the level ID (`gen-<mode>-<seed>`) in the current language. The English `level.name` in the domain and in saves does not change, and an old save shows the current language too.
- Theme names live in the tables by theme id; a theme carries no copy.
- The game in progress keeps its words (ADR-0027); only the UI text changes at once. German and English each have their own plural forms, written in their own table.
- The first launch has German and the German bank for everyone. There is no migration: no other players exist yet.

## Consequences

- A new language is a `Language` value, a text table (TypeScript refuses missing keys), a word bank and a catalog entry. A new bank of a known language is one JSON file and one catalog entry (`src/application/player-settings/word-banks.ts`).
- A new player-facing string goes into both tables; `tests/presentation/i18n/` checks that German has every English key.
- Never show `level.name` or a theme name from the domain or registry; use the tables.

## Rules

`docs/game-rules.md` §12 and §12.7; `docs/level-format.md` §8 and §10; `docs/ui.md` §4.
