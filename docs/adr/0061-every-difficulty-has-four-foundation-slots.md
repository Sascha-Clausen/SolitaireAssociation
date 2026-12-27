# ADR-0061: Every difficulty has four foundation slots

- **Status:** Accepted
- **Decided:** 2026-12-27, by Erik
- **Origin:** The pull request that retunes Easy, Medium and Hard
- **Bounded context:** Level generation

## Context

Every difficulty had three foundation slots, and Hard had six tableau columns to Medium's five. Erik chose a new board layout for the three difficulties.

## Decision

- Easy, Medium and Hard have four foundation slots.
- Easy has four tableau columns; Medium and Hard have five.
- Medium and Hard differ in their other knobs, not in the board: slack, draw chance, mixing, locks, recycles, the word rating limit.

## Consequences

- A fourth slot makes every level easier, most of all for play without a plan. Compensate with the other knobs, and measure with players of different skill (ADR-0052).
- The board no longer tells Medium and Hard apart at a glance.
- A Custom game still sets its own columns and slots, and starts with three slots.

## Rules

`docs/level-format.md` §9.1 and §9.2; `docs/game-rules.md` §3.1 and §3.4; `docs/generation.md` §2.
