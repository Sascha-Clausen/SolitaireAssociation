# Solitaire Associations — Agent Guide

**Solitaire Associations** is an offline solitaire and word-association game for iPhone, built with Expo/React Native and TypeScript. Development happens on Windows 11; the app runs in **Expo Go** on a physical iPhone.

## Status

The MVP is complete and released. `docs/implementation-plan.md` holds the architecture, locked decisions, test strategy, MVP scope, and Definition of Done. Open a new phase plan before adding features.

## Project documents

Source of truth, in this order: `docs/game-rules.md` (game behavior, move costs, statuses, invariants), `docs/level-format.md` (level JSON schema, validation, IDs, authoring, shipped lineup), `docs/implementation-plan.md`.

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
npm test                    # Jest (also test:watch, test:coverage)
npm run lint                # = npx expo lint
npm run typecheck           # = npx tsc --noEmit
npm run format              # Prettier (format:check to verify)
npx expo-doctor             # dependency/config diagnosis
npx expo install <package>  # ALWAYS instead of npm/yarn/pnpm add (SDK-compatible versions)
npx expo install --fix      # fix incompatible package versions
npx expo start              # dev server (--tunnel if the iPhone can't reach the LAN)
```

On a fresh checkout, and after adding routes, run `npx expo start` once before typechecking so Expo generates `expo-env.d.ts` and `.expo/types`.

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
- `src/presentation/` — screens, components, hooks, selectors, theme, strings. No game rules in components; no direct AsyncStorage access.
- `src/app/` — Expo Router route files **only** (`index.tsx` level select, `game/[levelId].tsx` game). Routes are thin wrappers around `src/presentation/screens/`.
- `tests/` — `unit/`, `integration/`, `components/`, plus `fixtures/`, `fakes/` (in-memory repositories), and `setup.ts`.
- `node_modules/` — ignore; do **not** read these files.

Key decisions:

- `GameAction` lives in `src/domain/models/`, because the domain reducer handles it.
- `selectedCardId` is **presentation state** in `useGame`, not part of `GameState`.
- Restart is an application-level use case (it needs the immutable `LevelDefinition`), not a reducer action.
- `ProgressRepository` is separate from `GameRepository` so a corrupt save cannot erase completed-level progress.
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
- Completed-level progress is stored separately from the game save.
- Save envelopes are versioned. Never edit a level file to repair a save.

## UI and navigation

- Tap-first: tap to select, tap a destination to move. Drag-and-drop is deferred.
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
- Keep the architecture tests passing (they ban React Native, Expo, AsyncStorage, and outer-layer imports in `src/domain`, and UI/storage imports in `src/application`).
- Every shipped level must validate and have a scripted solution test that reaches `LEVEL_COMPLETED` within its move budget.

## Expo, native code, and EAS

- `ios/` and `android/` are generated (Continuous Native Generation). Never create or edit them by hand; configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. A library with native code needs a development build (`npx expo run:ios|android` or `eas build --profile development`).
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
- Run EAS CLI as `npx eas-cli@latest <command>` (not bare `eas`). EAS builds and store submission are deferred. Docs: https://docs.expo.dev/eas/index.md
- Do not add advertising, analytics, or backend SDKs in the MVP.
