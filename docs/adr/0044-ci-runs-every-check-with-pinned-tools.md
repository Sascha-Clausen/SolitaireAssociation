# ADR-0044: CI runs every check, with pinned tools

- **Status:** Amended by ADR-0054
- **Decided:** 2026-12-23, SOL-86
- **Origin:** SOL-86
- **Bounded context:** Delivery workflow

## Context

CI ran fewer checks than `docs/architecture.md` §3 listed, lint skipped tests and scripts, and lint warnings never failed. The preview workflows hand an Expo token to actions and a CLI that could change without a change in the project.

## Decision

- CI fails on any lint warning in `src`, `tests` or `scripts`, on coverage below a threshold, on an Expo Doctor problem and on a failed Android or iOS bundle.
- An outdated Expo patch is reported and does not fail CI.
- Actions are pinned to a commit; the EAS CLI and Expo Doctor to a version.
- Rejected: a blocking version check, because Expo publishes patches at any time and it would fail without a change in the project.

## Consequences

- Fix a lint warning, or switch its rule off in `eslint.config.js` with the reason.
- Updating a pinned tool is a manual change.
- The CI job that bundles the app gets no `EXPO_TOKEN`.

## Rules

- `docs/architecture.md` §3 and §6.
