# Solitaire Associations — Agent Guide

This repository contains **Solitaire Associations**, a mobile solitaire and word-association game for iPhone, built with Expo/React Native and TypeScript. Development happens on Windows 11; the app runs in **Expo Go** on a physical iPhone.

## Project documents

Read these before changing behavior. They are the source of truth, in this order:

| Document | Purpose |
|---|---|
| `docs/game-rules.md` | Canonical game behavior, move costs, statuses, invariants. Wins over `designDocument.md` if they conflict. |
| `docs/level-format.md` | Canonical level JSON schema, validation rules, ID conventions, authoring workflow. |
| `docs/implementation-plan.md` | Architecture, locked decisions, delivery phases, test strategy, Definition of Done. |
| `designDocument.md` | Original product/design specification (v2.0). Background and intent, not the final authority. |

Update the relevant document when behavior changes, then update the tests, then the code. Do not silently diverge from the docs.

## Current state

- **Phase 7 (interaction and integration) and Phase 8 (polish and QA) are complete. The MVP is released.** Open a new phase plan before adding features.
- The stock demo routes, components, demo assets, and `scripts/reset-project.js` have been removed. `src/app` contains a `Stack` layout wrapped in `SafeAreaProvider` and `ServicesProvider`, the level-select route, and the game route.
- Jest 30 + `jest-expo`, ESLint 9 + `eslint-config-expo`, Prettier, and the test/typecheck/format scripts are configured. `npm test`, `npm run typecheck`, `npm run lint`, `npm run test:coverage`, `npx expo-doctor`, and `npx expo export --platform ios` pass; the suite currently has 653 tests across 66 suites. Overall coverage is 98.6% statements and 96.2% branches. `jest.config.js` enforces per-layer thresholds (domain 95, application 90, infrastructure 85, presentation 80, global 85), and `node scripts/coverage-by-layer.mjs` prints them after a coverage run.
- `src/domain` now holds the branded IDs, `GameStatus`, `CardLocation`, card/category/foundation entities, `LevelDefinition`, `GameState`, the level and state validators, `initializeGameState`, the rule modules (`accessibility`, `stack`, `tableau`, `foundation`, `completion`), `validateGameAction`/`isGameActionValid`, and `gameReducer`. `tests/` holds the domain unit tests, integration gameplay tests, property tests, deep-freeze tests, fixtures, and an architecture test that keeps the domain free of React Native, Expo, AsyncStorage, and outer-layer imports.
- The engine is fully playable through tests: tableau stack moves, draw/recycle, foundation activation and assignment (including incorrect associations), move costs, category/level completion, status precedence, and move grants. A scripted level reaches `LEVEL_COMPLETED`, and domain coverage is above 95%.
- `src/application` now holds `createGameSession`, the `GameSession` type, the `LevelRepository`, `GameRepository`, and `ProgressRepository` ports, load/restart/grant/apply use cases, persistence helpers, and session result types. In-memory repository fakes live in `tests/fakes`, and an architecture test keeps the application layer free of UI, Expo, AsyncStorage, infrastructure, and presentation imports.
- Every player action is orchestrated through `GameSession`: applied actions are persisted, rejected actions are not, level completion updates progress separately, and storage failures are surfaced and logged without discarding the in-memory state. Missing, corrupt, or level-mismatched saves fall back to a fresh game. Application coverage is above the 90% target.
- `src/infrastructure` now holds `JsonLevelRepository` with the static level index, the three shipped level JSON files, `AsyncStorageGameRepository` and `AsyncStorageProgressRepository` with versioned save envelopes and separate storage keys, the storage adapter, the composition root, and `ServicesProvider`. Every shipped level validates and has a scripted winning solution within its move budget; missing, corrupt, and version-mismatched saves fall back safely, and progress survives game-save corruption. Infrastructure coverage is above the 85% target.
- `src/presentation` now holds the game theme, strings, layout helpers, view-model selectors, `LevelSelectScreen`, a thin `GameScreen`, the pure `GameView`, and the board components: header, foundation, tableau, cards, card back, draw and waste piles, feedback banner, menu and rules modals, and completion/out-of-moves overlays. `useLevelSelect` loads levels, progress, and the Continue target. `useGame` loads or resumes a level through `GameSession`, projects it into a `GameViewModel`, owns `selectedCardId`, and dispatches tap-to-select and tap-to-destination actions behind a busy guard. Components receive view models and callbacks and contain no game rules.
- `tests/components` covers card rendering and selection styles, foundation progress, draw/recycle affordances, top-only waste interaction, header text, feedback, overlays, modals, the level-select screen, the game screen, and both hooks. `tests/unit/presentation` covers the selectors, card sizing, and strings.
- The game is fully playable: tableau and stack moves, empty-column moves, draw and recycle, waste-to-tableau moves, category activation, word assignment, incorrect-association feedback, the move counter, the out-of-moves overlay with **Get +5 moves**, completion with next-level navigation and progress refresh, restart with confirmation, autosave after every applied action, an AppState background flush, and resume on relaunch.
- `tests/components/phase-7` covers selection, the action runner, tableau, piles, foundation, out-of-moves, completion and navigation, restart, persistence, and a full-game test that plays level 1 through taps to the completion overlay and checks progress on level select.
- `npx expo export --platform ios` bundles successfully, `npx expo start` serves the app, and the Phase 7 device checklist passed in Expo Go on the physical iPhone.
- Phase 8 added polish: the selected card gets a gold ring and a raise; a legal destination is announced through a VoiceOver hint, not a ring; `CardEnter` fades and lifts cards on mount, and `useReducedMotion` makes it instant; `CategoryCelebration` shows a banner for 1.2 s on category completion; `src/presentation/haptics.ts` wraps `expo-haptics` (a selection tick, a light tap for each applied card move, a warning for rejected moves and wrong words, a success pattern on completion), and failures are ignored; touch targets are 44 pt; VoiceOver labels and hints describe every control; the Phase 8 device check passed on one physical iPhone.

Update the "Current state" section here whenever the active phase changes.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

Installed stack: Expo SDK 58.1, React Native 0.88.1, React 19.3, Expo Router 58, TypeScript 6 (strict). Node must be >= 22.13; local Node is 26.

## Commands

This project uses **npm** (`package-lock.json`, no `bun.lock`). Use `npx`, not `bunx`.

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo start --tunnel     # fallback when the iPhone cannot reach the LAN
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

On a fresh checkout, run `npx expo start` once before typechecking so Expo generates `expo-env.d.ts` and `.expo/types`.

Project scripts:

```bash
npm test                    # Jest
npm run test:watch
npm run test:coverage
npm run typecheck
npm run lint
npm run format
npm run format:check
```

Run tests, lint, and typecheck before declaring any task done.

## Architecture

Dependency direction points inward:

```text
Presentation  ──>  Application  ──>  Domain
       │                               ▲
       └──────────>  Infrastructure ───┘
```

- `src/domain/` — pure game logic: entities, value objects, models, rules, reducer, validators. **Never import React, React Native, Expo, AsyncStorage, or infrastructure code here.**
- `src/application/` — orchestration and ports: `GameSession`, use cases, `LevelRepository`, `GameRepository`, `ProgressRepository`. No UI or concrete storage imports.
- `src/infrastructure/` — JSON level repository, AsyncStorage repositories, level JSON files, composition root and `ServicesProvider`.
- `src/presentation/` — screens, components, hooks, selectors, theme, strings.
- `src/app/` — Expo Router route files **only**. Screens are thin wrappers around `src/presentation/screens/`.
- `tests/` — `unit/`, `integration/`, `components/`, plus `fixtures/`, `fakes/`, and `setup.ts`.
- `node_modules/` — Here are the expo go modules stored. Ignore folder and do **not** read these files.

Key decisions:

- `GameAction` lives in `src/domain/models/`, because the domain reducer handles it.
- `selectedCardId` is **presentation state** in `useGame`, not part of `GameState`.
- Restart is an application-level use case (it needs the immutable `LevelDefinition`), not a reducer action.
- `ProgressRepository` is separate from `GameRepository` so a corrupt save cannot erase completed-level progress.
- The domain uses a two-step engine: `MoveValidator` returns a validated action or a rejection; `gameReducer` applies it immutably.
- Incorrect word associations are a **valid attempt**: they cost one move, leave the card in place, and return a distinct outcome for UI feedback.
- Prefer readonly types, branded IDs, and pure functions. Do not add classes or a DI framework without a concrete need.
- Components receive view models and callbacks. They must not compute legal moves or mutate state.
- File names are kebab-case; component and type exports are PascalCase.

## Game rules in brief

The full rules are in `docs/game-rules.md`. Summary:

- A level has tableau columns, a draw pile, a waste pile, a fixed number of foundation slots, and a move budget.
- Complete every category. A category completes when its category card is active in a foundation slot and all `requiredCount` matching words are assigned (shipped levels use 4).
- **Tableau:** any face-up card can start a stack; the stack includes every card above it, and the whole stack must be face-up and from one category. A move is valid onto an empty column or a same-category top card. Moving exposes a face-down card, it flips automatically at no cost.
- **Single-card access:** category activation and word assignment only from the top of a tableau column or the top of the waste pile.
- **Category cards** follow the same tableau movement rules as word cards and may be covered.
- **Draw/recycle:** draw one card face-up to the waste, cost 1. Recycle only when the draw pile is empty: `drawPile = [...wastePile].reverse()`, all face-down, cost 1. Draw order repeats.
- **Moves:** valid actions and incorrect associations cost 1; invalid actions, selection, flips, grants, and restarts cost 0.
- **Status precedence:** `LEVEL_COMPLETED` > `OUT_OF_MOVES` > `PLAYING`. A winning move that uses the last move completes the level.
- **Out-of-moves recovery:** demo **Get +5 moves** button. No advertising SDK in the MVP.
- Foundation cards are display-only in the MVP; no undo, hints, drag-and-drop, sound, or ads.

## TDD workflow

The game engine must be fully playable through automated tests **before** the UI is built.

For every feature:

1. Write a failing test that describes the behavior.
2. Run it and confirm it fails for the right reason.
3. Implement the minimum needed to pass.
4. Run the test and confirm it passes.
5. Refactor, then rerun the relevant suite.

Do not add tests retrospectively to hit a coverage number. Test layers and targets:

| Layer | Tool | Target |
|---|---|---:|
| Domain | Jest | 95% |
| Application | Jest + in-memory fakes | 90% |
| Infrastructure | Jest + AsyncStorage mock | 85% |
| Presentation | React Native Testing Library 14 | 80% |
| Overall | Jest | 85% |

- Use `jest-expo` 58 and Jest 30. `jest-expo` maps the `@/` path alias.
- Use RNTL 14 with `await render(...)` and `userEvent`. **Do not install `react-test-renderer`**; RNTL 14 supports React 19 without it.
- Use `fast-check` for property tests after the basic engine works.
- Add an architecture test that fails if `src/domain` imports React Native, Expo, or AsyncStorage.
- Every shipped level must validate and have a scripted solution test that reaches `LEVEL_COMPLETED` within its move budget.
- Do not build UI before the Phase 3 engine gate is met.

## Persistence

- AsyncStorage only; no backend.
- Autosave after every applied action, plus a flush on AppState background.
- One active game save. Restore it on launch; fall back to a fresh game if it is missing, corrupt, or does not match the level definition.
- Completed-level progress is stored separately from the active game save.
- Save envelopes are versioned. Never edit a level file to repair a save.

## UI and interaction

- Tap-first interaction: tap to select, tap a destination to move. Drag-and-drop is deferred.
- Only the selected card is ringed. Legal destinations are not drawn; they are announced through VoiceOver hints (`destinationHint`), so the selection model and `validDestination` stay in the selector.
- Visual style: green felt background, cream word cards, yellow category cards, blue patterned card backs, gold selection highlight.
- Layout is data-driven: level 1 uses 5 tableau columns, level 2 uses 6, level 3 uses 7. Foundation has 3 slots.
- Components live in `src/presentation/`; keep route files in `src/app/` thin.
- No game rules in components. No direct AsyncStorage access from presentation.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Planned routes: `src/app/index.tsx` (level select) and `src/app/game/[levelId].tsx` (game).
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Run `npx expo start` after adding routes so `.expo/types` is regenerated before typechecking.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `npx eas-cli@latest <command>`; substitute that for bare `eas` in docs examples. EAS builds and store submission are deferred for the MVP.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
- Keep the domain independent of React Native, Expo, and storage.
- Do not hardcode levels or game rules in UI components.
- Do not add advertising, analytics, or backend SDKs in the MVP.

## Start here

1. Read `docs/game-rules.md`, `docs/level-format.md`, and `docs/implementation-plan.md`.
2. Open `docs/implementation-plan.md` and start with the first unchecked task in the current phase.
3. Follow TDD and the phase gates. Do not skip ahead to UI.
4. Update `docs/implementation-plan.md` checkboxes and this file's **Current state** at every phase gate.
