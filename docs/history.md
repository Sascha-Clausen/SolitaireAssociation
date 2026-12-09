# Delivery History

**Last updated:** 2026-12-09

One row per completed phase. Detail lives in git history: `git log --grep "Phase 9"`. Open items live in `docs/architecture.md`.

| Phase | Delivered | Notes |
|---|---|---|
| 1 — Tooling | Jest + `jest-expo`, ESLint, Prettier, npm scripts, folder skeleton, smoke test | App opened in Expo Go. |
| 2 — Domain model | Branded IDs, cards, categories, foundation slots, `LevelDefinition`, `GameState`, validators, initializer, architecture test | Structured validation issues; no gameplay yet. |
| 3 — Engine | Accessibility, tableau and stack movement, draw/waste/recycle, foundation activation and assignment, move budget, status precedence, reducer | A scripted level reaches `LEVEL_COMPLETED` in Jest; property and deep-freeze tests. |
| 4 — Application | `GameSession`, repository ports, load/restart/grant/apply use cases, in-memory fakes | Applied actions saved, rejected actions not; corrupt saves fall back. |
| 5 — Infrastructure | `JsonLevelRepository`, three shipped levels, AsyncStorage repositories with versioned envelopes, composition root | Every shipped level validates and has a scripted solution. |
| 6 — UI foundation | Stack navigation, felt theme, board components, view-model selectors, component tests | Responsive card sizing; no game rules in components. |
| 7 — Interaction | `useGame`, tap-to-select and tap-to-destination, autosave and resume | Full-game component test; device checklist passed in Expo Go. |
| 8 — Polish and QA | Selection ring, enter and celebration animations, haptics, accessibility, coverage thresholds | MVP released. Wider screen-size check deferred to the first release build. |
| 9 — Drag-and-drop | Gesture stack, drop-zone hit-testing, drag runtime, Phase 9 component tests | Taps unchanged and still the accessible path; device check passed 2026-12-03. |
| 10 — Level generation | Quick play, seeded generator, word bank, reverse construction, replay proof, save envelope version 2, difficulty picker | Shipped levels, level select and progress became dormant; device check passed 2026-12-04. |
| 11 — Fixed tableau layout | Staircase deal, 5 words per category, 5/7/9 categories, exact draw pile, `GENERATOR_VERSION` 2 | Automated gate green; iPhone device check passed (recorded 2026-12-05). |
| 12 — Level layout | 4/5/6 columns, 3 to 9 words per category, categories added until the draw pile holds at least 50 cards, category avoidance inside the generator, Easy mixing target 45%, column counts on the difficulty screen, `GENERATOR_VERSION` 5 | Three PRs (#19 to #21); iPhone device check passed 2026-12-06. |
| 13 — Category cap | A face-up category card caps its column: words join a category only in a foundation slot, a capped run moves whole to an empty column, a matching word run or a free slot; invariant 16; cap hint and How to play | One PR (#29); seed output unchanged, `GENERATOR_VERSION` stays 5; iPhone device check passed 2026-12-07. |
| 14 — Custom generator | Development-only Custom mode: ten settings with − / + steppers, saved in their own versioned entry; `firstColumnFaceDown` and `minSolutionLength` config fields, solution-length check, `gen-custom-<seed>` IDs restored only from their save, a 1-second search on a `performance.now` clock with a most-missed-check timeout message | One PR (#32); preset output unchanged, `GENERATOR_VERSION` stays 5; iPhone device check passed 2026-12-07. |
| 15 — Solver-based level selection | Each request generates up to 10 candidate levels and solves each with a progress-only random solver (matching assignment first, otherwise a random activation, draw or recycle) that forks at choice points into up to 10 branches; dead end = a full draw/waste pass without progress; the winner has the highest fewest-solved-moves relative to the lower bound, then the most dead ends, unsolved last (`UNSOLVED_RANK`); knobs in `selection-config.ts`; Custom search 5 seconds; `measure:selection` and a selection sweep | Two PRs (#33 plan, then the phase); seed output unchanged, `GENERATOR_VERSION` stays 5; iPhone device check passed 2026-12-09. |
| 16 — Word count on category cards | Every face-up category card shows the gold `current / total` pill of the foundation slots (shared `WordCountBadge`): the words of its own category directly below it in a tableau column, 0 on the waste pile; none on covered waste cards or face-down cards; VoiceOver reads the count | Presentation only (`CardViewModel.wordCount`); no engine, generator or save change. |
| 17 — Undo | Undo takes back the last card movement from an in-memory snapshot stack in `GameSession` (depth 50, cleared by restart and load); incorrect associations and grants are skipped and stay spent; the counter is computed from the current value; `UNDO_MODE` in the composition root picks `charge` (shipped: the undone move stays spent, no undo out of moves) or `refund` (+1, Undo first on the out-of-moves overlay); `GameActionBar` under the board, disabled during a drag; "Move undone." hint | One PR (#39); no engine, generator or save change; iPhone device check passed 2026-12-09. |

The plan for a phase is deleted at its gate. Its design rationale moved into `docs/game-rules.md`, `docs/level-format.md` or `docs/generation.md`; its outcome is the row above.
