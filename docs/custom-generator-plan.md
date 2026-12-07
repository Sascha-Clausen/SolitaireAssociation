# Phase 14 — Custom generator plan

**Status:** Open. No work package has started.

**Goal:** A development-only "Custom" mode for playtesting the generator. Next to Easy, Medium and Hard, the picker offers Custom. It opens a settings screen with ten generation values. Generate saves them, builds a level from them within one second, and opens the game. If no level passes in that second, a message names the check that failed most often.

The game rules do not change. A Custom level is an ordinary `LevelDefinition`, built by the same reverse construction and proven by the same solution replay. Easy, Medium and Hard keep their output for every seed, so `GENERATOR_VERSION` stays 5. No new dependency and no development build are needed.

## Decisions

Decided by Erik on 2026-12-07.

| Topic | Decision |
|---|---|
| Audience | A tester tool. The picker shows Custom only when `__DEV__` is true (Expo Go with the dev server). Release builds never show it. |
| Minimum solution length | A filter, not steering: a construction whose witness solution is shorter is rejected like any other missed band, and the search goes on. |
| Recycles | One exact number: the band is `{ min: n, max: n }`. |
| Mixing | A target plus a window the tester sets (`mixingTolerance`). |
| Level ID | `gen-custom-<seed>`. A Custom game comes back only from its version-2 save, which holds the full definition. Without a save, loading fails with "The game could not be loaded". |
| Time limit | Time replaces the seed limit: new seeds are tried until a level passes or 1000 ms have passed. The search yields to the UI between seeds, so the spinner keeps turning. The clock is a port, so tests fake it. |
| Failure hint | The timeout message names the most-missed check and its count, for example "mixing missed 180 of 200 attempts". |
| Controls | One − / + stepper per value, clamped to the ranges below. No free text, so no input is invalid. |
| Saving | Saved when Generate is tapped, before generation, so a timed-out set stays on screen. Leaving without Generate keeps the last saved values. |
| Storage | Its own AsyncStorage key and versioned envelope, apart from the game save and progress. A missing or invalid entry falls back to the starting values. |
| Flow | Picker → Custom → settings screen → Generate. A game in progress asks for confirmation first (the existing dialog). On a timeout the screen stays, with the message. |
| Hidden knobs | Words per category stay 3 to 9, `maxExtraMoves` stays 0. The draw chance is shown. |
| Level name | "Custom". |

## Settings

| Setting | Config field | Range | Step | Starting value |
|---|---|---|---|---|
| Foundation slots | `foundationSlots` | 1 to 6 | 1 | 3 |
| Tableau columns | `columns` | 3 to 8 | 1 | 5 |
| Face-down cards, first column | `firstColumnFaceDown` (new) | 0 to 6 | 1 | 2 |
| Minimum draw pile | `drawPile.min` | 0 to 120 | 5 | 50 |
| Recycles | `recycles` (exact) | 0 to 4 | 1 | 1 |
| Category mixing | `mixing` | 0 to 100% | 5 | 55% |
| Mixing window | `mixingTolerance` | ±0 to ±50 | 5 | ±15 |
| Minimum solution length | `minSolutionLength` (new) | 0 to 400 | 10 | 0 |
| Slack | `slack` | 0 to 200% | 5 | 35% |
| Draw chance | `steering.draw` | 0 to 100% | 5 | 40% |

Starting values are Medium's, except recycles (Medium allows 0 or 1; the exact value starts at 1). At 8 columns cards reach their 44-point minimum and the board scrolls sideways, which `docs/ui.md` already covers. Combinations that cannot work, such as a deck smaller than the tableau or recycles with an empty draw pile, end in the timeout message; they are not blocked up front.

## Work packages

Docs first, then tests, then code (AGENTS.md workflow), through `/tdd-cycle`. Each package ends green on its suites and is one PR.

### WP0: Docs

- This plan, registered in `tests/architecture/docs.test.ts`, and the Status in `AGENTS.md`.
- Each later package updates `docs/generation.md`, `docs/level-format.md` §11 and, for WP4, `docs/ui.md` and `docs/game-rules.md` in the same PR as its code. The docs describe what is merged.

### WP1: Domain (PR 1)

- `DifficultyConfig` gains `firstColumnFaceDown` (2 for every preset, replacing the `FIRST_COLUMN_FACE_DOWN` constant) and `minSolutionLength` (0 for every preset). `tableauLayout` reads the new field.
- `findOutOfBand` gains the knob `solutionLength`, last in its order. With a minimum of 0 it never fires, so presets keep their output.
- `custom-settings.ts`: the `CustomSettings` type, `CUSTOM_SETTING_RANGES` (range, step, starting value), `DEFAULT_CUSTOM_SETTINGS`, `isValidCustomSettings` and `customConfig(settings): DifficultyConfig`.
- `GeneratedMode = Difficulty | 'custom'`. `generatedLevelId` and `parseGeneratedLevelId` accept `custom`; `generateLevel` takes the mode and, for `custom`, requires `options.config`.
- Tests: preset configs unchanged, layout from `firstColumnFaceDown` including 0, the solution-length knob, every setting maps to its field, ranges and defaults, the ID round trip. The 50-seed property test and the 500-seed sweep stay green unchanged.

### WP2: Application (PR 2)

- Ports: `CustomSettingsRepository` (`load`, `save`) and `GenerationClock` (`now()`, `yield()`).
- `loadCustomSettings`: the saved values, or the defaults on a missing or failed read.
- `createCustomGame(settings)`: saves the settings (a failure is listed, not fatal), reads the previous categories as `avoid` like `createGeneratedGame`, then tries seeds until a level passes or `CUSTOM_TIME_LIMIT_MS` (1000) has passed, yielding after each seed. It counts missed knobs through `onAttempt` and `NO_COMPATIBLE_CATEGORIES` results. A timeout throws `CustomGenerationTimedOutError` with the attempt count and the most-missed check; the game save stays as it was.
- The save metadata accepts `custom`. `GameSession.load` for `gen-custom-…` restores a matching save; without one it throws `LevelNotFoundError`.
- Tests with the in-memory fakes and a fake clock: success, timeout after the limit, the hint, yields between seeds, settings saved before generating, the save left alone on a timeout, load with and without a save.

### WP3: Infrastructure (PR 3)

- `AsyncStorageCustomSettingsRepository` under a new `STORAGE_KEYS` entry, envelope version 1, validated with `isValidCustomSettings`.
- The game repository's metadata check accepts `custom`.
- `GenerationClock` from `Date.now` and a zero-delay `setTimeout`; both wired in the composition root.
- Tests: round trip, missing, corrupt, wrong version and out-of-range entries fall back, a `custom` game save round trip.

### WP4: Presentation (PR 4)

- Route `src/app/custom.tsx`, a thin wrapper around `CustomSettingsScreen`. Run `npx expo start` once after adding it.
- The picker shows a Custom button under Hard when `__DEV__` is true; it navigates to the route.
- `useCustomSettings`: loads the values, steps them within range, generates, and maps the timeout to the error text.
- `CustomSettingsScreen`: ten stepper rows with the value and unit, Generate, the busy row, the error box, and the replace dialog. Each stepper has `accessibilityRole="adjustable"` with increment and decrement actions, and test IDs `custom-<setting>-increment` and `custom-<setting>-decrement`.
- Strings in `strings.ts`; the timeout text: "No level could be generated with these settings within 1 second. <check> missed <n> of <total> attempts."
- Tests: the view model, stepping and clamping, the Custom button only in `__DEV__`, Generate saves then navigates, the confirm dialog, the timeout message, the values shown on reopen.

### WP5: Gate

- `npm test`, `npm run typecheck`, `npm run lint`, `npm run test:coverage`.
- iPhone device check in Expo Go: Custom appears in the dev build; the starting values generate and play; the values come back after an app restart; 8 columns and 6 slots fit or scroll; an impossible set (for example draw pile 0 with 4 recycles) shows the timeout message after about a second with a working spinner; a Custom game in progress restores after a restart; Easy, Medium and Hard still start.
- After the device check: delete this plan, add the Phase 14 row to `docs/history.md`, update the Status in `AGENTS.md`.
