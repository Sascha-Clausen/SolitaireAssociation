# ADR-0020: Each pull request preview is published for Android and iOS

- **Status:** Accepted
- **Decided:** 2026-12-12, by Erik (the iOS preview request, SOL-38)
- **Origin:** PR #75 (SOL-38)
- **Bounded context:** Delivery workflow

## Context

ADR-0016 published each pull request preview as an Android EAS Update only, so the preview did not appear in Expo Go on an iPhone. Erik wants to open the same previews on iOS. An EAS Update is a JavaScript bundle per platform; Expo Go of the matching SDK loads it on either platform, with no native build. Expo Go loads an update only when the update's runtime matches its SDK and the project belongs to the account that Expo Go is signed in to.

## Decision

- Each push to a pull request publishes one EAS Update group with an Android and an iOS update (`--platform all`) to the branch `pr-<number>` (`.github/workflows/preview.yml`), with `--environment preview` and the development tools on (ADR-0015). No native build runs.
- `runtimeVersion` uses the `sdkVersion` policy, so an update's runtime is `exposdk:<SDK version>`, the runtime that Expo Go of that SDK loads on both platforms.
- The workflow comments on the pull request with a QR code, an **Open in Expo Go** link to Expo's preview page, and the `exp://` link to paste. The same links open the matching platform's update.
- When the pull request closes, `.github/workflows/preview-cleanup.yml` deletes the branch `pr-<number>` and its updates.
- Both workflows log in with the `EXPO_TOKEN` repository secret, an access token of the `r4v3r-apps` account that owns the project.
- `app.json` names the iOS bundle identifier `com.r4v3rapps.solitaireassociation`, the same as the Android package.

## Consequences

- Keep the `sdkVersion` runtime policy while previews run in Expo Go. A policy such as `appVersion` or `fingerprint` gives a runtime that Expo Go cannot load.
- A library with native code that Expo Go lacks on either platform breaks the previews. It needs a development build first (ADR-0013).
- An iPhone opens a preview only with an Expo Go that supports the project's SDK and is signed in to `r4v3r-apps`. When the App Store Expo Go lags a new SDK, `eas go` installs a matching Expo Go through TestFlight; it needs an Apple Developer Program membership.
- Name a preview branch only from the pull request number. Do not use `--auto`, and do not put pull request text into a workflow command.
- Do not publish a preview to a channel that a store build reads.
- The token stays in GitHub secrets and the cloud environment, never in a file, a commit or a chat.

## Rules

- `AGENTS.md` ("Expo, native code, and EAS"); `docs/architecture.md` §5 and §6.
