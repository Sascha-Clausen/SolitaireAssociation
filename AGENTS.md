# Solitaire Associations — Agent Guide

**Solitaire Associations** is an offline solitaire and word-association phone game, built with Expo/React Native and TypeScript. Development happens on Windows 11; the app is tested in **Expo Go** on a physical Android phone.

## Status

The player picks Easy, Medium or Hard, or sets up a Custom game, and the app generates a level on the device. Every level is a generated level; there are no shipped levels, level select or completion progress (`docs/adr/0026-generated-levels-are-the-only-levels.md`). Decisions and their reasons are ADRs in `docs/adr/`; the rule docs describe the current state.

## Project documents

Source of truth, in this order:

- `docs/game-rules.md` — game behavior, move costs, statuses, invariants, screens and flows.
- `docs/level-format.md` — level JSON schema, validation, generated levels, word bank.
- `docs/architecture.md` — goal, constraints, known limitations, risks, drag notes, Definition of Done.
- `docs/generation.md` — the generator: algorithm, difficulty knobs, acceptance checks.
- `docs/adr/` — decisions and their reasons, one DDD-style ADR each. Read the index, `docs/adr/README.md`, before changing an area it covers.
- `docs/ui.md` — GUI map: routes, component tree, view models, drag, styling, phone layout, presentation tests. Read it before UI work.

Read the section that covers the change, not the whole file. Workflow: update the relevant doc when behavior changes, then the tests, then the code. Do not silently diverge from the docs.

Docs record the current state. Never add "as built" notes, dates, phase numbers or test counts to a rule doc (`AGENTS.md`, `README.md` and the files directly under `docs/`). An ADR is the exception only for its own `Decided:` date and origin. A decision and its reason go in an ADR; git history and the PR body hold the rest. `tests/architecture/docs.test.ts` enforces links and section references for the docs and the ADRs.

Plans and changes:

- Jira project SOL is the task tracker. An agent creates a SOL ticket, epic or sub-task only when the user explicitly asks for one; a skill, a plan or a doc is never that ask (`docs/adr/0032-agents-create-tickets-only-when-asked.md`). If work turns up something worth tracking, say so in the report and create nothing.
- Plan first for any change beyond a one-line fix, and wait for the user's go. A plan is never a file in git: it goes in the change's SOL ticket when the user named or asked for one, otherwise in the conversation. A multi-package change gets child tickets only if the user asks for them.
- Name branches and commits by topic, not by number.
- In the PR that makes a decision worth keeping, add an ADR under `docs/adr/`. `docs/adr/README.md` has the rule and the template. Add no plan files, no roadmap folders and no history rows. The PR body names the SOL ticket it delivers, if the change has one.
- The PR updates the rule docs it changes, and its body lists the Android device checks. The user merges after the checks pass, so the merge is the gate; no separate gate commit.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. Before writing code that touches an Expo, EAS, or React Native API:

1. Read the major version of `expo` in `package.json`.
2. Fetch the matching docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt and follow its links to the page you need; never answer from memory.

Stack: Expo SDK 58.1, React Native 0.88, React 19.3, Expo Router 58, TypeScript 6 (strict). Node >= 22.13; local Node is 26.

## Commands

npm only (`package-lock.json`, no `bun.lock`). Use `npx`, not `bunx`.

```bash
npm test                    # full Jest suite — end-of-task gate only
npm run test:fast           # every suite except UI rendering (tests/presentation/ui)
npm run test:domain         # domain, gameplay, architecture suites
npm run test:application    # application, gameplay, architecture suites
npm run test:infrastructure # repositories, storage, composition root
npm run test:presentation   # presentation logic + component suites
npm run test:components     # RNTL component suites only
npm run test:generation     # 500-seed sweep and selection sweep per difficulty; measure numbers with `npm run measure:generation -- --seeds N`
npm run measure:selection   # candidate selection report: solver outcomes, winners, time per request (`-- --requests N`)
npm run render:sounds       # sound-sources/<bank>/*.mid -> assets/sounds/<bank>/*.m4a, the mix bank with the Classic files and one shared room; needs ffmpeg (-- --cue place)
npm run report:card-labels  # which card words display broken on Android (Roboto widths, font sizes 100-130%; the app draws 100%); reports only, never fails
npm run import:word-bank -- <levels.txt> [--write]  # merge a levels file into the word bank; dry run by default
npm run test:changed        # suites affected by git changes
npm run test:failed         # rerun the previous run's failures
npm run test:watch          # full watch; scope it: npm run test:domain -- --watch
npm run test:coverage       # full suite + per-layer thresholds
npm run lint                # src, tests and scripts; fails on any warning
npm run typecheck           # = npx tsc --noEmit
npm run format              # Prettier (format:check to verify)
npx expo-doctor             # dependency/config diagnosis
npx expo export --platform android --platform ios  # bundle check (web is not set up)
npx expo install <package>  # ALWAYS instead of npm/yarn/pnpm add (SDK-compatible versions)
npx expo install --fix      # fix incompatible package versions
npx expo install <package> "--" --dev  # dev dependency (Windows syntax)
npx expo start              # dev server (--tunnel if the Android phone can't reach the LAN)
npx eas-cli@latest update --branch <name> --environment preview --platform android  # manual Expo Go preview (or ios); CI publishes Android per PR and master commit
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
- `src/application/` — orchestration and ports: `AppServices` (the use cases and stores the UI may call), `GameSession`, use cases, `GameRepository`, `WordBankRepository`, `SeedSource`, `createGeneratedGame`. No UI or concrete storage imports.
- `src/infrastructure/` — the word banks (JSON) and their repository, AsyncStorage repositories, composition root (`createAppServices`) and the system generation clock. No React imports here.
- `src/presentation/` — screens, components, hooks, selectors, drag, theme, `new-game/` (the request behind `/game/new`), `i18n/` (one text table per language, German by default; `useStrings()`), and `services-context.tsx` (`ServicesProvider`, `useServices`). No game rules in components; no `@/infrastructure` or AsyncStorage imports. Hooks reach the application only through methods of `useServices()`.
- `src/app/` — Expo Router route files **only** (`index.tsx` difficulty picker; `settings.tsx` player settings; `custom.tsx` the Custom game screen; `options.tsx` Advanced settings; `throw-lab.tsx` the Throw lab; `game/[levelId].tsx` game). Routes are thin wrappers around `src/presentation/screens/`.
- `tests/` — one folder per `src/` layer (`domain/`, `application/`, `infrastructure/`, `presentation/`), plus `gameplay/`, `architecture/`, `sweeps/`, and `support/` (fixtures, in-memory fakes, setup).
- `node_modules/` — ignore; do **not** read these files.

Key decisions (the reasons are in `docs/adr/`):

- `GameAction` lives in `src/domain/models/`, because the domain reducer handles it.
- `selectedCardId` is **presentation state** in `useGame`, not part of `GameState`.
- Undo is an application-level snapshot stack in `GameSession` (card movements only, in memory). The session reads the budget rule (`charge` or `refund`) and the depth from the options at each undo (`docs/game-rules.md` §10.6).
- Advanced settings (`options` in the code) live in one `OptionsStore` (`src/application/options/`), created by the composition root. Code reads it when work starts, never at import. The application defines the generation and gameplay options; card, drag, motion and sound options belong in `src/presentation/options/`, and the store carries them unread. Presentation code reads the store through `useAppOptions()` or `readAppOptions` (`docs/adr/0046-visual-options-belong-to-the-presentation.md`).
- Locks and collected keys live in `GameState` (`locks`, `collectedKeyIds`), so the reducer, validator and selectors work from the state alone; a lock is a face-down card, and the initializer, not the level definition, turns a lock face-down (`docs/adr/0036-locked-cards-and-key-cards.md`).
- Saved words live in `GameState.savedWordIds`, keyed by category card; stuck is computed (`isStuck`), never stored (`docs/adr/0037-stuck-players-send-a-category-back.md`).
- Restart is an application-level use case (it needs the immutable `LevelDefinition`), not a reducer action.
- A level loads only by its generated ID (`gen-<mode>-<seed>`): from memory when the game was just created, else from the definition in the active save, or rebuilt from the ID. There is no level file, level repository or completion progress; do not add one without a new ADR (`docs/adr/0026-generated-levels-are-the-only-levels.md`). The one exception is the Throw lab's hand-made practice table, which only `createPracticeSession` loads and which is never saved (`docs/adr/0056-the-throw-lab-plays-a-fixed-practice-level.md`).
- Two-step engine: `validateGameAction` returns a validated action or a rejection; `gameReducer` applies it immutably.
- Incorrect word associations are a **valid attempt**: they cost one move (none when the **Wrong association** option is `free`; the reducer takes it as `MoveRules`), leave the card in place, and return a distinct outcome for UI feedback.
- Prefer readonly types, branded IDs, and pure functions. No classes or DI framework without a concrete need.
- Components receive view models and callbacks; they never compute legal moves, mutate state, or hardcode levels and rules.
- File names are kebab-case; component and type exports are PascalCase.

## Persistence

- AsyncStorage only; no backend.
- Autosave after every applied action, plus a flush on AppState background. A move shows at once: the save runs in the background, in order, only the newest waiting state is written, and the flush waits for it (`docs/adr/0047-moves-apply-at-once-and-save-in-the-background.md`).
- One active game save, restored on launch; fall back to a fresh game if it is missing, corrupt, or does not match the level definition.
- Completing a level writes nothing but the game save.
- Custom settings have their own versioned entry, apart from the game save (`docs/level-format.md` §8).
- Advanced settings (time limits, selection knobs, undo rule, the word-break limit, drag, the vibration strength, the sound menu) have their own versioned entry too, read field by field, in every build (`docs/level-format.md` §8).
- Player settings (Sound, Drag help, the Language, the Word bank and the Theme) have their own versioned entry, kept in release builds too, and the Advanced settings Reset leaves them alone, except the two that screen shows, Drag help and the Word bank (`docs/level-format.md` §8, `docs/adr/0057-drag-help-and-word-bank-are-on-advanced-settings.md`).
- Save envelopes are versioned. Never repair a save by hand.
- The game save is version 4: the full `LevelDefinition`, generation metadata (seed, difficulty, generator version), and the `GameState`. A version-3 save is upgraded on load with no saved words, a version-2 save as a lock-free game with no saved words. Version-1 saves, and saves with no generation metadata, are discarded quietly.

## UI and navigation

- Tap-first, plus drag: tap to select, tap a destination to move; or drag a card onto a destination. Both build the same action. See `docs/game-rules.md` §5.6.
- Only the selected card is ringed (and, while Send back picks, every occupied slot). Legal destinations are not drawn; `validDestination` stays in the selector, so the selection model stays out of the components.
- Every color, font, radius, shadow and background comes from the current theme (`src/presentation/themes/`, `useTheme()` and `useThemedStyles()`); components write no color of their own. Themes: Sunny Meadow (default), Classic Felt and Neon Horizon; the player picks one on the Settings screen (`docs/game-rules.md` §12.7, ADR-0024).
- The game has one board. The 3D board was removed; do not bring back a second board without a new ADR (`docs/adr/0045-the-3d-board-is-removed.md`).
- Use **Expo Router** for all navigation; `_layout.tsx` files define navigators. Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`. Docs: https://docs.expo.dev/router/introduction.md

## Testing

1. Write a failing test that describes the behavior; confirm it fails for the right reason.
2. Implement the minimum to pass; confirm it passes.
3. Refactor, then rerun the relevant suite.

- Do not add tests retrospectively to hit a coverage number. `jest.config.js` enforces per-layer thresholds (domain 95, application 90, infrastructure 85, presentation 80, global 85).
- Jest 30 + `jest-expo` 58 (maps the `@/` alias). Application tests use the in-memory fakes; infrastructure uses the AsyncStorage mock. Use `fast-check` for property tests.
- Components: RNTL 14 with `await render(...)` and `userEvent`. **Do not install `react-test-renderer`.**
- Keep the architecture tests passing: they ban React Native, Expo, AsyncStorage, and outer-layer imports in `src/domain`, and UI/storage imports in `src/application`. `docs.test.ts` also checks the documentation.
- Level quality: every generated level validates and replays its own solution within its budget, covered by a 50-seed property test and a 500-seed sweep per difficulty; the word bank validates, and generated levels show the fixed layout and a draw pile of the cards left after the tableau.

### Test suites

Jest is one project; suites are selected by path. Match the change to a row and run only that suite while working. Run `npm test` once at the end.

| Command | Test files | Code under test | Run when changing |
|---|---|---|---|
| `test:domain` | `tests/domain/`, `tests/gameplay/`, `tests/architecture/` | `src/domain/` | entities, value objects, rules, reducer, validators, import boundaries, docs, `package.json` scripts, `.github/workflows/` |
| `test:application` | `tests/application/`, `tests/gameplay/`, `tests/architecture/` | `src/application/` | session, use cases, ports, persistence |
| `test:infrastructure` | `tests/infrastructure/` | `src/infrastructure/` | repositories, envelopes, AsyncStorage, word banks, generation clock, composition root |
| `test:presentation` | `tests/presentation/` | `src/presentation/`, `src/app/` | selectors, strings, layout, hooks, components, screens, routes |
| `test:components` | `tests/presentation/ui/` | presentation UI only | rendering, interaction, motion |
| `test:generation` | `tests/sweeps/` | `src/domain/generation/`, `src/infrastructure/data/word-bank*.json` | the 500-seed sweep per difficulty and bank; generator config, word banks |
| `test:fast` | every suite outside `tests/presentation/ui/` | all logic layers | first check after shared edits |

- Where to find a test: the path mirrors `src/`. A generator test is in `tests/domain/generation/`, a screen test in `tests/presentation/ui/<area>/` (`game/`, `board/`, `drag/`, `hooks/`, `difficulty-picker/`, `custom-settings/`, `options/`, `settings/`, `throw-lab/`, `routes/`), and the 500-seed sweep in `tests/sweeps/`.
- Every game starts from a save. `makeServices(levels, saved)` (`tests/support/ui/test-services.tsx`) seeds the first fixture level as a fresh Custom game's save and refuses a save the app would discard, so a fixture level needs a `gen-` ID (default `gen-custom-1`); `savedGame`, `seedGame` and `solveFixtureLevel` are in `tests/support/fixtures/`. Fixture levels (`createEngineFixture`, `createBloomFixture`, `createValidLevel`) are plain TypeScript, not files.
- `tests/domain/generation/` covers the RNG, word bank, generator and replay (in `test:domain`). `tests/infrastructure/repositories/json-word-bank-repository.test.ts` covers both shipped banks. Generator changes: run `test:domain`, then `test:generation`.
- Never add a path to `npm run test:fast --`: Jest reads it as another folder to ignore, so those tests are skipped without a warning. For one folder, run its layer script or `npx jest <folder>`.
- `tests/support/` (fixtures, fakes, setup, UI test helpers) is shared helpers, not suites. Import them through `@tests/…`, for example `@tests/support/fixtures/levels`. Changing them can affect every layer: run `test:fast`, then `npm test`.
- Architecture and docs tests scan files with `node:fs`, so `jest --findRelatedTests` will not find them; run `test:domain` / `test:application` or `npx jest tests/architecture`.
- Add new test folders to this table when they are introduced.

## Expo, native code, and EAS

- `ios/` and `android/` are generated (Continuous Native Generation). Never create or edit them by hand; configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. A library with native code needs a development build (`npx expo run:ios|android` or `eas build --profile development`).
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
- Run EAS CLI as `npx eas-cli@latest <command>` (not bare `eas`). EAS builds and store submission are deferred. Docs: https://docs.expo.dev/eas/index.md
- Each pull request push gets an Android preview: `.github/workflows/preview.yml` publishes an EAS Update to the branch `pr-<number>` and comments a QR code and an **Open in Expo Go** link on the pull request. Each master push publishes an Android preview to the branch `master` (`.github/workflows/preview-master-and-on-demand.yml`). iOS publishes on demand: run that workflow by hand on master or a pull request branch. `.github/workflows/preview-cleanup.yml` deletes `pr-<number>` when the pull request closes (`docs/adr/0020-android-previews-automatic-ios-on-demand.md`).
- `.github/workflows/ci.yml` checks each pull request push in one job, and runs the sweeps only when level generation can change. A merge to master is not checked again; run the workflow by hand when parallel merges could clash (`docs/adr/0054-ci-spends-few-actions-minutes.md`).
- The workflows pin every action to a commit and the EAS CLI to a version. To update an action, change the hash and its version comment together (`docs/adr/0044-ci-runs-every-check-with-pinned-tools.md`).
- The preview workflows need the `EXPO_TOKEN` repository secret, an Expo access token of the `r4v3r-apps` account. Expo Go opens a preview only when it is signed in to that account. Never put the token in a file, a commit or a chat.
- Keep `runtimeVersion` on the `sdkVersion` policy in `app.json`, so Expo Go can load the previews.
- Do not add advertising, analytics, or backend SDKs in the MVP.
