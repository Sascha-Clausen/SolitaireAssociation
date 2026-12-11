# Guide 12 (L1): Documentation Updates, Dependency Cleanup & Code Hygiene

- **Priority:** Low (fast, low-risk hygiene + locks in Decisions #1 and #4)
- **Complexity:** Low (~0.5 day)
- **Layers:** `docs`, `package.json` / `app.json`, `domain`, `presentation`
- **Dependencies:** None
- **Test commands:** `npm run test:domain`, `npm run test:presentation`, `npx expo-doctor`

## Problem & Current State

1. **Documentation gaps & drift:**
   - **Decision #1 (Player settings UI for release):** Both player settings (`soundEnabled` and `boardStyle`) currently live inside the development-only `OptionsScreen` (`src/app/options.tsx` redirects to `/` when `!devToolsEnabled()`). The app is not released yet; a dedicated player options screen will be designed once release-ready. This needs to be documented explicitly in `docs/architecture.md` ("Open items").
   - **Stale VoiceOver open item (`docs/architecture.md` §3):** Claims *"VoiceOver on iOS does not announce move feedback. The feedback banner and move counter use Android-only live regions."* In reality, `FeedbackBanner`, `CategoryCelebration`, and `GameScreen` already use `useAnnouncement` (`AccessibilityInfo.announceForAccessibility`, documented in `docs/ui.md` §3); only the move counter lacks explicit iOS announcements.
   - **3D tall-column zoom-out risk:** `board-layout.ts` + `frameBoard` fit the entire unscrolled board into the viewport, which can shrink legibility on tall Hard columns (12–15 cards). Should be recorded under `docs/architecture.md` §5 ("Live risks").
2. **Unused Expo template dependencies (`package.json`):**
   - **Decision #4:** 8 packages from `create-expo-app` are never imported anywhere in `src/`: `@expo/ui`, `expo-device`, `expo-font`, `expo-glass-effect`, `expo-image`, `expo-symbols`, `expo-system-ui`, `expo-web-browser`.
   - Keep `expo-gl`, `three`, and `@types/three` (actively used by `src/presentation/board3d/`).
   - Keep `expo-constants`, `expo-linking`, `expo-splash-screen`, `expo-status-bar`, `expo-updates`, `react-native-screens`, `react-native-safe-area-context` (used by `app.json` plugins, `expo-router`, or EAS updates).
3. **Minor type & comment debt:**
   - `CardSource` (`src/domain/models/game-action.ts:28-34`) duplicates `AccessibleCardSource` (`src/domain/rules/accessibility.ts:9-15`).
   - `SelectGameViewOptions.selectedCardId` (`src/presentation/selectors/game-view-model.ts:99-100`) has a stale `Phase 7 compatibility` comment and legacy fallback.
   - `src/domain/generation/word-bank.ts:27` contains a stale `Phase 12` comment.

## Target Design & Implementation Steps

### 1. Documentation Updates (Respect `tests/architecture/docs.test.ts` Line Budgets!)
- **`docs/architecture.md` (budget: 100 lines):**
  - Under `### Open items` (§3):
    - Add: **Player options screen for release builds:** `Sound` and `Board` (`playerSettings`) currently live in the development-only `OptionsScreen` (`docs/game-rules.md` §12.4) because the app is only used in development/preview builds today; design and expose a release user options screen before shipping a store build.
    - Update the VoiceOver open item to accurately state: *Move counter changes on iOS are not announced through VoiceOver (feedback hints and category celebrations already announce via `useAnnouncement`).*
  - Under `## 5. Live risks`:
    - Add one table row for **3D board legibility on tall columns** (`frameBoard` zooms out unscrolled columns; Classic board remains the fallback via `Board` setting).
- **`docs/game-rules.md` §12.4 (budget: 650 lines):**
  - Confirm line 583 clearly notes that both player settings (`Sound` and `Board`) currently sit in the development-only Options screen until the release user options screen is designed (avoid adding "as built" dates or phase numbers per `AGENTS.md`).

### 2. Remove Unused Expo Template Dependencies
- Remove from `package.json`:
  - `@expo/ui`
  - `expo-device`
  - `expo-font`
  - `expo-glass-effect`
  - `expo-image`
  - `expo-symbols`
  - `expo-system-ui`
  - `expo-web-browser`
- Run `npm install` (to update `package-lock.json`), then run `npx expo-doctor` and `npx expo export --platform android` to verify no peer dependency or bundler regression.
- **Minor Verification Point (Web packages & `app.json`):**
  - Confirm whether `npm run web` is ever used. If not, also check whether `react-dom`, `react-native-web`, `"web": { "output": "server" }`, and `"asyncRoutes": { "web": true }` in `app.json` can be removed cleanly without breaking `npx expo-doctor` or `expo-router` type generation. If `expo-router` or `expo-doctor` expects them, keep them.

### 3. Minor Type & Comment Cleanup
- Deduplicate `CardSource` / `AccessibleCardSource`: export `CardSource` from `src/domain/models/game-action.ts` (or `rules/accessibility.ts`) and reuse it in the other file.
- Remove stale `Phase 12` comment in `src/domain/generation/word-bank.ts:27`.
- Audit `tests/presentation/` for any test still passing `selectedCardId` to `selectGameViewModel`; migrate those calls to `selection` and remove the deprecated `selectedCardId` option and `Phase 7 compatibility` comment from `src/presentation/selectors/game-view-model.ts`.

## Files to Modify

- `docs/architecture.md`
- `docs/game-rules.md` (§12.4, if tightening wording)
- `package.json` & `package-lock.json`
- `app.json` (only if web server output is confirmed unused and `expo-doctor` passes)
- `src/domain/models/game-action.ts` & `src/domain/rules/accessibility.ts`
- `src/domain/generation/word-bank.ts`
- `src/presentation/selectors/game-view-model.ts` (+ any test calling `selectedCardId`)

## Verification & Acceptance Criteria

- [ ] `npx jest tests/architecture/docs.test.ts` passes (all doc line budgets, links, and `§` references valid).
- [ ] `npx expo-doctor` reports zero issues.
- [ ] `npx expo export --platform android` succeeds cleanly.
- [ ] `npm test`, `npm run typecheck`, `npm run lint` pass.
- [ ] **Android Expo Go check:** Launch app from fresh Metro start (`npx expo start -c`); verify home picker, Classic board, 3D board, sound playback, haptics, Custom, and Options all run with no missing native module errors.
