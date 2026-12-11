# Android previews for every pull request (plan)

**Status:** Draft for Erik's approval (2026-12-11). Not started.

**Goal:** Every pull request gets a comment with a QR code. Erik scans it on his Android phone and plays that PR's version of the game, with no cable, no local dev server and no manual build. The comment updates itself on every push. Nothing changes for players: no game rule, save, domain or generator change.

## Options

| | A. EAS Update in Expo Go (recommended) | B. Preview APK per PR | C. Development build + EAS Update |
|---|---|---|---|
| What happens per push | CI publishes the JS bundle to an EAS Update branch `pr-<n>` and comments a QR code | CI builds a full APK on EAS and comments the install link | CI publishes an update; it builds a new dev client only when native code changed (fingerprint) |
| What Erik installs | Nothing new: Expo Go, already used | A new APK per push | One dev client APK, again after a native change |
| EAS builds used | 0 | 1 per push (free plan: 15 Android a month) | 1 per native change |
| Time to test | about 2 to 3 minutes | 15 to 45 minutes (free builds wait in the low-priority queue) | 2 to 3 minutes; a build when native code changed |
| Limits | Only Expo Go's native modules, as today | None | None |
| New dependencies | `expo-updates` | none | `expo-updates`, `expo-dev-client`, a fingerprint step |

**Why A:** the project already runs in Expo Go only (`AGENTS.md`), so A costs no builds, adds no install step and matches how Erik tests today. B runs out of free builds after about 15 pushes a month. C is the upgrade path for the day the app needs a native module Expo Go lacks; Expo's own fingerprint action is still marked "not yet ready for use", and the EAS Workflows version spends the free plan's 60 CI minutes.

**Facts this rests on (checked 2026-12-11):**

- Expo free plan: 15 Android and 15 iOS builds a month, low-priority queue, 45-minute timeout; EAS Update 1,000 monthly active users and 100 GiB bandwidth; 60 Workflows minutes. No overage on the free plan ([expo.dev/pricing](https://expo.dev/pricing)).
- Since 12 May 2026, Expo Go loads an EAS Update only for a project owned by the signed-in account or one of its organizations ([changelog](https://expo.dev/changelog/expo-go-loading-changes-may-2026)). Erik signs in to Expo Go with the account that owns `r4v3r-apps`.
- `expo/expo-github-action/preview@v8` publishes the update and keeps one PR comment with a QR code; `qr-target: expo-go` makes the code open in Expo Go ([EAS Update with GitHub Actions](https://docs.expo.dev/eas-update/github-actions/)).

## The catch: development screens

An EAS Update is a release bundle, so `__DEV__` is false. Today that hides Custom and Options (`src/app/custom.tsx`, `src/app/options.tsx`, the Custom button in `src/app/index.tsx`) and turns off saving options (`composition-root.ts`). Erik tests those on the phone, so the preview bundle needs them back. The same holds for B and C (C only for the bundle from an update).

Fix: one build-time switch, `EXPO_PUBLIC_DEV_TOOLS=1`, set only by the preview workflow. A single function `devToolsEnabled()` returns `__DEV__ || process.env.EXPO_PUBLIC_DEV_TOOLS === '1'`, and the four places above call it instead of reading `__DEV__`. A store build never sets the variable, so players still get the defaults.

## Work packages

### WP1 — EAS Update setup and a hand-made first preview (spike)

- `npx expo install expo-updates`, then `npx eas-cli@latest update:configure`: adds `updates.url` and `runtimeVersion` to `app.json` and channels to `eas.json`. Read the SDK 58 docs first (`AGENTS.md`, "Expo has changed").
- Publish once by hand: `npx eas-cli@latest update --branch spike --platform android --message spike`. Erik opens it in Expo Go.
- **Done when** the spike update runs on Erik's phone in Expo Go. If Expo Go refuses it (runtime version or ownership), stop and come back with option C; do not start WP2.
- Tests: none (config only). `npx expo-doctor`, typecheck and `npm test` stay green.

### WP2 — Development screens in preview bundles (TDD)

- `devToolsEnabled()` in `src/infrastructure/services/dev-tools.ts` (presentation may import infrastructure).
- Replace `__DEV__` in `custom.tsx`, `options.tsx`, `index.tsx` and the `persistOptions` default in `composition-root.ts`.
- Tests: `devToolsEnabled()` is true with the variable set, false without it outside dev; the routes show Custom and Options when it is true (`test:infrastructure`, `test:presentation`).

### WP3 — Preview workflow

`.github/workflows/preview.yml`, on `pull_request` (opened, synchronize, reopened), skipped for draft PRs:

- `permissions: contents: read, pull-requests: write`; concurrency group per PR, cancel in progress.
- Steps: checkout, Node 22 with npm cache, `npm ci`, `expo/expo-github-action@v8` with `token: ${{ secrets.EXPO_TOKEN }}`, then `expo/expo-github-action/preview@v8` with `qr-target: expo-go` and `command: eas update --branch pr-${{ github.event.number }} --platform android --message "<PR title> @ <short sha>" --non-interactive`, env `EXPO_PUBLIC_DEV_TOOLS: '1'`.
- Runs beside `ci.yml`, not after it: a broken bundle costs nothing, and the CI check still blocks the merge.
- **Done when** the PR of this plan shows the comment and its QR code opens in Expo Go.

### WP4 — Cleanup

`.github/workflows/preview-cleanup.yml`, on `pull_request: closed`: delete the EAS Update branch `pr-<n>` (`eas branch:delete`, non-interactive; check the flag in the CLI help). Merged or not, the preview is gone; the PR comment stays as history.

### WP5 — Docs and phase close

- `AGENTS.md`: Commands and the EAS section get the preview flow and the `EXPO_TOKEN` secret.
- `docs/architecture.md` §4: a release build uses the defaults unless `EXPO_PUBLIC_DEV_TOOLS` is set.
- The PR's Android checks replace the iPhone checks in the PR body rules.
- History row and delete this plan.
- Wait for the iPhone-to-Android docs PR to merge first and edit on top of it, so the two do not conflict.

## Setup Erik does once

1. Create an Expo access token at expo.dev, account settings, Access tokens.
2. Add it to GitHub: repository Settings, Secrets and variables, Actions, secret `EXPO_TOKEN`.
3. On the phone: Expo Go from the Play Store, signed in to the Expo account that owns the project.

No signing keys are needed for A: Expo Go is already signed. Forks get no secrets, which is fine for a one-person repo.

## Cost

Zero. EAS: no builds; Erik is 1 of 1,000 free update users. GitHub Actions: about 3 minutes a push, inside the free allowance.

## Risks

- **Expo Go moves to a newer SDK.** Expo Go runs one SDK at a time, so after the app upgrades past SDK 58 the Play Store build may no longer load SDK 58 previews. Local dev has the same limit. Not yet checked against Expo's docs; confirm before WP3.
- **A native module Expo Go lacks** breaks A. Then switch to C; the update half of the workflow stays.
- **Expo changes Expo Go loading again** (it did in May 2026). Same fallback: C.

## Not in this plan

- **A standalone APK** (`eas.json` already has a `preview` APK profile). One manual `npx eas-cli@latest build -p android --profile preview` gives a real installable app when wanted, and lets EAS create and keep the signing key. It uses 1 of the 15 free builds.
- **Google Play internal testing.** Needs the one-time 25 USD developer account and an AAB upload per version; internal testing itself has no review and no 12-tester rule (that rule gates production only). Too slow for per-PR testing; worth it before a public release.
- **Apple.** Without the 99 USD a year Apple Developer Program: Expo Go on an iPhone works with no account, and a Mac with Xcode can install a dev build that expires after 7 days. EAS builds for a real iPhone, TestFlight and the App Store all need the paid program.
