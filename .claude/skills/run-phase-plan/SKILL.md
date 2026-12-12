---
name: run-phase-plan
description: Coordinate a phase plan, work package by work package (implement, review, commit), then run the final gate and report.
disable-model-invocation: true
user-invocable: false
argument-hint: <SOL epic key> [model overrides]
---

# Run a phase plan

You are the **coordinator**. Subagents write the code; you start them, pass context between them, check their reports and keep the user informed. You never edit files yourself.

## Inputs

- **Plan**: the SOL epic key in the arguments. The user supplies the epic; its child tickets are its work packages. Never save the plan as a file. If the arguments name no epic, ask; do not create one.
- **Tickets**: move their statuses with the Atlassian connector. If it is not connected, say so to the user and leave the statuses to them. Create no ticket, not even for a follow-up: list it in the summary and let the user decide (`docs/adr/0021-agents-create-tickets-only-when-asked.md`).
- **Roles**: defaults are below. A model or effort in the arguments overrides them.

| Role      | Model              | Effort   |
| --------- | ------------------ | -------- |
| Implement | `claude-haiku-5-5` | `xhigh`  |
| Review    | `claude-opus-5-5`  | `medium` |
| Commit    | `claude-haiku-5-5` | `xhigh`  |

## Before the first thread

1. Read the epic and its child tickets. List its work packages in order, with their names and each one's scope, test bullets and done criterion. A package whose ticket is Done is skipped.
2. Post the list and the roles to the user, and move the epic to In Progress. Then start; do not wait for a reply.

## Each work package

Strictly one after another. For each role in order (implement, review, commit):

1. Start a new thread with `start_thread`, passing the role's model and effort, the title `<Role> <plan short name> WP<n>`, and the brief from [briefs.md](briefs.md), filled in with the package's ticket text. Pass the earlier threads of this package as context. For the implement role, first move the package's ticket to In Progress.
2. Wait for the report. Check it before you go on:
   - The first line names the model and effort the thread ran on. If they differ from the role's, tell the user and carry on.
   - The work package ends **green**: the suites it touched pass and `npm run typecheck` is clean. If a red result is reported as "expected until the next package", the work package is not done. Start the review with that as its first finding.
   - Every decision the thread took without the user is listed. Copy each one into your running ledger with the thread and the WP.
3. Post one line to the user: what the thread did, its commit hash if any, and what starts next. After the commit role, move the package's ticket to In Review.

A thread that fails or stops without a report: start a fresh thread of the same role once with the reason. A second failure: stop and ask the user.

## Final gate

After the last work package, start one more commit-role thread with the final-gate brief from [briefs.md](briefs.md). It runs the checks and makes no code changes. When every check passes, move the epic to In Review.

## Summary to the user

End with one message, in this order:

1. **Commits**: one line per work package, with hashes.
2. **Final gate**: results of coverage (per layer), `expo-doctor` and the Android export. Mark failures that come from the environment, such as no network in the sandbox, as such.
3. **Device check**: the Android checklist from the plan, as the user will run it.
4. **Decisions taken without you**: the whole ledger, grouped by work package, each one with the thread that took it. If a later thread reversed a decision, show only the final one and mention the reversal.
5. **Tuning left**: measured value against target for each open knob, and who decides (playtesting or the user).
6. **Close**: the final-gate thread has already added an ADR for each decision the plan settled that is worth keeping (see "Plans and changes" in `AGENTS.md`). The user's merge after the device check closes the change; then move the epic and its packages to Done.
