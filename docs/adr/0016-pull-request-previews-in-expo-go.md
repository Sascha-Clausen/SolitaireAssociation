# ADR-0016: Each pull request is previewed in Expo Go as an EAS Update

- **Status:** Superseded by ADR-0020
- **Decided:** 2026-12-11, by Erik (the Android previews plan)
- **Origin:** PR #51
- **Bounded context:** Delivery workflow

## Context

Erik tests every change on an Android phone in Expo Go (ADR-0013) before he merges it. A native build for each pull request would use up the free plan's few Android builds a month and take much longer than an update. Expo Go loads an EAS Update only when the update's runtime matches its SDK and the project belongs to the account that Expo Go is signed in to.

## Decision

- Each push to a pull request publishes an Android EAS Update to the branch `pr-<number>` (`.github/workflows/preview.yml`), with `--environment preview` and the development tools on (ADR-0015). No native build runs.
- `runtimeVersion` uses the `sdkVersion` policy, so an update's runtime is `exposdk:<SDK version>`, the runtime that Expo Go of that SDK loads.
- The workflow comments on the pull request with a QR code, an **Open in Expo Go** link to Expo's preview page, and the `exp://` link to paste. GitHub keeps only web links tappable.
- When the pull request closes, `.github/workflows/preview-cleanup.yml` deletes the branch `pr-<number>` and its updates.
- Both workflows log in with the `EXPO_TOKEN` repository secret, an access token of the `r4v3r-apps` account that owns the project.

## Consequences

- Keep the `sdkVersion` runtime policy while previews run in Expo Go. A policy such as `appVersion` or `fingerprint` gives a runtime that Expo Go cannot load.
- A library with native code that Expo Go lacks breaks the previews. It needs a development build first (ADR-0013).
- Name a preview branch only from the pull request number. Do not use `--auto`, and do not put pull request text into a workflow command.
- Do not publish a preview to a channel that a store build reads.
- The token stays in GitHub secrets and the cloud environment, never in a file, a commit or a chat.

## Rules

- `AGENTS.md` ("Expo, native code, and EAS"); `docs/architecture.md` §5 and §6.
