# Solitaire Associations — Agent Guide

**Solitaire Associations** is an offline solitaire and word-association phone game, built with Expo/React Native and TypeScript. Development happens on Windows 11; the app is tested in **Expo Go** on a physical Android phone.

## Status

Quick play is the shipped flow: the player picks Easy, Medium or Hard and the app generates a level on the device. The three shipped levels, level select and progress are **dormant** (kept, wired and tested, but not shown). Decisions and their reasons are ADRs in `docs/adr/`; the rule docs describe the current state.

## Project documents

Source of truth, in this order:

- `docs/game-rules.md` — game behavior, move costs, statuses, invariants, screens and flows.
- `docs/level-format.md` — level JSON schema, validation, generated levels, word bank.
- `docs/architecture.md` — goal, constraints, known limitations, risks, drag notes, Definition of Done.
- `docs/generation.md` — the generator: algorithm, difficulty knobs, acceptance checks.
- `docs/adr/` — decisions and their reasons, one DDD-style ADR each. Read the index, `docs/adr/README.md`, before changing an area it covers.
- `docs/ui.md` — GUI map: routes, component tree, view models, drag, styling, phone layout, presentation tests. Read it before UI work.

Read the section that covers the change, not the whole file. Workflow: update the relevant doc when behavior changes, then the tests, then the code. Do not silently diverge from the docs.

Docs record the current state. Never add "as built" notes, dates, phase numbers or test counts to a rule doc (`AGENTS.md`, `README.md` and the files directly under `docs/`). An ADR is the exception only for its own `Decided:` date and origin. A decision and its reason go in an ADR; git history and the PR body hold the rest. `tests/architecture/docs.test.ts` enforces line budgets, links and section references for the docs and the ADRs.

Plans and changes:

- Jira project SOL is the task tracker. An agent creates a SOL ticket, epic or sub-task only when the user explicitly asks for one; a skill, a plan or a doc is never that ask (`docs/adr/0021-agents-create-tickets-only-when-asked.md`). If work turns up something worth tracking, say so in the report and create nothing.
- Plan first for any change beyond a one-line fix, and wait for the user's go. A plan is never a file in git: it goes in the change's SOL ticket when the user named or asked for one, otherwise in the conversation. A multi-package change gets child tickets only if the user asks for them. A change that fits one PR is planned with `/ship-change`.
- Name branches and commits by topic, not by number.
- In the PR that makes a decision worth keeping, add an ADR under `docs/adr/`. `docs/adr/README.md` has the rule and the template. Add no plan files, no roadmap folders and no history rows. The PR body names the SOL ticket it delivers, if the change has one.
- The PR updates the rule docs it changes, and its body lists the Android device checks. The user merges after the checks pass, so the merge is the gate; no separate gate commit.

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
npm run test:fast           # every suite except UI rendering (tests/presentation/ui)
npm run test:domain         # domain, gameplay, architecture suites
npm run test:application    # application, gameplay, architecture suites
npm run test:infrastructure # repositories, storage, levels
npm run test:presentation   # presentation logic + component suites
npm run test:components     # RNTL component suites only
npm run test:generation     # 500-seed sweep and selection sweep per difficulty; measure numbers with `npm run measure:generation -- --seeds N`
npm run measure:selection   # candidate selection report: solver outcomes, winners, time per request (`-- --requests N`)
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
npx expo install <package> "--" --dev  # dev dependency (Windows syntax)
npx expo start              # dev server (--tunnel if the Android phone can't reach the LAN)
npx eas-cli@latest update --branch <name> --environment preview --platform android  # manual Expo Go preview; CI publishes one per PR
```

On a fresh checkout, and after adding routes, run `npx expo start` once before typechecking so Expo generates `expo-env.d.ts` and `.expo/types`.

## Architecture

Dependency direction points inward:

```text
Presentation  ──>  Application  ──>  Domain
       │                               ▲
       └──────────>  Infrastructure ───┘
```

- `src/domain/` — pure game logic: entities, value objects, models, rules, reducer, validators, and `generation/` (seeded RNG, word bank validator, difficulty config, generator, solution replay). **Never import React, React Native, Expo, AsyncStorage, or infrastructure code here, and never call `Math.random`.**
- `src/application/` — orchestration and ports: `AppServices` (the use cases and stores the UI may call), `GameSession`, use cases, `LevelRepository`, `GameRepository`, `ProgressRepository`, `WordBankRepository`, `SeedSource`, `createGeneratedGame`. No UI or concrete storage imports.
- `src/infrastructure/` — JSON level and word-bank repositories, AsyncStorage repositories, level JSON files, composition root (`createAppServices`) and the system generation clock. No React imports here.
- `src/presentation/` — screens, components, hooks, selectors, drag, theme, strings, and `services-context.tsx` (`ServicesProvider`, `useServices`). No game rules in components; no `@/infrastructure` or AsyncStorage imports. Hooks reach the application only through methods of `useServices()`.
- `src/app/` — Expo Router route files **only** (`index.tsx` difficulty picker; `custom.tsx` and `options.tsx`, development tools only; `game/[levelId].tsx` game). Routes are thin wrappers around `src/presentation/screens/`.
- `tests/` — one folder per `src/` layer (`domain/`, `application/`, `infrastructure/`, `presentation/`), plus `gameplay/`, `architecture/`, `sweeps/`, and `support/` (fixtures, in-memory fakes, setup).
- `node_modules/` — ignore; do **not** read these files.

Key decisions (the reasons are in `docs/adr/`):

- `GameAction` lives in `src/domain/models/`, because the domain reducer handles it.
- `selectedCardId` is **presentation state** in `useGame`, not part of `GameState`.
- Undo is an application-level snapshot stack in `GameSession` (card movements only, in memory). The session reads the budget rule (`charge` or `refund`) and the depth from the options at each undo (`docs/game-rules.md` §10.6).
- Development options live in one `OptionsStore` (`src/application/options/`), created by the composition root. Code reads it when work starts, never at import; the old constants are the defaults (`docs/adr/0011-development-only-tuning.md`; its `__DEV__` gate is replaced by `docs/adr/0015-development-tools-in-preview-bundles.md`).
- Restart is an application-level use case (it needs the immutable `LevelDefinition`), not a reducer action.
- `ProgressRepository` is separate from `GameRepository` so a corrupt save cannot erase completed-level progress.
- Dormant parts: `LevelRepository`, `JsonLevelRepository`, `level-001` to `level-003`, `ProgressRepository`, `LevelSelectScreen`, `useLevelSelect`, `loadLevelSelect`. Do not delete them, and do not route a screen to them without a new ADR (`docs/adr/0003-quick-play-and-dormant-levels.md`).
- Two-step engine: `MoveValidator` returns a validated action or a rejection; `gameReducer` applies it immutably.
- Incorrect word associations are a **valid attempt**: they cost one move (none when the **Wrong association** option is `free`; the reducer takes it as `MoveRules`), leave the card in place, and return a distinct outcome for UI feedback.
- Prefer readonly types, branded IDs, and pure functions. No classes or DI framework without a concrete need.
- Components receive view models and callbacks; they never compute legal moves, mutate state, or hardcode levels and rules.
- File names are kebab-case; component and type exports are PascalCase.

## Persistence

- AsyncStorage only; no backend.
- Autosave after every applied action, plus a flush on AppState background.
- One active game save, restored on launch; fall back to a fresh game if it is missing, corrupt, or does not match the level definition.
- Completed-level progress is stored separately from the game save and is dormant: generated levels write none.
- Custom settings have their own versioned entry, apart from the game save and progress (`docs/level-format.md` §10).
- Development options (time limits, selection knobs, undo rule, drag) have their own versioned entry too, read field by field; a build without development tools ignores it (`docs/level-format.md` §10).
- Player settings (the Sound switch and the Board style) have their own versioned entry, kept in release builds too, and Options Reset leaves them alone (`docs/level-format.md` §10).
- Save envelopes are versioned. Never edit a level file to repair a save.
- The game save is version 2: the full `LevelDefinition`, generation metadata (seed, difficulty, generator version), and the `GameState`. Version-1 saves are discarded quietly.

## UI and navigation

- Tap-first, plus drag: tap to select, tap a destination to move; or drag a card onto a destination. Both build the same action. See `docs/game-rules.md` §5.6.
- Only the selected card is ringed. Legal destinations are not drawn; they are announced through VoiceOver hints (`destinationHint`), so the selection model and `validDestination` stay in the selector.
- Visual style: green felt, cream word cards, yellow category cards, blue patterned card backs, gold selection highlight.
- The board has two looks, picked by the **Board** player setting: the classic board and the 3D board (Three.js on `expo-gl`, `src/presentation/board3d/`). Both render the same view model and build the same actions. See `docs/game-rules.md` §12.6 and ADR-0017.
- Use **Expo Router** for all navigation; `_layout.tsx` files define navigators. Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`. Docs: https://docs.expo.dev/router/introduction.md

## Testing (TDD)

1. Write a failing test that describes the behavior; confirm it fails for the right reason.
2. Implement the minimum to pass; confirm it passes.
3. Refactor, then rerun the relevant suite.

- Do not add tests retrospectively to hit a coverage number. `jest.config.js` enforces per-layer thresholds (domain 95, application 90, infrastructure 85, presentation 80, global 85).
- Jest 30 + `jest-expo` 58 (maps the `@/` alias). Application tests use the in-memory fakes; infrastructure uses the AsyncStorage mock. Use `fast-check` for property tests.
- Components: RNTL 14 with `await render(...)` and `userEvent`. **Do not install `react-test-renderer`.**
- `scripts/tdd-gate.mjs` checks each phase of a red-green-refactor cycle (`start`, `red`, `green`, `refactor`, `status`); its state lives in `.tdd/`. For a changed behavior, `start --change <test file>` lets Red update or remove that file's existing tests; every other baseline test must stay green.
- Keep the architecture tests passing: they ban React Native, Expo, AsyncStorage, and outer-layer imports in `src/domain`, and UI/storage imports in `src/application`. `docs.test.ts` also keeps the documentation within budget.
- Level quality: every shipped level validates and has a scripted solution test within its budget (kept while dormant, as an independent engine check); every generated level validates and replays its own solution within its budget, covered by a 50-seed property test and a 500-seed sweep per difficulty; the word bank validates, and generated levels show the fixed layout and a draw pile of the cards left after the tableau.

### Test suites

Jest is one project; suites are selected by path. Match the change to a row and run only that suite while working. Run `npm test` once at the end.

| Command | Test files | Code under test | Run when changing |
|---|---|---|---|
| `test:domain` | `tests/domain/`, `tests/gameplay/`, `tests/architecture/` | `src/domain/` | entities, value objects, rules, reducer, validators, import boundaries, docs |
| `test:application` | `tests/application/`, `tests/gameplay/`, `tests/architecture/` | `src/application/` | session, use cases, ports, persistence |
| `test:infrastructure` | `tests/infrastructure/` | `src/infrastructure/`, `src/infrastructure/data/levels/*.json` | repositories, envelopes, AsyncStorage, levels, generation clock, composition root |
| `test:presentation` | `tests/presentation/` | `src/presentation/`, `src/app/` | selectors, strings, layout, hooks, components, screens, routes |
| `test:components` | `tests/presentation/ui/` | presentation UI only | rendering, interaction, accessibility, motion |
| `test:generation` | `tests/sweeps/` | `src/domain/generation/`, `src/infrastructure/data/word-bank.json` | the 500-seed sweep per difficulty; generator config, word bank |
| `test:fast` | every `.ts` suite (all but `tests/presentation/ui/`) | all logic layers | first check after shared edits |

- Where to find a test: the path mirrors `src/`. A generator test is in `tests/domain/generation/`, a screen test in `tests/presentation/ui/<area>/` (`game/`, `board/`, `board3d/`, `drag/`, `hooks/`, `difficulty-picker/`, `custom-settings/`, `options/`, `level-select/`, `routes/`), the pure 3D board tests in `tests/presentation/board3d/`, and the 500-seed sweep in `tests/sweeps/`.
- `tests/domain/generation/` covers the RNG, word bank, generator and replay (in `test:domain`). `tests/infrastructure/repositories/json-word-bank-repository.test.ts` covers the shipped bank. Generator changes: run `test:domain`, then `test:generation`.
- `tests/support/` (fixtures, fakes, setup, UI test helpers) is shared helpers, not suites. Import them through `@tests/…`, for example `@tests/support/fixtures/levels`. Changing them can affect every layer: run `test:fast`, then `npm test`.
- Architecture and docs tests scan files with `node:fs`, so `jest --findRelatedTests` will not find them; run `test:domain` / `test:application` or `npx jest tests/architecture`.
- Add new test folders to this table when they are introduced.

## Expo, native code, and EAS

- `ios/` and `android/` are generated (Continuous Native Generation). Never create or edit them by hand; configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. A library with native code needs a development build (`npx expo run:ios|android` or `eas build --profile development`).
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
- Run EAS CLI as `npx eas-cli@latest <command>` (not bare `eas`). EAS builds and store submission are deferred. Docs: https://docs.expo.dev/eas/index.md
- Each pull request gets an Android preview: `.github/workflows/preview.yml` publishes an EAS Update to the branch `pr-<number>` with `EXPO_PUBLIC_DEV_TOOLS=1` and comments a QR code and an **Open in Expo Go** link on the pull request. `.github/workflows/preview-cleanup.yml` deletes that branch when the pull request closes (`docs/adr/0016-pull-request-previews-in-expo-go.md`).
- Both workflows need the `EXPO_TOKEN` repository secret, an Expo access token of the `r4v3r-apps` account. Expo Go opens a preview only when it is signed in to that account. Never put the token in a file, a commit or a chat.
- Keep `runtimeVersion` on the `sdkVersion` policy in `app.json`, so Expo Go can load the previews.
- Do not add advertising, analytics, or backend SDKs in the MVP.
