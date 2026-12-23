# ADR-0052: Each difficulty picks its level its own way

- **Status:** Accepted
- **Decided:** 2026-12-23, by Erik
- **Origin:** The pull request that retunes Easy, Medium and Hard
- **Bounded context:** Level generation (selection)

## Context

Erik set a goal per difficulty: Easy is casual play, Medium needs a strategy and can be lost, and Hard fails with a wrong strategy. Simulated players showed that Medium and Hard missed it. Selection was a main cause: it ranked levels the near-random solver had solved above the others (ADR-0006), so on Hard it preferred the levels that play without a plan can win.

## Decision

- `MODE_SELECTION` sets the selection per mode. Easy plays the first level made. Medium and Hard rank unsolved candidates first. Custom keeps them last.
- An unsolved candidate is still solvable: its witness replays within the budget (ADR-0004).
- The **Unsolved levels rank** option gets the choice **By difficulty**, its default. First and Last still apply to every mode.
- The option's stored field is `unsolvedRanking`, not `unsolvedRank`. The saved entry holds every option, so an earlier entry carries the old default even when the player never touched the row, and it would switch the presets off. The old field is ignored.
- The knobs move the same way: a lower draw chance on Medium and Hard, less slack and exactly one recycle on Hard, and a smaller draw pile on Easy. A low draw chance costs a player without a plan far more than one with a plan.

## Consequences

- Do not go back to one unsolved rank for all modes. Measure a change with players of different skill, not only with the solver: a good setting lowers the win rate of play without a plan and keeps that of a planner high.
- A slow phone compares fewer candidates before the time limit, so its Medium and Hard levels can be a little easier.
- This amends ADR-0006. The solver, the ranking inside each group and the time limits stand.

## Rules

`docs/generation.md` §2 and §4.2; `docs/level-format.md` §9.2 and §9.3; `docs/game-rules.md` §12.4.
