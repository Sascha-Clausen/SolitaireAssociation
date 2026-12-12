---
name: ship-change
description: Plan and ship one change that fits one PR (GUI tweak, option, sound, animation, bug fix). Use when the user asks for such a change, says "plan first", or says go on a plan of that size, or types /ship-change.
argument-hint: <what to change>
---

# Ship one change

For work that fits one PR. A change with three or more work packages runs through `/run-phase-plan` instead. Follow "Plans and changes" in `AGENTS.md`. This skill never creates a ticket; only the user's explicit request does (`docs/adr/0021-agents-create-tickets-only-when-asked.md`). If the change has a SOL ticket, move its status with the Atlassian connector; if the connector is not connected, say so in your reply and leave the status to the user. If the change has no ticket, skip every ticket step below.

## 1. Plan, then stop

1. Read only the doc sections and code the change touches; `docs/ui.md` first for UI work.
2. Write the plan in the change's SOL ticket if the user named one or asked for one; otherwise write it in the conversation. Never write it as a file, and never create a ticket to hold it. The plan holds: goal, files, behaviors (one TDD cycle each), doc changes, Android checks, open choices. At most 30 lines.
3. Put each open choice on a decision card with a recommendation. Wait for the user's go, then move the ticket, if there is one, to In Progress.

## 2. Start from a green master

1. Branch from the latest `origin/master`.
2. Run `npm run test:fast`. If it fails on master, do not fix it quietly on this branch: report the failing tests and the commit that broke them (`git log -3 -- <test file>`), then fix them in a separate first commit with its own message, so another thread doesn't fix them again.
3. Name the branch and commits by topic.

## 3. Build

1. Update the docs first: the rule sections, not a plan file.
2. Run `/tdd-cycle` for each behavior.
3. While working, run only the suite for the touched layer (suite table in `AGENTS.md`).

## 4. Gate and PR

1. Once: `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`. Run `npx expo-doctor` only if `package.json` changed; in a cloud session, report its network checks as "run locally".
2. If the change settles a decision worth keeping, add an ADR under `docs/adr/` (see `docs/adr/README.md`).
3. Merge `origin/master` once more and rerun the touched suites. Files other open PRs often touch: `docs/adr/README.md`, `docs/game-rules.md` §12, `src/presentation/strings.ts`, `options-view-model.ts`.
4. Open the PR. Its body names the SOL ticket, if there is one, and ends with the Android checks: three to five lines, each one action and the expected result. CI runs on the PR. Move the ticket, if there is one, to In Review.
5. The user's merge after the Android check closes the change; then move the ticket, if there is one, to Done. Add no gate commit.
