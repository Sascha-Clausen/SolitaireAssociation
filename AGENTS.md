# Solitaire Associations — Agent Guide

**Solitaire Associations** is an offline solitaire and word-association game for iPhone, built with Expo/React Native and TypeScript. Development happens on Windows 11; the app runs in **Expo Go** on a physical iPhone.

## Status

The MVP is complete and released. `docs/implementation-plan.md` holds the architecture, locked decisions, test strategy, MVP scope, and Definition of Done. Open a new phase plan before adding features.

Phase 9 drag-and-drop (`docs/drag-drop-implementation-plan.md`) is complete. Phase 10 level generation (`docs/level-generation-plan.md`) is complete. Phase 10 replaces the level list with quick play: a difficulty picker generates a new level on the device, and the three shipped levels, level select and progress become **dormant** (kept, wired and tested, but not shown). The app now runs this quick-play flow.

Phase 11 fixed tableau layout (`docs/fixed-layout-plan.md`) is implemented and its automated gate passes (1082 tests, coverage thresholds, `expo-doctor` 20/20, iOS export); the iPhone device check is still open. Every generated level starts with column `i` holding `i + 2` face-down cards under one face-up card, with 5 words per category and 5/7/9 categories.

## Project documents

Source of truth, in this order: `docs/game-rules.md` (game behavior, move costs, statuses, invariants), `docs/level-format.md` (level JSON schema, validation, IDs, authoring, shipped lineup, generated levels, word bank), `docs/implementation-plan.md`. Phase plans: `docs/drag-drop-implementation-plan.md` (Phase 9), `docs/level-generation-plan.md` (Phase 10), `docs/fixed-layout-plan.md` (Phase 11).

Workflow: update the relevant doc when behavior changes, then the tests, then the code. Do not silently diverge from the docs.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. Before writing code that touches an Expo, EAS, or React Native API:

1. Read the major version of `expo` in `package.json`.
2. Fetch the matching docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt and follow its links to the page you need; never answer from memory.

Stack: Expo SDK 58.1, React Native 0.88.1, React 19.3, Expo Router 58, TypeScript 6 (strict). Node >= 22.13; local Node is 26.

## Commands

npm only (`package-lock.json`, no `bun.lock`). Use `npx`, not `bunx`.

```bash
npm test                    # full Jest suite — end-of-task gate only
npm run test:fast           # unit + integration, no RN rendering
npm run test:domain         # domain, gameplay, architecture suites
npm run test:application    # application, gameplay, architecture suites
npm run test:infrastructure # repositories, storage, levels
npm run test:presentation   # presentation logic + component suites
npm run test:components     # RNTL component suites only
npm run test:generation     # 500-seed generator sweep per difficulty
npm run test:unit           # all unit suites
npm run test:integration    # all integration suites
npm run test:changed        # suites affected by git changes
npm run test:failed         # rerun the previous run's failures
npm run test:watch          # full watch; scope it: npm run test:domain -- --watch
npm run test:coverage       # full suite + per-layer thresholds
npm run lint                # = npx expo lint
npm run typecheck           # = npx tsc --noEmit
npm run format              # Prettier (format:check to verify)
npx expo-doctor             # dependency/config diagnosis
npx expo install <package>  # ALWAYS instead of npm/yarn/pnpm add (SDK-compatible versions)
npx expo install --fix      # fix incompatible package versions
npx expo start              # dev server (--tunnel if the iPhone can't reach the LAN)
```

On a fresh checkout, and after adding routes, run `npx expo start` once before typechecking so Expo generates `expo-env.d.ts` and `.expo/types`.

During development, run the narrowest suite that covers the change. Run the full `npm test`, `npm run typecheck`, and `npm run lint` once, at the end, before declaring a task done. `npm run test:coverage` is also end-of-task only.

## Architecture

Dependency direction points inward:

```text
Presentation  ──>  Application  ──>  Domain
       │                               ▲
       └──────────>  Infrastructure ───┘
```

- `src/domain/` — pure game logic: entities, value objects, models, rules, reducer, validators. From Phase 10 also `generation/` (seeded random number generator, word bank validator, difficulty config, generator, solution replay). **Never import React, React Native, Expo, AsyncStorage, or infrastructure code here, and never call `Math.random`.**
- `src/application/` — orchestration and ports: `GameSession`, use cases, `LevelRepository`, `GameRepository`, `ProgressRepository`; from Phase 10 `WordBankRepository`, `SeedSource` and `createGeneratedGame`. No UI or concrete storage imports.
- `src/infrastructure/` — JSON level repository, AsyncStorage repositories, level JSON files, composition root and `ServicesProvider`; from Phase 10 the word bank (`data/word-bank.json`) and its repository.
- `src/presentation/` — screens, components, hooks, selectors, theme, strings. No game rules in components; no direct AsyncStorage access.
- `src/app/` — Expo Router route files **only** (`index.tsx` difficulty picker; the dormant level select has no route; `game/[levelId].tsx` game). Routes are thin wrappers around `src/presentation/screens/`.
- `tests/` — `unit/`, `integration/`, `components/`, plus `fixtures/`, `fakes/` (in-memory repositories), and `setup.ts`.
- `node_modules/` — ignore; do **not** read these files.

Key decisions:

- `GameAction` lives in `src/domain/models/`, because the domain reducer handles it.
- `selectedCardId` is **presentation state** in `useGame`, not part of `GameState`.
- Restart is an application-level use case (it needs the immutable `LevelDefinition`), not a reducer action.
- `ProgressRepository` is separate from `GameRepository` so a corrupt save cannot erase completed-level progress.
- Dormant parts (from Phase 10): `LevelRepository`, `JsonLevelRepository`, `level-001` to `level-003`, `ProgressRepository`, `LevelSelectScreen`, `useLevelSelect`, `loadLevelSelect`. They stay in the composition root and keep their tests, for a future campaign. Do not delete them, and do not route a screen to them without a phase plan.
- Generated levels (Phase 10) are ordinary `LevelDefinition`s with ID `gen-<difficulty>-<seed>`. The game rules do not change for them.
- Two-step engine: `MoveValidator` returns a validated action or a rejection; `gameReducer` applies it immutably.
- Incorrect word associations are a **valid attempt**: they cost one move, leave the card in place, and return a distinct outcome for UI feedback.
- Prefer readonly types, branded IDs, and pure functions. No classes or DI framework without a concrete need.
- Components receive view models and callbacks. They must not compute legal moves or mutate state.
- Do not hardcode levels or game rules in UI components.
- File names are kebab-case; component and type exports are PascalCase.

## Persistence

- AsyncStorage only; no backend.
- Autosave after every applied action, plus a flush on AppState background.
- One active game save, restored on launch; fall back to a fresh game if it is missing, corrupt, or does not match the level definition.
- Completed-level progress is stored separately from the game save. From Phase 10 it is dormant: generated levels write none.
- Save envelopes are versioned. Never edit a level file to repair a save.
- From Phase 10 the game save is version 2: the full `LevelDefinition`, generation metadata (seed, difficulty, generator version), and the `GameState`. Version-1 saves are discarded quietly.

## UI and navigation

- Tap-first, plus drag: tap to select, tap a destination to move; or drag a card onto a destination. Both build the same action. See `docs/game-rules.md` §5.6.
- Only the selected card is ringed. Legal destinations are not drawn; they are announced through VoiceOver hints (`destinationHint`), so the selection model and `validDestination` stay in the selector.
- Visual style: green felt, cream word cards, yellow category cards, blue patterned card backs, gold selection highlight.
- Use **Expo Router** for all navigation; `_layout.tsx` files define navigators. Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`. Docs: https://docs.expo.dev/router/introduction.md

## Testing (TDD)

Engine behavior is proven by tests before UI is built on it. For every feature:

1. Write a failing test that describes the behavior; confirm it fails for the right reason.
2. Implement the minimum to pass; confirm it passes.
3. Refactor, then rerun the relevant suite.

- Do not add tests retrospectively to hit a coverage number. `jest.config.js` enforces per-layer thresholds (domain 95, application 90, infrastructure 85, presentation 80, global 85).
- Jest 30 + `jest-expo` 58 (maps the `@/` alias). Application tests use the in-memory fakes; infrastructure uses the AsyncStorage mock.
- Components: RNTL 14 with `await render(...)` and `userEvent`. **Do not install `react-test-renderer`.**
- Use `fast-check` for property tests.
- `scripts/tdd-gate.mjs` checks each phase of a red-green-refactor cycle (`start`, `red`, `green`, `refactor`, `status`); its state lives in `.tdd/`.
- Keep the architecture tests passing (they ban React Native, Expo, AsyncStorage, and outer-layer imports in `src/domain`, and UI/storage imports in `src/application`).
- Every shipped level must validate and have a scripted solution test that reaches `LEVEL_COMPLETED` within its move budget. These tests stay while the levels are dormant: they check the engine independently of the generator.
- Every generated level (Phase 10) must validate and replay its own solution to `LEVEL_COMPLETED` within its budget. The generator is checked by a 50-seed property test per difficulty and a 500-seed sweep per difficulty. The shipped word bank must validate. From Phase 11 these tests also check the fixed tableau layout and the exact draw pile size.

### Test suites

Jest is one project; suites are selected by path. Match the change to a row and run only that suite while working. Run `npm test` once at the end.

| Command | Test files | Code under test | Run when changing |
|---|---|---|---|
| `test:domain` | `tests/unit/domain/`, `tests/integration/gameplay/`, `tests/integration/architecture/` | `src/domain/` | entities, value objects, rules, reducer, validators, import boundaries |
| `test:application` | `tests/unit/application/`, `tests/integration/gameplay/`, `tests/integration/architecture/` | `src/application/` | session, use cases, ports, persistence |
| `test:infrastructure` | `tests/integration/infrastructure/` | `src/infrastructure/`, `src/infrastructure/data/levels/*.json` | repositories, envelopes, AsyncStorage, levels, composition root |
| `test:presentation` | `tests/unit/presentation/`, `tests/components/` | `src/presentation/`, `src/app/` | selectors, strings, layout, hooks, components, screens, routes |
| `test:components` | `tests/components/` | presentation UI only | rendering, interaction, accessibility, motion |
| `test:generation` (Phase 10, added in WP4) | `tests/integration/generation/` | `src/domain/generation/`, `src/infrastructure/data/word-bank.json` | the 500-seed sweep per difficulty; generator config, word bank |
| `test:fast` | `tests/unit/`, `tests/integration/` | all logic layers | first check after shared edits |

- `tests/components/phase-7/` covers full-game UI flows; `tests/components/phase-8/` covers destinations, celebration, accessibility, motion, haptics, and QA; `tests/components/phase-9/` covers drag-and-drop (hook, component, and full-game flows); `tests/unit/presentation/drag/` covers pure drag logic such as drop-zone hit-testing.
- Phase 10 adds `tests/unit/domain/generation/` (in `test:domain`: RNG, word bank validator, generator, replay, 50-seed property test), `tests/integration/infrastructure/word-bank.test.ts` (in `test:infrastructure`), `tests/integration/generation/` (`test:generation`), and `tests/components/phase-10/` (in `test:presentation` and `test:components`: difficulty picker and New level). Generator changes: run `test:domain`, then `test:generation`.
- `tests/fixtures/`, `tests/fakes/`, and `tests/setup.ts` are shared helpers, not suites. Changing them can affect every layer: run `test:fast`, then `npm test`.
- Architecture tests scan files with `node:fs`, so `jest --findRelatedTests` will not find them; run `test:domain` / `test:application` or `npx jest tests/integration/architecture`.
- `npx jest --findRelatedTests src/domain/rules/tableau.ts` is useful for ordinary source-to-test mapping.
- Add new test folders to this table when they are introduced.

## Expo, native code, and EAS

- `ios/` and `android/` are generated (Continuous Native Generation). Never create or edit them by hand; configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. A library with native code needs a development build (`npx expo run:ios|android` or `eas build --profile development`).
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
- Run EAS CLI as `npx eas-cli@latest <command>` (not bare `eas`). EAS builds and store submission are deferred. Docs: https://docs.expo.dev/eas/index.md
- Do not add advertising, analytics, or backend SDKs in the MVP.
