---
name: run-phase-plan
description: Coordinate a phase plan in project threads, work package by work package (implement, review, commit), then run the final gate and report.
disable-model-invocation: true
argument-hint: <docs/…-plan.md> [model overrides]
---

# Run a phase plan

You are the **coordinator**. Threads write the code; you start them, pass context between them, check their reports and keep the user informed. You never edit files yourself.

## Inputs

- **Plan**: the path in the arguments, or the one `docs/*-plan.md` file. If there are several and none is named, ask.
- **Roles**: defaults are below. A model or effort in the arguments overrides them.

| Role      | Model               | Effort   |
| --------- | ------------------- | -------- |
| Implement | `claude-haiku-5-5`  | `xhigh`  |
| Review    | `claude-opus-5-5`   | `medium`   |
| Commit    | `claude-sonnet-5-5` | `medium` |

- **Checkout mode** decides who commits. Settle it once, before the first thread:
  - **Shared**: threads run on this machine in one checkout. Implement and review leave their changes uncommitted, and the commit thread commits them. Nothing is pushed.
  - **Separate**: each thread gets its own clone, as in cloud threads. Uncommitted work would be lost, so implement and review each commit and push to the branch. Skip the commit thread; the reviewer's commit closes the work package. Tell the user once that this mode drops the commit thread.

## Before the first thread

1. Read the plan. List its work packages in order, with their names and each one's scope, test bullets and done criterion. A package marked done is skipped.
2. Post the list, the branch, the checkout mode and the roles to the user. Then start; do not wait for a reply.

## Each work package

Strictly one after another. For each role in order (implement, review, commit):

1. End the remote control of the previous thread (`stop_remote_control`) **before** you start the next one. Otherwise the new work is routed into the old thread.
2. Start a new thread with `start_thread`, passing the role's model and effort, the title `<Role> <plan short name> WP<n>`, and the brief from [briefs.md](briefs.md), filled in. Pass the earlier threads of this package as context.
3. Wait for the report. Check it before you go on:
   - The first line names the model and effort the thread ran on. If they differ from the role's, tell the user and carry on.
   - The work package ends **green**: the suites it touched pass and `npm run typecheck` is clean. If a red result is reported as "expected until the next package", the work package is not done. Start the review with that as its first finding.
   - Every decision the thread took without the user is listed. Copy each one into your running ledger with the thread and the WP.
4. Post one line to the user: what the thread did, its commit hash if any, and what starts next.

A thread that fails or stops without a report: start a fresh thread of the same role once with the reason. A second failure: stop and ask the user.

## Final gate

After the last work package, start one more commit-role thread with the final-gate brief from [briefs.md](briefs.md). It runs the checks and makes no code changes.

## Summary to the user

End with one message, in this order:

1. **Commits**: one line per work package, with hashes.
2. **Final gate**: results of coverage (per layer), `expo-doctor` and the iOS export. Mark failures that come from the environment, such as no network in the sandbox, as such.
3. **Device check**: the iPhone checklist from the plan, as the user will run it. The phase stays open until it passes.
4. **Decisions taken without you**: the whole ledger, grouped by work package, each one with the thread that took it. If a later thread reversed a decision, show only the final one and mention the reversal.
5. **Tuning left**: measured value against target for each open knob, and who decides (playtesting or the user).
6. **After the device check passes**: delete the plan, add a row to `docs/history.md`, and update the Status section in `AGENTS.md`. The phase gate does these steps; no thread does them early.
