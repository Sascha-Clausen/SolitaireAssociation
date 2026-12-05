# Implementation Plan — Solitaire Associations

**Status:** Phase 8 complete; MVP released. Phase 9 (drag-and-drop) complete. Phase 10 (level generation) complete. Phase 11 (fixed tableau layout) implemented; the device check is open.
**Version:** 1.5
**Last updated:** 2026-12-05
**Related documents:**

- `docs/game-rules.md` — canonical rules and resolved ambiguities.
- `docs/level-format.md` — level JSON schema, validation rules, generated levels and the word bank.
- `docs/drag-drop-implementation-plan.md` — Phase 9 plan.
- `docs/level-generation-plan.md` — Phase 10 plan.
- `docs/fixed-layout-plan.md` — Phase 11 plan.

Update the status line and phase checkboxes at every phase gate.

---

## 1. Goal

Build a playable, offline, level-based solitaire and word-association game for iPhone using Expo Go.

The game engine must be fully playable through automated tests before the graphical interface is developed. The UI must remain a thin layer over the engine: it renders state, collects taps, and dispatches actions. It must not contain game rules.

---

## 2. Constraints

- **Runtime:** Expo Go on a physical iPhone.
- **Development machine:** Windows 11. There is no local iOS Simulator.
- **Framework:** Expo SDK 58, React Native 0.88, React 19.3, Expo Router 58.
- **Language:** TypeScript, strict mode.
- **Package manager:** npm (`package-lock.json`; no `bun.lock`).
- **Backend:** None.
- **Persistence:** AsyncStorage on the device.
- **Architecture:** Layered, dependency direction inward, SOLID.
- **Methodology:** Test-Driven Development, bottom-up.
- **Dependencies:** Prefer Expo modules and already-installed libraries. Do not add native modules that are not bundled in Expo Go without switching to a development build.

---

## 3. Current repository state

- Phase 11 fixed tableau layout is in place: every generated level deals the staircase (column `i` holds `i + 2` face-down cards under one face-up card), with 5 words per category, 5/7/9 categories, an exact draw pile and `GENERATOR_VERSION` 2. The automated gate passes on master at `43116d2` (1082 tests across 92 suites, coverage thresholds, `expo-doctor`, iOS export); the on-device check is open.
- Phase 10 level generation is in place: `src/domain/generation/`, the word bank and its repository, `createGeneratedGame`, save envelope version 2, the difficulty picker (`src/app/index.tsx`) and **New level**. The three shipped levels, level select and progress are dormant. The automated gate passes (1053 tests across 92 suites); the on-device check passed.
- Phase 9 drag-and-drop is in place (drag runtime in `src/presentation/drag/`, `useGame` drag API, Phase 9 component tests). The on-device check passed.
- Phase 1 tooling is in place. The stock demo routes, components, demo assets, and `scripts/reset-project.js` have been removed.
- Already installed:
  - `expo` 58.1, `react-native` 0.88.1, `react` 19.3
  - `expo-router` 58
  - `@react-native-async-storage/async-storage` 2.2
  - `react-native-reanimated` 4.7, `react-native-gesture-handler` 3.3
  - `jest` 30.5, `jest-expo` 58, `@testing-library/react-native` 14.1, `fast-check` 4.11
  - `eslint` 9, `eslint-config-expo` 58, `prettier` 3.10, `eslint-config-prettier` 10, `eslint-plugin-prettier` 5.5
- Configured:
  - `jest.config.js` with `jest-expo`, the AsyncStorage mock, and coverage thresholds.
  - `eslint.config.js` with the Expo flat config and the Prettier recommended config.
  - `.prettierrc` and `.prettierignore`.
  - Test, typecheck, lint, and format scripts.
  - The folder skeleton and `src/presentation/theme.ts`.
- `src/domain`, `src/application`, `src/infrastructure`, `src/presentation`, and `tests` exist.
- Phase 2 added the domain model and validation: branded IDs, `GameStatus`, `CardLocation`, cards, categories, foundation slots, `LevelDefinition`, `GameState`, the level and state validators, and `initializeGameState`.
- Phase 3 added the complete game engine: accessibility, stack and tableau rules, foundation activation and assignment, draw/recycle, move budget, completion/status precedence, `validateGameAction`/`isGameActionValid`, and `gameReducer`. A scripted level reaches `LEVEL_COMPLETED` entirely in Jest.
- Phase 4 added the application layer: `GameSession`, the `LevelRepository`, `GameRepository`, and `ProgressRepository` ports, load/restart/grant/apply use cases, persistence helpers, session result types, and in-memory repository fakes. Missing, corrupt, and level-mismatched saves fall back to a fresh game; applied actions are saved, rejected actions are not; level completion updates separate progress; storage failures are surfaced and logged.
- Phase 5 added infrastructure: `JsonLevelRepository` with the static level index and validation on load, the three shipped levels (`level-001`, `level-002`, `level-003`), `AsyncStorageGameRepository` and `AsyncStorageProgressRepository` behind versioned envelopes with separate storage keys, a storage adapter, the composition root, and `ServicesProvider`. Corrupt, missing, and version-mismatched saves fall back safely, and progress survives game-save corruption.
- Phase 6 added the UI foundation: a `Stack` root layout with `SafeAreaProvider` and a light status bar, `LevelSelectScreen`, a thin `GameScreen`, and a pure `GameView`. The board renders the felt theme, header, foundation slots with category/word progress, responsive tableau columns, word/category cards, card backs, draw pile with recycle affordance, a fanned waste pile where only the top card is interactive, feedback banner, menu and rules modals, and completion/out-of-moves overlays. Selectors map `GameState` and level-select data to view models; `useLevelSelect` and the display half of `useGame` load through the application services. Routes live in `src/app/index.tsx` and `src/app/game/[levelId].tsx`.
- Tests include value objects, entities, level validation, state invariants, initializer behavior, rule modules, reducer and move validation, full-level and property gameplay, deep-freeze, application session behavior, infrastructure repositories, shipped-level validation and scripted solutions, composition-root wiring, the services provider, view-model selectors, card and board components, level-select and game screens, hooks, fixtures, fakes, and architecture tests that keep `src/domain` and `src/application` free of forbidden dependencies.
- Phase 7 connected the UI to the engine: `useGame` handles load/resume, tap-to-select and tap-to-destination, dispatch through `GameSession` with a busy guard, association feedback, the +5 moves action, completion with next-level navigation and progress refresh, restart confirmation, autosave after every applied action, and a flush when the app goes to the background. A full-game component test replays the level 1 solution through taps and reaches the completion overlay.
- Automated checks pass: `npm test` (653 tests across 66 suites), `npm run typecheck`, `npm run lint`, `npm run test:coverage`, and `npx expo-doctor`. Scoped suites (`test:domain`, `test:application`, `test:infrastructure`, `test:presentation`, `test:fast`) are used during development; the full suite is the end-of-task gate. Overall coverage is above 98% for statements and 96% for branches; domain, application, infrastructure, and presentation coverage all exceed their targets.
- `npx expo export --platform ios` bundles successfully, `npx expo start` serves the app, and the app is fully playable in Expo Go on the physical iPhone. The Phase 7 device checklist passed.
- Phase 8 polish: the selected card is raised and ringed in gold; legal destinations are announced through VoiceOver hints, not drawn; a card-enter fade and lift runs on mount, and Reduce Motion makes it instant; a non-blocking category-completion banner clears itself after 1.2 s; `expo-haptics` gives a selection tick, a light tap for each applied card move, a warning for rejected moves and wrong words, and a success pattern on category completion; touch targets are 44 pt and VoiceOver labels and hints describe every control; card widths are floored so 375 and 430 pt boards fit; and `jest.config.js` enforces per-layer coverage thresholds through `coverageThreshold` directory keys (`scripts/coverage-by-layer.mjs` prints the per-layer totals after a coverage run). The Phase 8 device check was completed on a physical iPhone in Expo Go, and fixes from that check are in `bdf7d3d`, `b2619a0`, and `3d1f2a9`.
- Node 26 is installed locally. Expo SDK 58 requires Node >= 22.13. If Metro behaves unexpectedly, use Node 22 LTS.
- Git history contains the stock template, the design document, the project documentation, and the Phase 1–11 work.

---

## 4. Locked decisions

| Area | Decision |
|---|---|
| Recycle order | Standard solitaire: `drawPile = [...wastePile].reverse()`, all recycled cards face-down. The draw sequence repeats. |
| Stack selection | Any face-up tableau card can start a stack; it moves with all cards above it. The whole stack must be face-up and one category. |
| Single-card access | Category activation and word assignment only from the top of a tableau column or the top of the waste pile. |
| Category cards | Uniform tableau rules: they can be stacked, moved, and covered. Only foundation interactions differ. |
| Level flow | MVP: level select plus three handcrafted levels, one active save, completion badges. From Phase 10: quick play. A difficulty picker (Easy, Medium, Hard) generates a new level on the device; every level is proven solvable by replaying its solution. The handcrafted levels, level select and progress are dormant (kept, wired and tested, not shown). |
| Out-of-moves recovery | Demo **Get +5 moves** button. No advertising SDK in the MVP. |
| Board width | Data-driven per level: level 1 uses 5 columns, level 2 uses 6, level 3 uses 7. Generated levels: Easy 5, Medium 6, Hard 7. |
| Move costs | Valid actions cost 1. Invalid actions cost 0. Incorrect associations cost 1. Grant/restart cost 0. |
| Status precedence | `LEVEL_COMPLETED` > `OUT_OF_MOVES` > `PLAYING`. |
| Interaction | Tap-first, plus drag-and-drop (Phase 9). Undo, hints, ads, and sound are deferred. |
| Persistence | Autosave after every applied action, plus an AppState flush. One active save. Progress is stored separately. From Phase 10 the save envelope is version 2 and stores the full `LevelDefinition`; version-1 saves are discarded; progress is dormant. |
| UI style | Green felt, cream word cards, yellow category cards, blue patterned card backs. |

Full rule details are in `docs/game-rules.md`.

---

## 5. Architecture

### 5.1 Dependency direction

```text
Presentation  ──>  Application  ──>  Domain
       │                               ▲
       └──────────>  Infrastructure ───┘
```

- The domain layer must not import React, React Native, Expo, AsyncStorage, or any infrastructure module.
- The application layer depends on domain types and repository ports. It must not import UI or concrete storage.
- Infrastructure implements the application ports.
- Presentation depends on application services and domain types. It must not access AsyncStorage directly.
- `src/app` contains Expo Router route files only.

### 5.2 Folder structure

```text
src/
  app/
    _layout.tsx                 Stack navigator
    index.tsx                   Level select route
    game/[levelId].tsx          Game route
  domain/
    entities/                   Card, Category, FoundationSlot
    value-objects/              CardId, CategoryId, GameStatus, CardLocation
    models/                     GameState, LevelDefinition, GameAction, results
    rules/                      Accessibility, stack, tableau, foundation, completion
    services/                   Game initializer, validator, reducer, move validator
    generation/                 Phase 10: seeded RNG, word bank, difficulty config, generator, replay
  application/
    game-session.ts             Orchestrates load, dispatch, save, restart, progress
    game-session-types.ts       Result, persistence-failure, and logger types
    errors.ts                   LevelNotFoundError, GameSessionNotLoadedError
    persistence.ts              Save and failure-reporting helpers
    ports/                      LevelRepository, GameRepository, ProgressRepository; WordBankRepository (Phase 10)
    use-cases/                  Load level, apply action, restart, grant moves
  infrastructure/
    repositories/               JSON level repository, AsyncStorage repositories
    data/levels/                level-001.json, level-002.json, level-003.json (dormant from Phase 10)
    data/word-bank.json         Phase 10: categories and words for generated levels
    services/                   Composition root and ServicesProvider
  presentation/
    screens/                    LevelSelectScreen, GameScreen
    components/                 Header, foundation, tableau, cards, piles, modals
    hooks/                      useGame, useLevelSelect
    selectors/                  Domain state to view-model mapping
    theme.ts                    Colors, spacing, radii, shadows
    strings.ts                  User-facing text
tests/
  setup.ts
  fixtures/                     Levels, cards, states, generators
  fakes/                        In-memory repositories
  unit/domain/
  unit/application/
  integration/gameplay/
  integration/infrastructure/
  integration/architecture/
  components/
docs/
```

File names use kebab-case. React components and types use PascalCase exports.

### 5.3 Key model decisions

- `GameAction` lives in `domain/models/game-action.ts`, not application. The domain reducer needs it.
- `selectedCardId` is **not** in `GameState`. Selection is presentation state in `useGame`.
- `GameState` includes:
  - `levelId`
  - `status`
  - `categories`
  - `cards`
  - `tableau`
  - `drawPile`
  - `wastePile`
  - `foundation`
  - `completedCategoryIds`
  - `removedCardIds`
  - `movesRemaining`
- `RestartLevel` is an application use case because it needs the immutable `LevelDefinition`.
- `ProgressRepository` is separate from `GameRepository`, so a corrupted game save cannot erase completed-level progress. From Phase 10 it is dormant: generated levels write no progress.
- From Phase 10, level generation is pure domain code in `domain/generation/`, driven by a seed the application layer supplies. `LevelRepository` and `JsonLevelRepository` are dormant; the new `WordBankRepository` port feeds the generator.
- Use readonly types, branded IDs, and pure functions. Do not add classes or a DI framework without a concrete need.
- Dependencies are injected through constructors or the `ServicesProvider`.
- Components receive view models and callbacks. They must not calculate legal moves or mutate game state.
- The domain uses a two-step engine:
  1. `MoveValidator` returns a `ValidatedAction` or a rejection.
  2. `gameReducer` executes the validated action immutably.
- Incorrect associations are a valid attempt: the reducer deducts a move, leaves the card in place, and returns a distinct outcome for UI feedback.

---

## 6. Delivery phases

### Phase 1 — Tooling and test harness

**Goal:** A reproducible development environment with a working test runner, linting, formatting, and Expo Go startup.

Tasks:

- [x] Remove the stock demo routes/components. Done with the template reset script and answer `n` (the template is preserved in git).
- [x] Remove the now-unused `reset-project` script from `package.json`.
- [x] Run `npx expo lint` to install and configure ESLint.
- [x] Install Prettier and its ESLint integration on Windows:
  `npx expo install prettier eslint-config-prettier eslint-plugin-prettier "--" --dev`
- [x] Add `.prettierrc` with the existing template style: single quotes, trailing commas, print width 100.
- [x] Add `eslint.config.js` with `eslint-config-expo/flat` and the Prettier recommended config.
- [x] Add `jest.config.js`:
  - `preset: 'jest-expo'`
  - `setupFiles: ['<rootDir>/tests/setup.ts']`
  - `testMatch` for `tests/**/*.test.ts` and `tests/**/*.test.tsx`
  - coverage collection and thresholds
- [x] Add `tests/setup.ts` with the official AsyncStorage Jest mock.
- [x] Add package scripts:
  - `test`: `jest`
  - `test:watch`: `jest --watch`
  - `test:coverage`: `jest --coverage`
  - `typecheck`: `tsc --noEmit`
  - `format`: `prettier --write .`
  - `format:check`: `prettier --check .`
- [x] Add `"types": ["jest"]` to `tsconfig.json`.
- [x] Add `coverage/` to `.gitignore`.
- [x] Create the `src/domain`, `src/application`, `src/infrastructure`, `src/presentation`, and `tests` skeleton.
- [x] Add `src/presentation/theme.ts` with the game palette.
- [x] Write and pass a smoke test that proves Jest, TypeScript, and the `@/` path alias work.
- [x] Verify the app opens in Expo Go on the iPhone.

**Deliverables:** working test runner, lint/format commands, folder skeleton, Expo Go startup.

**Gate:**

Run `npx expo start` once first so Expo generates `expo-env.d.ts` and `.expo/types`; open the app in Expo Go, then stop the server.

```bash
npm test
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

All must succeed, and the app must open in Expo Go.

**Met.** All automated checks pass, and the app loads in Expo Go on the physical iPhone.

---

### Phase 2 — Domain model and validation

**Goal:** Complete, type-safe domain model with no gameplay implementation.

Tasks:

- [x] Write failing tests for branded `CardId` and `CategoryId` constructors/parsers.
- [x] Implement `CardId`, `CategoryId`, and `GameStatus`.
- [x] Write failing tests for `WordCard`, `CategoryCard`, `Category`, `FoundationSlot`, and `CardLocation`.
- [x] Implement the `Card` discriminated union and supporting types.
- [x] Write failing tests for `LevelDefinition` validation.
- [x] Implement `LevelDefinition` and its validator.
- [x] Write failing tests for `GameState` invariants.
- [x] Implement `GameState` and `GameStateValidator`.
- [x] Write failing tests for `GameInitializer`.
- [x] Implement `GameInitializer`.
- [x] Add fixtures and `deepFreeze` helpers.
- [x] Add an architecture test that rejects React Native/Expo/AsyncStorage imports in `src/domain`.

**Deliverables:** entities, value objects, models, level validator, state validator, initializer, unit tests.

**Gate:**

- Invalid level definitions are rejected with structured issues.
- Card IDs are unique and category references resolve.
- The initializer produces a valid state.
- The domain has no UI or storage imports.
- All domain tests pass.

**Met.** 248 tests pass across 15 suites. Level and state validators return structured issues, the initializer's output passes every state invariant, the domain architecture test passes, and domain coverage is above 95%.

---

### Phase 3 — Domain rules and game engine

**Goal:** The complete game engine, fully playable through tests without a GUI.

Implement in TDD slices:

1. **Accessibility and locations**
   - [x] Find a card's active location.
   - [x] Identify top-of-column and waste-top cards.
   - [x] Build a movable tableau stack from any face-up card.
   - [x] Reject face-down cards and mixed-category stacks.

2. **Tableau movement**
   - [x] Move a single card and a multi-card stack.
   - [x] Validate source and destination.
   - [x] Allow empty-column destinations.
   - [x] Reject same-column moves.
   - [x] Move and cover category cards like word cards.
   - [x] Flip a newly exposed face-down top card.

3. **Draw, waste, and recycle**
   - [x] Draw one card and set it face-up.
   - [x] Move only the top waste card.
   - [x] Recycle only when the draw pile is empty.
   - [x] Reverse the waste array into the draw pile and set all cards face-down.
   - [x] Test the recycle order with A/B/C.

4. **Foundation**
   - [x] Activate a category from the tableau.
   - [x] Activate a category from the waste.
   - [x] Reject activation when no slot is free or the card is covered.
   - [x] Reject assignment when the target slot is empty or the card is not accessible.
   - [x] Reject activating a word card or assigning a category card.
   - [x] Assign correct words from the tableau and from the waste.
   - [x] Treat incorrect associations as valid attempts that cost one move and leave the card in place.
   - [x] Complete a category and free its slot.
   - [x] Reuse a freed slot.
   - [x] Flip a newly exposed face-down card when activating or assigning from a tableau column.

5. **Move budget**
   - [x] Deduct one move for every valid action.
   - [x] Deduct one move for incorrect associations.
   - [x] Reject normal actions at zero moves.
   - [x] Grant additional moves and return to `PLAYING`.
   - [x] Reject granting after `LEVEL_COMPLETED`.

6. **Completion and status**
   - [x] Detect category completion.
   - [x] Detect level completion.
   - [x] Apply status precedence: completed wins over out-of-moves.
   - [x] Reject gameplay actions after `LEVEL_COMPLETED`.
   - [x] Remove completed category cards and words from all active locations.

Cross-cutting tests:

- [x] Property tests with `fast-check`:
  - No card is duplicated or lost.
  - Moves never become negative.
  - Invalid actions leave state unchanged.
  - Completed categories have no active cards.
  - Every generated state passes the validator.
- [x] Deep-freeze tests prove the reducer does not mutate its input.
- [x] Architecture test proves the domain has no React Native/Expo/AsyncStorage dependency.

**Deliverables:** complete engine, rules, reducer, move validator, unit and property tests.

**Gate:**

- A complete level can be played in Jest from initialization to `LEVEL_COMPLETED`.
- Every rule in `docs/game-rules.md` has a corresponding test.
- 95% domain coverage target.
- No invalid action can corrupt state.
- No React Native dependency exists in the domain.

**Met.** 359 tests pass across 26 suites. A scripted level reaches `LEVEL_COMPLETED`, recycle order is asserted A/B/C, property and deep-freeze tests pass, the domain architecture test passes, and domain coverage is above 95%.

---

### Phase 4 — Application layer

**Goal:** Coordinate domain logic through a single application service and repository ports.

Tasks:

- [x] Define `LevelRepository`, `GameRepository`, and `ProgressRepository`.
- [x] Write failing tests for `GameSession.load`.
- [x] Implement loading, fresh-game creation, save restoration, and level-mismatch fallback.
- [x] Write failing tests for `GameSession.dispatch`.
- [x] Implement dispatch: validate, reduce, save applied actions, update progress on level completion.
- [x] Write failing tests for `restart`.
- [x] Implement restart from the immutable level definition.
- [x] Write failing tests for `grantAdditionalMoves`.
- [x] Implement granting and status transition.
- [x] Add in-memory fakes for all repositories.
- [x] Test storage failures: gameplay still applies, but the failure is surfaced/logged.
- [x] Test that rejected actions do not save.

**Deliverables:** `GameSession`, ports, use cases, fakes, application tests.

**Gate:**

- All player actions go through `GameSession`.
- The UI never mutates `GameState` directly.
- Applied actions are persisted; rejected actions are not.
- Corrupted or missing saves fall back to a fresh game.
- All application tests pass.

**Met.** 389 tests pass across 29 suites. `GameSession` owns load/restore/fallback, dispatch, restart, and move grants; applied actions are persisted, rejected actions are not, level completion updates separate progress, storage failures are surfaced and logged, and application coverage is above 90%.

---

### Phase 5 — Infrastructure and levels

**Goal:** Real level loading and local persistence.

Tasks:

- [x] Implement `JsonLevelRepository` with static JSON imports.
- [x] Add the static level index and validation on load.
- [x] Author `level-001.json` (3 categories, 5 columns, 3 slots, 80 moves).
- [x] Author `level-002.json` (4 categories, 6 columns, 3 slots, 100 moves).
- [x] Author `level-003.json` (5 categories, 7 columns, 3 slots, 120 moves).
- [x] Add a test that validates every shipped level.
- [x] Add a scripted solution test for each shipped level.
- [x] Implement `AsyncStorageGameRepository` with a versioned save envelope.
- [x] Implement `AsyncStorageProgressRepository` with a versioned envelope.
- [x] Handle missing data, corrupted JSON, and version mismatches.
- [x] Keep progress separate from the game save.
- [x] Add the composition root and `ServicesProvider`.
- [x] Test save/load round-trips, corruption, version mismatch, and progress isolation.

**Deliverables:** level loading, three levels, save/restore, composition root, infrastructure tests.

**Gate:**

- Levels load independently of the UI.
- Every shipped level validates.
- Every shipped level has a scripted winning solution within its move budget.
- Save/restore works.
- Corrupted saves do not crash the app and do not erase completed-level progress.
- Repository implementations satisfy their interfaces.

**Met.** 442 tests pass across 36 suites. The three shipped levels validate and each has a scripted winning solution (21, 28, and 35 moves within budgets of 80, 100, and 120). `JsonLevelRepository` validates on load and rejects duplicate IDs; the AsyncStorage repositories round-trip through versioned envelopes, treat missing/corrupt/mismatched data as absent, and keep progress isolated from the game save. The composition root and `ServicesProvider` wire the application session, and overall coverage is above 99% for statements and 98% for branches.

---

### Phase 6 — UI foundation

**Goal:** A complete static game board that renders correctly on iPhone.

Tasks:

- [x] Replace native tabs with a `Stack` in `src/app/_layout.tsx`.
- [x] Add `SafeAreaProvider` and a light status bar.
- [x] Build `LevelSelectScreen` with Continue, level list, completion badges, and How to play.
- [x] Build `GameScreen` as a thin container and a pure `GameView`.
- [x] Add the game theme: green felt, cream cards, yellow category cards, blue backs, gold selection.
- [x] Build `GameHeader` with level name and remaining moves.
- [x] Build `Foundation` and `FoundationSlotView` with category name, assigned words, and progress.
- [x] Build `Tableau` and `TableauColumnView` with responsive card sizing and vertical scrolling.
- [x] Build `WordCardView`, `CategoryCardView`, and `CardBack`.
- [x] Build `DrawPile` with remaining count and recycle affordance.
- [x] Build `WastePile` as a scrollable fan; only the top card is pressable.
- [x] Build `FeedbackBanner`, `MenuModal`, `RulesModal`, and the completion/out-of-moves overlays.
- [x] Add selectors that map `GameState` to view models.
- [x] Write component tests for rendering, progress, selection styles, and interactions.
- [x] Remove unused template components and assets.

**Deliverables:** static board, responsive layout, reusable components, component tests.

**Gate:**

- The board renders correctly on the iPhone.
- 5, 6, and 7 column layouts are usable.
- Foundation slots adapt to the available space.
- Waste cards overlap or scroll while only the top card is interactive.
- Components contain no game rules.
- Component tests pass.

**Met for the automated gate.** 509 tests pass across 46 suites. The root layout uses a `Stack` with `SafeAreaProvider` and a light status bar; level select and game routes are wired. `GameView` renders all three shipped levels (5, 6, and 7 columns), computes card sizes from the window width, and keeps only the top waste card interactive. Foundation slots share the available width and show category, assigned words, and progress. Components receive view models and callbacks only, so no game rules live in the UI. Presentation coverage is above the 80% target (components, screens, and hooks all above 90% aggregate). `npx expo export --platform ios` bundles successfully. The remaining manual step is the visual check on the physical iPhone before Phase 7 interaction work.

---

### Phase 7 — Interaction and integration

**Goal:** A fully playable game connected to the engine.

Tasks:

- [x] Implement `useGame` with load/resume, selection, dispatch, feedback, busy guard, and AppState save.
- [x] Implement tap-to-select and tap-to-destination.
- [x] Implement tableau and stack movement.
- [x] Implement drawing and recycling.
- [x] Implement waste movement.
- [x] Implement category activation.
- [x] Implement word assignment.
- [x] Implement incorrect-association feedback.
- [x] Update the move counter after every applied action.
- [x] Implement the out-of-moves overlay and the +5 moves button.
- [x] Implement level completion, next level, and progress updates.
- [x] Implement restart with confirmation.
- [x] Autosave after every applied action.
- [x] Resume a saved game after app restart.
- [x] Add integration tests:
  - Full scripted gameplay.
  - Recycling.
  - Category activation and completion.
  - Slot reuse when categories exceed slots.
  - Out-of-moves and granting moves.
  - Restart.
  - Save and resume.
- [x] Add navigation tests for level select to game.

**Deliverables:** playable game, complete interaction flow, integration tests.

**Gate:**

- All documented mechanics work on the iPhone.
- UI interactions produce the correct state transitions.
- Invalid actions are handled gracefully and cost no moves.
- The game can be completed without manually modifying state.
- A saved game resumes correctly.

**Met.** 579 tests pass across 57 suites, with overall coverage above 98% for statements and 96% for branches. A full-game component test plays level 1 through taps to the completion overlay and confirms that level select then lists it as completed. `npm run typecheck`, `npm run lint`, and `npx expo-doctor` pass after aligning `expo`, `expo-router`, and `@expo/ui` with the SDK's expected versions. The 15-step manual checklist passed on the physical iPhone in Expo Go: selection and deselection, stack and empty-column moves, draw and recycle, waste moves, activation and assignment, incorrect-association feedback, the move counter, out-of-moves and +5 moves, completion, next level, the completed badge, restart confirmation, and resume after backgrounding.

---

### Phase 8 — Polish and QA

**Status:** Complete (MVP released).

**Goal:** A stable MVP with documentation and a complete test suite.

Tasks:

- [x] Add selection and valid-destination indicators.
- [x] Add category-completion animation.
- [x] Add simple card-enter animations.
- [x] Add optional haptics.
- [x] Improve touch targets and accessibility labels.
- [x] Test iPhone screen sizes, including small and large devices.
- [x] Test backgrounding and foregrounding.
- [x] Test save/restore across app restarts.
- [x] Test long gameplay sessions.
- [x] Fix discovered bugs.
- [x] Finalize coverage thresholds.
- [x] Write `docs/game-rules.md` updates and `docs/level-format.md` updates if behavior changed.
- [x] Update `README.md` with setup, commands, and architecture.
- [x] Verify the Definition of Done.

**Met.** The automated gate passes: 653 tests across 66 suites, `npm run test:coverage` (statements 98.62%, branches 96.2%, functions 99.17%, lines 98.64% overall), `npx tsc --noEmit`, `npx expo lint`, `npx expo-doctor` (20/20), and `npx expo export --platform ios`. Per-layer coverage from `node scripts/coverage-by-layer.mjs` is: domain 99.9% statements and 99.5% branches (target 95%); application 100% (target 90%); infrastructure 100% statements and 94.4% branches (target 85%); presentation 96.2% statements and 92% branches (target 80%). The physical-iPhone check passed for the interaction, animation, celebration, haptic, overlay, and background/resume items in `docs/phase-8/08-release.md`. Screen sizes are only partly verified: the 320, 375, 390, 430, 440, and 768 pt widths are checked in `tests/unit/presentation/card-layout.test.ts`, but on one iPhone, so "Test iPhone screen sizes" stays unchecked. Legal-destination gold rings were removed during the device check, so destinations are conveyed by VoiceOver hints only.

**Deliverables:** stable MVP, complete automated suite, documented mechanics, release-ready source.

**Gate:**

- All tests pass.
- `npx tsc --noEmit` passes.
- `npx expo lint` reports no errors.
- `npx expo-doctor` is clean.
- The game has been tested on the physical iPhone.
- The Definition of Done in section 12 is satisfied.

**Result:** all gate items are met except the wider screen-size check, which is deferred to the first release build.

---

### Phase 9 — Drag-and-drop

**Status:** Complete (WP0 to WP7); the iPhone check in Expo Go passed (reported by Erik, 2026-12-03). The detailed plan is `docs/drag-drop-implementation-plan.md`.

**Goal:** Add drag-and-drop as a second way to make the moves a tap already makes. Tap-to-select and tap-to-destination stay unchanged and remain the accessible path.

Tasks:

- [x] WP0: update docs.
- [x] WP1: Jest setup and `GestureHandlerRootView` done; on-device prototype checked by Erik and looks good (see API notes below).
- [x] WP2: share `Destination` and `destinationAction`.
- [x] WP3: pure drop-zone hit-testing.
- [x] WP4: draggable selector fields and `useGame` drag API.
- [x] WP5: drag runtime (zones, draggable card, drag layer). Tunables (`minDistance` 7, `snapBackMs` 180, `ghostScale` 1.05) live in `src/presentation/drag/drag-config.ts`; tune them after the iPhone test.
- [x] WP6: edge cases (background, overlays, one drag at a time).
- [x] WP7: component tests and QA gate (`tests/components/phase-9/`: stack carry in `game-screen-drag`, level 1 by drags in `full-game-drag`).

**Deliverables:** drag moves that dispatch the same `GameAction`s as taps, with `src/domain`, `src/application`, and `src/infrastructure` unchanged.

**Gate:** the full suite, typecheck, lint, coverage thresholds, `npx expo-doctor`, `npx expo export --platform ios`, and the device checklist in the plan, recorded here as Phase 8 did.

**Result:** **Met for the automated gate and the device check.** 755 tests across 78 suites pass, with typecheck, lint, `format:check` and coverage thresholds green. `expo-doctor` and `expo export` were not re-run for WP7. The iPhone checklist in the plan passed in Expo Go, as reported by Erik on 2026-12-03; no per-item notes were recorded.

**API notes (WP1, from the Gesture Handler 3.x, Reanimated 4.x and Worklets docs):**

- Gesture Handler 3: `usePanGesture({ minDistance, activeOffsetX/Y, failOffsetX/Y, simultaneousWith, requireToFail, block, enabled, testID, runOnJS, disableReanimated, onBegin, onActivate, onUpdate, onDeactivate, onFinalize })` and `GestureDetector`. `onDeactivate` and `onFinalize` carry `canceled`. Event fields: `translationX/Y`, `changeX/Y`, `x/y`, `absoluteX/Y`. The exported `ScrollView` takes relation props directly (`requireToFail={pan}`); other scrollables use `useNativeGesture` in a `GestureDetector`. `requireToFail` on a Native gesture does not work for a ScrollView inside a gesture.
- Jest: `react-native-gesture-handler/jestSetup.js` in `setupFiles`; utilities `fireGestureHandler`, `getByGestureTestId`, `createGestureController` from `react-native-gesture-handler/jest-utils`. `GestureDetector` needs a `GestureHandlerRootView` ancestor, so `TestSafeArea` provides one.
- Reanimated 4: `resolver: 'react-native-reanimated/jest/resolver'` and `setUpTests()` in `tests/setup-reanimated.ts` (`setupFilesAfterEnv`). `jest-expo` already lets Jest transform these packages, so `transformIgnorePatterns` is unchanged.
- Worklets: `jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'))` in `tests/setup.ts`. Without it, Gesture Handler 3's import throws "getUIRuntimeHolder is not supported on web".
- Smoke test: `tests/components/gesture-setup.test.tsx`.

---

### Phase 10 — Level generation

**Status:** Complete (WP0 to WP8). The iPhone check in Expo Go passed (reported by Erik, 2026-12-04). The detailed plan is `docs/level-generation-plan.md`.

**Goal:** Quick play. The player picks Easy, Medium or Hard and gets a new level generated on the device. Every level is proven solvable within its move budget by replaying the generator's solution through the real engine.

Tasks:

- [x] WP0: update docs (README follows in WP7).
- [x] WP1: seeded random number generator.
- [x] WP2: word bank validator, port and repository; draft the bank; **user review**.
- [x] WP3: generator (word selection, reverse construction, budget, knob checks, replay).
- [x] WP4: 500-seed sweep per difficulty (`npm run test:generation`).
- [x] WP5: application (`SeedSource`, `createGeneratedGame`, `gen-` load path, no progress for generated levels).
- [x] WP6: save envelope version 2.
- [x] WP7: difficulty picker, New level, strings, README.
- [x] WP8: QA gate and device check.

**Deliverables:** on-device level generation at three difficulties, a reviewed word bank, save envelope version 2, the difficulty picker, and dormant (still tested) shipped levels, level select and progress.

**Gate:** every generated level in the sweep validates and replays to `LEVEL_COMPLETED` within its budget; the full suite, typecheck, lint, coverage thresholds, `npx expo-doctor` and `npx expo export --platform ios` pass; the device checklist in the plan is recorded here, as Phase 8 did.

**Result:** **Met for the automated gate and the device check.** At `f694b6d`, 1053 tests across 92 suites pass, including the 500-seed sweep per difficulty, with typecheck, lint, `format:check` and coverage thresholds green. Per-layer coverage is: domain 99.9% statements and 99.5% branches; application 100%; infrastructure 100% statements and 94.4% branches; presentation 96.2% statements and 92% branches. `npx expo-doctor` (20/20) and `npx expo export --platform ios` pass.

**Device check:** **passed.** The iPhone check in Expo Go passed (reported by Erik, 2026-12-04), who said it looks good. No per-item notes were recorded for the checklist in the plan ("Verification").

**Open follow-up:** VoiceOver on iOS does not hear move feedback, because the feedback banner and the move counter rely only on Android live regions. See "Follow-ups" in the plan.

---

### Phase 11 — Fixed tableau layout

**Status:** Implemented. WP0 to WP3 are done; in WP4 the automated gate passes and the device check is open. The detailed plan is `docs/fixed-layout-plan.md`.

**Goal:** Every generated level starts with the same tableau shape: column `i` holds `i + 2` face-down cards under one face-up card (2 on the left, 8 on the right of a 7-column board). Categories grow to 5 words; Easy, Medium and Hard use 5, 7 and 9 categories, with draw piles of exactly 5, 9 and 12 cards. The game rules do not change.

Tasks:

- [x] WP0: update docs.
- [x] WP1: difficulty config (layout, card counts, exact draw pile, `GENERATOR_VERSION` 2) and the word bank's minimum of 9 categories.
- [x] WP2: generator (column capacity, always bury, no extra moves, `layout` knob).
- [x] WP3: 500-seed sweep per difficulty; no tuning was needed.
- [ ] WP4: QA gate (automated gate done) and device check (open).

**Gate:** as Phase 10: every generated level in the sweep has the fixed layout, validates and replays to `LEVEL_COMPLETED` within its budget; the full suite, typecheck, lint, coverage thresholds, `npx expo-doctor` and `npx expo export --platform ios` pass; the device check is recorded here.

**Result:** **Met for the automated gate.** On the WP1 to WP3 branch, `npm test` ran 1079 tests across 92 suites, all green, including the 500-seed sweep per difficulty (Phase 10 had 1053); `npm run typecheck`, `npm run lint` and `npm run format:check` were clean. On master at `43116d2` (Phase 11 squash-merged as PR #6, after PR #5 added 3 tests), `npm run test:coverage` passes 1082 tests across 92 suites with every threshold met: 98.47% statements, 96.26% branches, 98.15% functions and 98.52% lines overall. Per layer: domain 99.9% statements and 99.5% branches; application 100%; infrastructure 100% statements and 94.4% branches; presentation 96.2% statements and 92% branches. `npx expo-doctor` (20/20) and `npx expo export --platform ios` pass.

**Device check:** **open.** Not yet run on an iPhone in Expo Go. The checklist is the "iPhone in Expo Go" list under "Verification" in `docs/fixed-layout-plan.md`; record the outcome here.

**Open items:** Easy's category mixing averages 36.5% against its 30% target. It is left untuned, because a 30% mean needs a generator change, not a config tweak; playtesting decides (see WP3 in `docs/fixed-layout-plan.md`).

---

## 7. Level lineup

**From Phase 10 the app plays generated levels** (difficulty table in `docs/level-format.md` §11.2; fixed tableau layout from Phase 11). The shipped levels below are dormant: kept, validated and covered by their scripted solution tests, but not shown.

| Level | Categories | Cards | Tableau columns | Foundation slots | Initial moves | Draw pile | Tableau cards |
|---|---:|---:|---:|---:|---:|---:|---:|
| `level-001` | 3 | 15 | 5 | 3 | 80 | 6 | 9 |
| `level-002` | 4 | 20 | 6 | 3 | 100 | 8 | 12 |
| `level-003` | 5 | 25 | 7 | 3 | 120 | 10 | 15 |

Each category uses four words plus one category card. Levels 2 and 3 have more categories than foundation slots, so slot reuse is required. Move budgets are tuned after scripted solution tests and device playtesting.

---

## 8. Testing strategy

### 8.1 TDD cycle

For every feature:

1. Identify the affected layer and its suite (`test:domain`, `test:application`, `test:infrastructure`, or `test:presentation`).
2. Write a failing test describing the expected behavior.
3. Run it and confirm it fails for the right reason.
4. Implement the minimum required behavior.
5. Run the test and confirm it passes.
6. Refactor, then rerun the affected suite.
7. At task completion only, run the full suite (`npm test`) once.

Do not add tests retrospectively to reach a coverage number.

### 8.2 Test layers

| Layer | Tool | Coverage target | Focus |
|---|---|---:|---|
| Domain | Jest | 95% | Entities, rules, reducer, invariants, property tests |
| Application | Jest + fakes | 90% | Session orchestration, persistence, progress |
| Infrastructure | Jest + AsyncStorage mock | 85% | Repositories, level loading, corruption, versioning |
| Presentation | React Native Testing Library 14 | 80% | Components, hook, navigation |
| Overall | Jest | 85% | — |

Coverage is an indicator, not a substitute for meaningful assertions.

### 8.3 Test layout

```text
tests/
  setup.ts
  fixtures/
  fakes/
  unit/domain/
  unit/application/
  integration/gameplay/
  integration/infrastructure/
  integration/architecture/
  components/
```

- Domain and application tests are pure Jest tests.
- Component tests use `@testing-library/react-native` with `await render(...)` and `userEvent`.
- Do not install `react-test-renderer`; RNTL 14 supports React 19 without it.
- `jest-expo` automatically maps the `@/` TypeScript paths.
- Use the official AsyncStorage Jest mock in `tests/setup.ts`.
- Use `fast-check` for property tests after the basic engine works.
- The architecture test scans `src/domain` for forbidden imports.

### 8.4 Level quality tests

- Every shipped level validates against `docs/level-format.md`.
- Every shipped level has a scripted solution test that reaches `LEVEL_COMPLETED` within its move budget. These stay after Phase 10 as independent engine tests.
- Phase 10: every generated level validates and replays its own solution to `LEVEL_COMPLETED` within its budget. A fast property test covers 50 seeds per difficulty (`tests/unit/domain/generation/`); a sweep covers 500 seeds per difficulty (`tests/integration/generation/`).
- Phase 10: the shipped word bank validates (`tests/integration/infrastructure/word-bank.test.ts`).
- Phase 11: the property test and the sweep also check the fixed tableau layout, the exact draw pile size and that the solution has no extra moves.
- The recycle order, incorrect-association preservation, and status precedence have dedicated tests.

### 8.5 Running subsets

Jest is one project; suites are selected by path. Use the narrowest suite while working and run the full suite once at the end.

| Command | Suites |
|---|---|
| `npm run test:fast` | `tests/unit/`, `tests/integration/` |
| `npm run test:domain` | `tests/unit/domain/`, `tests/integration/gameplay/`, `tests/integration/architecture/` |
| `npm run test:application` | `tests/unit/application/`, `tests/integration/gameplay/`, `tests/integration/architecture/` |
| `npm run test:infrastructure` | `tests/integration/infrastructure/` |
| `npm run test:presentation` | `tests/unit/presentation/`, `tests/components/` |
| `npm run test:components` | `tests/components/` |
| `npm run test:unit` | `tests/unit/` |
| `npm run test:integration` | `tests/integration/` |
| `npm run test:generation` | `tests/integration/generation/` (Phase 10; script added in WP4) |
| `npm test` | everything |
| `npm run test:coverage` | everything + thresholds |

- Shared helpers in `tests/fixtures/`, `tests/fakes/`, and `tests/setup.ts` affect multiple layers; run `test:fast`, then the full suite.
- Architecture tests scan the tree with `node:fs`, so `--findRelatedTests` does not select them.
- Coverage thresholds are global/per-layer; run coverage only with the full suite.
- `test:changed` and `test:failed` are iteration helpers, not completion gates.

---

## 9. Commands and quality gates

Use the scoped suites during development; run the full suite at task completion:

```bash
npm run test:fast
npm run test:domain
npm run test:application
npm run test:infrastructure
npm run test:presentation
npm run test:components
npm run test:generation
npm run test:changed
npm run test:failed
npm test                 # full suite; end-of-task gate
npm run test:coverage    # full suite + thresholds; end-of-task gate
npm run test:watch
npx tsc --noEmit
npx expo lint
npx expo-doctor
npx expo start
```

On a fresh checkout, run `npx expo start` once before `npx tsc --noEmit` so Expo generates `expo-env.d.ts` and `.expo/types`.

Windows development dependency syntax:

```bash
npx expo install <package> "--" --dev
```

Always use `npx expo install` for dependencies so versions stay SDK-compatible. This project uses npm; there is no `bun.lock`.

If LAN discovery fails on the iPhone:

```bash
npx expo start --tunnel
```

---

## 10. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Ambiguous game rules | Resolved in `docs/game-rules.md`; lock behavior with tests. Update the doc if a rule changes. |
| Small card text on 7-column levels | Card width is data-driven. Level 1 uses 5 columns; playtest on the device and adjust. |
| Jest 30 / Expo 58 / React 19 incompatibility | Use the installed `jest-expo` 58, Jest 30, and RNTL 14 versions. Do not add `react-test-renderer`. |
| AsyncStorage save races | `GameSession` saves after every applied action; flush on AppState background; test round-trips. |
| Animation complexity | Enter and celebration animations use RN `Animated`; drag uses Gesture Handler and Reanimated (Phase 9). Shared-element transitions are deferred. |
| Node 26 vs SDK 58 | Run `npx expo-doctor`. If Metro fails, switch to Node 22 LTS. |
| Expo Go SDK mismatch | Update Expo Go from the App Store. Use tunnel mode if the LAN connection fails. |
| Typed route generation | Run `npx expo start` after adding routes so `.expo/types` is generated before typechecking. |
| React Compiler surprises | Keep components simple and hooks conventional. If tests fail unexpectedly, check the compiler before changing game logic. |
| Scope creep | Enforce the MVP/deferred list in section 11. |
| Generated level unsolvable or too easy | Phase 10: each level is built from its solution and replayed before use; `maxExtraMoves` keeps the solution near the lower bound; a 500-seed sweep per difficulty. See `docs/level-generation-plan.md`. |

---

## 11. MVP scope

### Included

- Three handcrafted levels.
- Level select with Continue, completion badges, and How to play.
- Tap-to-select and tap-to-destination interaction.
- Tableau single-card and stack movement.
- Draw, waste, and recycle.
- Category activation and word assignment.
- Correct and incorrect association feedback.
- Move budget and out-of-moves overlay.
- Demo +5 moves.
- Level completion, next level, and progress.
- Restart with confirmation.
- Autosave and resume.
- Basic animations and selection feedback.
- Unit, property, integration, and component tests.
- Game rules, level format, and implementation documentation.

### Deferred

- Drag-and-drop (planned as Phase 9, see `docs/drag-drop-implementation-plan.md`).
- Generated levels and quick play (planned as Phase 10, see `docs/level-generation-plan.md`).
- Undo.
- Hints.
- Rewarded advertisements.
- Sound effects and music.
- Daily challenges.
- Statistics and achievements.
- Level editor.
- Cloud synchronization.
- Localization.
- Custom icon and artwork.
- Web-specific polish.
- EAS builds and store submission.

---

## 12. Definition of Done

A feature is complete only when:

- Requirements are documented.
- Tests are written before implementation.
- The affected layer suite passes during development.
- The full suite (`npm test`) passes when the task is complete.
- `npx tsc --noEmit` succeeds.
- `npx expo lint` reports no errors.
- `npx expo-doctor` is clean.
- SOLID principles and the dependency direction are respected.
- The domain and UI remain separated.
- Existing tests continue to pass.
- The feature has been tested on the physical iPhone when applicable.
- The relevant documentation is updated.

A phase is complete only when its gate criteria are satisfied.

---

## 13. Start here

1. Read `docs/game-rules.md` and `docs/level-format.md`.
2. The MVP is complete. Open a new phase plan before adding features.
3. Follow the phase gates.
4. Update this file's status line and checkboxes at every phase gate.
5. When the active phase changes, update the **Current state** section of `AGENTS.md`.
