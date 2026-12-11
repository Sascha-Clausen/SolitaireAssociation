# Guide 05 (H3): Enforce All 4 Layer Boundaries & Trim `AppServices`

- **Priority:** High (foundational boundary safety for humans and AI coding agents)
- **Complexity:** Medium (~0.5–1 day)
- **Layers:** `application`, `infrastructure`, `presentation`, `app`, `tests/architecture`
- **Dependencies:** None (prerequisite for clean [Guide 06](06-game-screen-and-use-game-split.md))
- **Test commands:** `npm run test:fast`, `npm run test:presentation`

## Problem & Current State

1. **React JSX inside `src/infrastructure/`:** `src/infrastructure/services/services-provider.tsx` implements React `createContext` / `useContext` inside the infrastructure layer.
2. **9 presentation files import `@/infrastructure/` directly:**
   - 8 files (`use-game.ts`, `use-difficulty-picker.ts`, `use-custom-settings.ts`, `use-options.ts`, `use-app-options.ts`, `use-player-settings.ts`, `use-level-select.ts`, `sound-pressable.tsx`) import `useServices` / `useOptionalServices` from `@/infrastructure/services/services-provider`.
   - `src/presentation/board3d/board-3d-view.tsx:12` imports `devToolsEnabled` from `@/infrastructure/services/dev-tools`.
3. **Two competing patterns for invoking application logic from presentation:**
   - `AppServices` (`src/infrastructure/services/composition-root.ts:43-59`) exposes *both* raw ports (`levels`, `games`, `progress`, `customSettings`, `wordBank`, `seedSource`, `clock`) *and* bound use cases (`createSession`, `createGeneratedGame`, `loadCustomSettings`, `createCustomGame`).
   - Hooks bypass `AppServices` methods by calling `readSave(services)` (`use-difficulty-picker.ts:46`, `use-custom-settings.ts:48`), `loadLevelSelect(services)` (`use-level-select.ts:33`), and `services.levels.list()` (`use-game.ts:327`).
4. **Unenforced outer boundaries:** `tests/architecture/` checks only `domain` and `application`, leaving `presentation` and `infrastructure` unguarded.

## Target Design & Implementation Steps

### 1. Define `AppServices` Contract in `src/application/app-services.ts`
Create a pure TypeScript contract containing **only** use-case operations, stores, and feature flags (no raw repository handles):
```ts
export type AppServices = {
  readonly devToolsEnabled: boolean;
  readonly options: OptionsStore;
  readonly playerSettings: PlayerSettingsStore;
  readonly createSession: () => GameSession;
  readonly loadActiveSave: () => Promise<SaveRead>;
  readonly createGeneratedGame: (difficulty: Difficulty) => Promise<CreateGeneratedGameResult>;
  readonly loadCustomSettings: () => Promise<LoadCustomSettingsResult>;
  readonly createCustomGame: (settings: CustomSettings) => Promise<CreateCustomGameResult>;
  readonly loadLevelSelect: () => Promise<LevelSelectData>;
  readonly findNextShippedLevelId: (levelId: string) => Promise<string | null>;
};
```
*(Note: if [Guide 09](09-simplify-persistence-errors.md) runs first, `loadActiveSave` simply returns `Promise<GameSaveV2 | null>`.)*

### 2. Move `ServicesProvider` to `src/presentation/services-context.tsx`
- Move `ServicesContext`, `ServicesProvider`, `useServices`, and `useOptionalServices` out of `src/infrastructure/services/services-provider.tsx` into `src/presentation/services-context.tsx`.
- Require `services: AppServices` as a prop on `ServicesProvider` (no default `createAppServices()` import inside `presentation`!).
- In `src/app/_layout.tsx` (the thin composition shell), instantiate `const services = useMemo(() => createAppServices(), []);` and pass `<ServicesProvider services={services}>`.
- Delete `src/infrastructure/services/services-provider.tsx`.

### 3. Wire All Presentation Hooks Through `AppServices` Only
- Update all 8 presentation files to import `useServices` / `useOptionalServices` from `@/presentation/services-context` (or relative `../services-context`).
- Replace direct application/repo calls:
  - `use-difficulty-picker.ts`: `services.loadActiveSave()` instead of `readSave(services)`.
  - `use-custom-settings.ts`: `services.loadActiveSave()` instead of `readSave(services)`.
  - `use-level-select.ts`: `services.loadLevelSelect()` instead of `loadLevelSelect(services)`.
  - `use-game.ts`: `services.findNextShippedLevelId(levelId)` instead of `services.levels.list()`.
- In `Board3DView`: accept `readonly showFps?: boolean` as a prop (passed from `GameScreen` via `useServices().devToolsEnabled`) instead of importing `devToolsEnabled` from `@/infrastructure/services/dev-tools`.
- Update `tests/support/ui/test-services.tsx` (`makeServices`, `makeWrapper`) and `tests/infrastructure/services/composition-root.test.ts` to match the trimmed `AppServices` contract (if infrastructure tests inspect raw repos, return them on an internal `CompositionRoot` subtype or test repositories directly in `tests/infrastructure/repositories/`).

### 4. Add Architecture Boundary Tests
- **Create `tests/architecture/presentation-dependencies.test.ts`:**
  - Scans `src/presentation/**/*.{ts,tsx}`.
  - Forbids importing `@/infrastructure`, `../infrastructure`, `@react-native-async-storage/*`, and `src/app/*`.
  - Optionally forbids importing `@/application/use-cases/*` and `@/application/persistence` directly from `src/presentation/hooks/` so every hook goes through `useServices()`.
- **Create `tests/architecture/infrastructure-dependencies.test.ts`:**
  - Scans `src/infrastructure/**/*.{ts,tsx}`.
  - Forbids importing `react`, `react-dom`, `react-native`, `expo-router`, `@/presentation`, and `@/app`.

## Files to Create / Modify / Delete

- **Create:** `src/application/app-services.ts`
- **Create:** `src/presentation/services-context.tsx`
- **Create:** `tests/architecture/presentation-dependencies.test.ts`
- **Create:** `tests/architecture/infrastructure-dependencies.test.ts`
- **Delete:** `src/infrastructure/services/services-provider.tsx`
- **Modify:** `src/infrastructure/services/composition-root.ts`
- **Modify:** `src/app/_layout.tsx`
- **Modify:** `src/presentation/hooks/{use-game,use-difficulty-picker,use-custom-settings,use-options,use-app-options,use-player-settings,use-level-select}.ts`
- **Modify:** `src/presentation/components/sound-pressable.tsx`, `src/presentation/board3d/board-3d-view.tsx`, `src/presentation/components/game-view.tsx`, `src/presentation/screens/game-screen.tsx`
- **Modify:** `tests/support/ui/test-services.tsx`, `tests/infrastructure/services/composition-root.test.ts`

## Documentation Updates

- `AGENTS.md` ("Architecture"): Update `ServicesProvider` location (`src/presentation/services-context.tsx`), note `src/infrastructure/` has no React imports, and document that presentation hooks call methods on `useServices()` only.
- `docs/ui.md` §1 ("Boundaries") and §9: Reflect `showFps` prop on `Board3DView` and zero `@/infrastructure` imports in presentation.
- Verify line budgets in `tests/architecture/docs.test.ts`.

## Verification & Acceptance Criteria

- [ ] `grep "@/infrastructure" src/presentation` returns **zero** matches.
- [ ] `grep "from 'react'" src/infrastructure` returns **zero** matches.
- [ ] New architecture tests pass in `npm run test:domain` and `npm run test:application`.
- [ ] `npm test`, `npm run typecheck`, `npm run lint`, and `npm run test:coverage` pass.
