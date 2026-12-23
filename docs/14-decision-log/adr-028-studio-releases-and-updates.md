# ADR-028: Releases and updates of the Studio

## Context

Game masters should install the Studio without a warning and get new versions without doing anything. macOS updates only
signed apps. The Studio runs terminals with agents, and people write texts in it, so a restart at the wrong moment loses work.
Ibis Tutor has solved the same with `electron-builder` and `electron-updater`.

## Decision

We will publish signed and notarized macOS builds as GitHub releases of this public repository, and the Studio updates itself
from there.

- **Release by hand.** A workflow started from `main` checks version, notes, tag and secrets, then builds, signs, notarizes,
  checks the result and only then publishes. An unsigned app cannot be published. See
  [05-studio-release.md](../05-studio-release.md).
- **One universal app.** One `.dmg` to download and one `.zip` for the updater, for Apple silicon and Intel. `node-pty` brings
  binaries for both, so nothing is compiled.
- **GitHub as the feed.** No server and no token in the app. A test version is a pre-release, and the channel in the settings
  decides who gets it. Both use `latest-mac.yml`. The feed also lists tags without a release, such as `plugin-api@1.11.0`, so
  the updater always gets a channel: only then it skips tags that are no version.
- **Same rhythm as Ibis Tutor.** Check 10 seconds after the start and every 4 hours, download in the background, install on a
  click or when the person quits.
- **Download and install are two steps.** The restart always follows the click directly, so what blocks it is checked at the
  right moment.
- **What blocks a restart.** The renderer refuses while an editor announces unsaved input, `main` refuses while an agent
  session, a job or a setup runs, or when a save is still running after 5 seconds. The editors stay usable during that wait,
  so both check once more right before the restart. Quitting by hand is never blocked.
- **Ready means that Squirrel has the update.** `electron-updater` reports a download as finished before macOS has unpacked
  and verified it. The Studio waits for that too, so a click restarts at once and a wrong signature is a failed download.
- **Only packed macOS apps update themselves.** Everywhere else the settings say so.

## Status

Accepted

## Consequences

- Every editor outside a dialog has to announce its unsaved input (`useAnnounceUnsavedInput`), also when it saves by itself
  with a delay. The same announcement keeps an agent from leaving the page.
- Only libraries that `main` loads at runtime are `dependencies` of the Studio. Everything Vite bundles is a
  `devDependency`, otherwise it is packed a second time.
- Electron is pinned to an exact version, because `electron-builder` cannot resolve a range in the workspace.
- The real update between two signed versions cannot be tested in CI. It is a manual check.
- A universal app is about twice as large as one for a single architecture.
- Windows has no signature and no updates yet.
