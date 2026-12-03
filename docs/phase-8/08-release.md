# WP 8 — Documentation, Device Check, and Release Gate

**Status:** Complete. Erik ran the device check on a physical iPhone in Expo Go on 2026-12-03; fixes from it are in `bdf7d3d`, `b2619a0`, and `3d1f2a9`. Screen sizes were checked on that one device only.

**Context budget:** Read only the files listed. This package adds no features.

## Goal

Rewrite `README.md`, close the Phase 8 documentation, play the polished build on the physical iPhone, and pass the final gate.

## Read first

- `README.md` (it is still the Expo template)
- `AGENTS.md` (**Current state** section only)
- `docs/implementation-plan.md` (header, section 3, Phase 8, section 12)
- `docs/phase-7/11-release.md` (format reference only)
- `app.json`
- `package.json` (`scripts` and `dependencies`)

Do **not** read work packages 0–7 again. Do not read `src/`.

## Step 1 — Rewrite `README.md`

Replace the template text completely. Keep it under ~100 lines and use these sections in this order:

1. **Title and one-paragraph description.** Solitaire Associations is a portrait iPhone solitaire and word-association game: move cards, activate category cards in the foundation, and assign four matching words to complete a category.
2. **Requirements.** Node >= 22.13, npm, Expo Go on a physical iPhone. No backend, no account.
3. **Getting started.**
   ```bash
   npm install
   npx expo start
   ```
   Scan the QR code with Expo Go. If the iPhone cannot reach the LAN: `npx expo start --tunnel`.
4. **Commands.**
   ```bash
   npm test               # Jest
   npm run test:coverage  # Jest with per-layer thresholds
   npm run typecheck      # tsc --noEmit
   npm run lint           # expo lint
   npm run format         # Prettier
   npx expo-doctor        # dependency and config check
   npx expo export --platform ios  # bundle check
   ```
5. **Project structure.** One line per folder:
   ```text
   src/app/             Expo Router routes only
   src/presentation/    screens, components, hooks, selectors, theme, strings
   src/application/     GameSession, use cases, repository ports
   src/domain/          entities, rules, reducer, validators
   src/infrastructure/  level JSON, AsyncStorage repositories, composition root
   tests/               unit, integration, components, fixtures, fakes
   docs/                rules, level format, implementation plan, phase plans
   ```
6. **Architecture.** One short paragraph plus the dependency diagram:
   ```text
   Presentation ──> Application ──> Domain
        │                              ▲
        └──────────> Infrastructure ───┘
   ```
   State the rules: the domain has no React Native, Expo, or storage imports; every player action goes through `GameSession`; components render view models and never decide legality.
7. **How to play.** Four bullets: tap a card to select (it gets a gold ring), tap a column or foundation slot to move it there, complete all categories, moves are limited.
8. **Documentation links.** `docs/game-rules.md`, `docs/level-format.md`, `docs/implementation-plan.md`, `docs/phase-8-implementation-plan.md`.
9. **Status.** MVP scope: three levels, offline play, autosave. Out of scope: sound, drag-and-drop, undo, hints, ads, store builds.

Verify every command in the README exists in `package.json` before writing it.

## Step 2 — Device check

Run `npx expo start` and open the app in Expo Go on the iPhone. Walk this list and tick each item only after seeing it:

- [ ] A tapped card shows a gold ring and is raised.
- [ ] Only the selected card has a gold ring. No column or foundation slot is ringed, whether the move there is legal or illegal.
- [ ] Cards fade and lift in when a column or the waste top mounts.
- [ ] With iOS Reduce Motion on, cards appear instantly with no fade or lift.
- [ ] Completing a category shows the celebration banner and it disappears on its own.
- [ ] Selection, invalid move, and category completion give distinct haptics.
- [ ] Every control is easy to hit: header buttons, draw and recycle, cards in 7-column levels.
- [ ] VoiceOver reads card labels, hints, the move counter, and feedback.
- [ ] The board is usable on the device you have; no clipped cards or unreachable buttons.
- [ ] Menu, rules, restart confirmation, completion, and out-of-moves overlays still work.
- [ ] Background the app mid-game and reopen it: the same position returns.
- [ ] Play one level to completion without a crash or a stuck state.

Turn Reduce Motion back off afterwards.

Screen sizes: there is no local iOS Simulator on Windows. Record which device you checked and note that the 320/375/430/768 px widths are covered by `tests/unit/presentation/card-layout.test.ts`. Do not claim a device you did not use.

Stop the dev server when done.

## Step 3 — Close the documentation

Only after Step 2 passes:

1. `docs/implementation-plan.md`
   - Header: `**Status:** Phase 8 complete; MVP released` and bump `**Last updated:**` to today.
   - Section 3: add one bullet describing the Phase 8 polish (gold ring on the selected card only, card-enter motion with Reduce Motion support, category celebration, haptics, accessibility labels and touch targets, per-layer coverage thresholds).
   - Phase 8: check every task. If a task was intentionally not done, leave it unchecked and explain why in the "Met." paragraph. Do not tick a task you did not verify.
   - Add a short **Met.** paragraph with the final test count, suite count, and the per-layer coverage numbers from WP 7.
   - Section 13: change the start-here pointer from Phase 7 to "the MVP is complete; open a new phase plan before adding features".
2. `AGENTS.md`
   - Rewrite **Current state** for Phase 8: the polish features, `expo-haptics` as a dependency, the per-layer coverage thresholds, the current test and suite counts, and that Phase 7 and Phase 8 are complete.
   - Keep the existing Expo, architecture, rules, and TDD sections intact.
3. `docs/game-rules.md` and `docs/level-format.md`
   - Phase 8 must not change rules or level JSON. Verify with `git diff --stat docs/game-rules.md docs/level-format.md src/domain src/infrastructure/levels`.
   - If that diff is empty, change nothing and say so. If it is not empty, document the change instead of reverting it silently.

## Step 4 — Clean up the working tree

Run `git status --short`. Earlier work left stray files such as `helloWorld.txt` and `src/application/use-cases/flush.js`. List every untracked or modified file that is not part of Phase 8 and **ask the user before deleting or reverting anything**. Do not commit unless the user asks.

## Step 5 — Final gate

```bash
npm test
npm run test:coverage
npm run typecheck
npm run lint
npx expo-doctor
npx expo export --platform ios
```

All must pass. Record the test count, suite count, and coverage table in your response. If `expo export` writes a `dist/` folder, leave it untracked and mention it.

## Do not

- Do not add features, refactors, or new tests in this package.
- Do not change level JSON, game rules, or domain code.
- Do not weaken a test or a threshold to pass the gate.
- Do not tick a checklist item you did not observe on the device.
- Do not mark Phase 8 complete if the device check failed. Report the failure instead.
- Do not commit, tag, or push without being asked.

## Done when

- `README.md` is rewritten and every command in it exists.
- The device checklist is complete or its failures are reported.
- `docs/implementation-plan.md` and `AGENTS.md` describe Phase 8 as complete.
- `docs/game-rules.md` and `docs/level-format.md` are verified unchanged.
- All six gate commands pass.
- The final counts and coverage table are in your response.
