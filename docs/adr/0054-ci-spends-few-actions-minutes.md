# ADR-0054: CI spends few Actions minutes

- **Status:** Accepted
- **Decided:** 2026-12-24, by Erik
- **Origin:** The pull request that adds this ADR
- **Bounded context:** Delivery workflow

## Context

The repository is private, so its workflows draw on a monthly allowance of 2,000 GitHub Actions minutes. When it runs out, no check and no preview starts. GitHub rounds every job up to a whole minute, and each job installs the packages again. CI ran as three jobs, ran the 500-seed sweeps for changes that cannot affect a level, and repeated everything after each merge.

## Decision

- CI is one job with one package install. The quick checks come first, so a type or lint error ends the run early.
- The sweeps run in a step of their own, only when a pull request changes `src/domain/`, `src/infrastructure/data/`, the word bank repository or `tests/sweeps/`. Every other test runs on every push, with the coverage thresholds.
- CI does not run on a push to master. It can be started by hand on any branch, and then always includes the sweeps.
- The preview cleanup installs no packages. It drops the config plugins from its copy of `app.json`, because the EAS CLI would load them from `node_modules`.
- This amends ADR-0044: CI still runs every check, but the sweeps only when they can change.

## Consequences

- Two pull requests that pass apart can break master together. Run CI by hand on master after merging changes that touch the same code.
- A run stops at its first failing check, so a later failure shows only after the first is fixed.
- When the sweeps start to load another module, add it to `SWEEP_PATHS` in `ci.yml`; `tests/architecture/checks.test.ts` fails until then.
- Do not split CI into parallel jobs for speed without weighing the minutes.

## Rules

- `docs/architecture.md` §3; `docs/generation.md` §6; `AGENTS.md` ("Expo, native code, and EAS").
