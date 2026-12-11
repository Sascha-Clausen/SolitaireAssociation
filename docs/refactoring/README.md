# Architecture Modernization Roadmap

This folder holds the prioritized refactoring roadmap for **Solitaire Associations**, split into one high-level index (this file) and twelve focused implementation guides so each PR can be executed within a small AI or human context window.

## Locked Decisions

These product and engineering decisions govern the guides below:

1. **Player settings UI (Sound & Board):** The app is not released yet and is currently used only in developer/preview builds. Both player settings (`soundEnabled`, `boardStyle`) stay in the development-only `OptionsScreen` for now; a dedicated user options screen will be designed once the app approaches release. Record this explicitly in `docs/architecture.md` (see [Guide 12](12-docs-and-dependency-hygiene.md)).
2. **Custom `drawPileMin` minimum:** Raise `CUSTOM_SETTING_RANGES.drawPileMin.min` from `0` to `5` so custom settings align with `validateLevelDefinition` (see [Guide 01](01-custom-draw-pile-min.md)).
3. **Non-fatal persistence failures:** Log through `SessionLogger.warn` (`console.warn`) only; drop the unused `PersistenceFailure[]` return plumbing across `src/application/` (see [Guide 09](09-simplify-persistence-errors.md)).
4. **Unused Expo template dependencies:** Remove unused template packages from `package.json` while keeping `expo-gl`, `three`, and `@types/three` used by the 3D board (see [Guide 12](12-docs-and-dependency-hygiene.md)).

## Prioritized Modernizations

| ID | Priority | Modernization | Target Layer(s) | Complexity | Depends On | Guide |
|---|---|---|---|---|---|---|
| **C1** | Critical | Align `drawPileMin` minimum to `5` | Domain, Docs | Trivial | — | [01-custom-draw-pile-min.md](01-custom-draw-pile-min.md) |
| **C2** | Critical | Harden `Board3DView` lifecycle & GPU scoping | Presentation (`board3d`) | Medium | — | [02-board3d-lifecycle-and-gpu.md](02-board3d-lifecycle-and-gpu.md) |
| **H1** | High | Share OS Reduce Motion & Screen Reader stores | Presentation (`hooks`) | Low | — | [03-shared-accessibility-stores.md](03-shared-accessibility-stores.md) |
| **H2** | High | Move rejection classification to domain (`isRuleRejection`) | Domain, Presentation | Low | — | [04-domain-rejection-classification.md](04-domain-rejection-classification.md) |
| **H3** | High | Enforce all 4 layer boundaries & trim `AppServices` | Application, Infra, Presentation, Arch Tests | Medium | — | [05-layer-boundaries-and-app-services.md](05-layer-boundaries-and-app-services.md) |
| **H4** | High | Decompose `useGame`, unify `GameView` chrome, move modals to `GameScreen` | Presentation | Medium | H2, H3 | [06-game-screen-and-use-game-split.md](06-game-screen-and-use-game-split.md) |
| **M1** | Medium | Cache validated word bank & fix drag stub / `useDropZone` deps | Infra, Presentation (`drag`) | Trivial | — | [07-word-bank-cache-and-drag-fixes.md](07-word-bank-cache-and-drag-fixes.md) |
| **M2** | Medium | Split 985-LOC `board-scene.ts` into cohesive 3D modules | Presentation (`board3d`) | Medium | C2 | [08-split-board3d-scene.md](08-split-board3d-scene.md) |
| **M3** | Medium | Remove dead `PersistenceFailure[]` plumbing (keep `console.warn`) | Application | Low–Medium | — | [09-simplify-persistence-errors.md](09-simplify-persistence-errors.md) |
| **M4** | Medium | Unify candidate search & `AsyncStorage` envelope repository factory | Application, Infra | Medium | M3 (recommended) | [10-unify-search-and-repositories.md](10-unify-search-and-repositories.md) |
| **M5** | Medium | Modularize `level-validator.ts` & `game-state-validator.ts` | Domain | Medium | C1 | [11-modularize-domain-validators.md](11-modularize-domain-validators.md) |
| **L1** | Low | Documentation updates, unused dependency removal & code hygiene | Docs, Config, Domain, Presentation | Low | — | [12-docs-and-dependency-hygiene.md](12-docs-and-dependency-hygiene.md) |

## Dependency Graph & Recommended PR Waves

```mermaid
flowchart LR
    subgraph wave1 [Wave 1: Quick Wins and Correctness]
        C1[C1 drawPileMin = 5]
        H1[H1 Accessibility Stores]
        H2[H2 isRuleRejection]
        M1[M1 WordBank Cache and Drag Fixes]
        L1[L1 Docs and Deps Hygiene]
    end

    subgraph wave2 [Wave 2: 3D Stability and Boundaries]
        C2[C2 Board3D Lifecycle and GPU]
        H3[H3 Layer Boundaries and AppServices]
        M3[M3 Simplify Persistence Errors]
    end

    subgraph wave3 [Wave 3: Structural Decomposition]
        H4[H4 Split useGame and Unify GameView]
        M2[M2 Split board-scene.ts]
        M4[M4 Unify Search and Repos]
        M5[M5 Modularize Validators]
    end

    H2 --> H4
    H3 --> H4
    C2 --> M2
    M3 -.-> M4
    C1 --> M5
```

Recommended execution order:
- **Wave 1** (independent, low-risk, fast PRs): `C1`, `L1`, `H1`, `H2`, `M1`.
- **Wave 2** (core stability & boundary guards): `C2`, `H3`, `M3`.
- **Wave 3** (larger structural cleanups protected by Wave 2 tests): `H4`, `M2`, `M4`, `M5`.

## Workflow & Quality Gates (Every PR)

Follow `AGENTS.md` for every modernization PR:

1. **Docs first:** If behavior, config ranges, architecture boundaries, or UI structure changes, update the rule doc(s) listed in the guide *before* writing tests and code.
2. **TDD cycle:** Use `/tdd-cycle` (or red-green-refactor with `node scripts/tdd-gate.mjs`) for behavior changes; refactor-only guides may run refactor-only mode while keeping existing tests green.
3. **Scoped suites while iterating:** Run the guide's layer suite (`test:domain`, `test:application`, `test:infrastructure`, `test:presentation`, `test:components`, `test:fast`).
4. **End-of-PR gates:**
   - `npm test`
   - `npm run typecheck`
   - `npm run lint`
   - `npm run test:coverage` (respect per-layer thresholds: domain 95, application 90, infrastructure 85, presentation 80, global 85)
   - `npx expo-doctor` (required for `L1` dependency changes; recommended before merge)
   - `tests/architecture/docs.test.ts` stays green (watch line budgets in `docs.test.ts` when editing rule docs; never add `*-plan.md` files).
5. **Android Expo Go checks:** Include the guide's physical Android device checklist in the PR body for any UI, 3D, persistence, or dependency change.

## Minor Verification Points to Confirm During Execution

1. **Web packages & server output (`L1`):** Confirm whether `npm run web` is ever used before deciding whether to keep or remove `react-dom`, `react-native-web`, and `"web": { "output": "server" }` / `"asyncRoutes": { "web": true }` in `app.json` (`ADR-0013` scopes the MVP to offline Android Expo Go).
2. **3D idle-sleep vs. dev FPS counter (`C2`):** Pausing `requestAnimationFrame` on `AppState !== 'active'` is unconditionally safe. When adding idle sleep (`scene.isIdle()`), decide whether to keep the loop ticking continuously when `showFps` is true (so the dev FPS badge continues updating) or display an idle state / wake on interaction.
3. **3D tall-column legibility (`L1` / `M2`):** Verify on the physical Android phone how a 6-column Hard board with a tall column (12–15 cards) reads under `frameBoard`'s camera zoom-out, and keep it tracked in `docs/architecture.md` §5 ("Live risks").
