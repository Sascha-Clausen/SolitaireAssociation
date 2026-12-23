# ADR-0020: Android previews publish on every commit; iOS previews publish on demand

- **Status:** Amended by ADR-0040
- **Decided:** 2026-12-12, by Erik (SOL-38)
- **Origin:** PR #75 (SOL-38)
- **Bounded context:** Delivery workflow

## Context

ADR-0016 published an Android EAS Update for each pull request push only, so nothing appeared in Expo Go on an iPhone, and master had no preview. Erik tests on Android for every change and wants iOS only when he asks for it. An EAS Update is a JavaScript bundle per platform; Expo Go of the matching SDK loads it with no native build, when the update's runtime matches its SDK and the project belongs to the account Expo Go is signed in to.

## Decision

- Each push to a pull request publishes an Android update to the EAS branch `pr-<number>` (`.github/workflows/preview.yml`) and comments its QR code and Expo Go links.
- Each push to master publishes an Android update to the EAS branch `master` (`.github/workflows/preview-master-and-on-demand.yml`); the links are in the run's summary.
- iOS publishes on demand: run that workflow by hand on master or on an open pull request's branch, with the platform `ios` (the default), `android` or `all`. A pull request's branch publishes to `pr-<number>` and comments the links on the pull request; master publishes to `master`.
- Each publish is its own update group, so an Android and an iOS publish have different links and QR codes.
- Every preview uses `--environment preview` and the development tools on (ADR-0015). No native build runs.
- `runtimeVersion` uses the `sdkVersion` policy, so an update's runtime is `exposdk:<SDK version>`, the runtime that Expo Go of that SDK loads.
- When a pull request closes, `.github/workflows/preview-cleanup.yml` deletes `pr-<number>` and its updates, iOS ones included.
- The workflows log in with the `EXPO_TOKEN` repository secret, an access token of the `r4v3r-apps` account that owns the project.
- `app.json` names the iOS bundle identifier `com.r4v3rapps.solitaireassociation`, the same as the Android package.

## Consequences

- Keep the `sdkVersion` runtime policy while previews run in Expo Go.
- A library with native code that Expo Go lacks breaks the previews. It needs a development build first (ADR-0013).
- An iPhone opens a preview only with an Expo Go that supports the project's SDK and is signed in to `r4v3r-apps`.
- Name a preview branch only `master` or `pr-<number>`, the number looked up from the pull request. Do not use `--auto`, and do not put pull request text into a workflow command.
- Do not publish a preview to a channel that a store build reads.
- The token stays in GitHub secrets and the cloud environment, never in a file, a commit or a chat.

## Rules

- `AGENTS.md` ("Expo, native code, and EAS"); `docs/architecture.md` §5 and §6.
