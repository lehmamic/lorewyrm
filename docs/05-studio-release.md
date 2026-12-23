# Studio: sign, release, update

Lorewyrm Studio for macOS is built, signed, notarized and published by the workflow **Release**
(`.github/workflows/release.yml`). Installed apps find the release on GitHub and update themselves. Reasons and limits:
[ADR-028](14-decision-log/adr-028-studio-releases-and-updates.md).

Windows is not signed and does not update itself.

## 1. Certificate and secrets (once)

You need a paid Apple Developer Program. Only the Account Holder can create a "Developer ID" certificate.

### Certificate "Developer ID Application"

1. **Keychain Access** > Certificate Assistant > Request a Certificate From a Certificate Authority. Enter email and name,
   choose "Saved to disk".
2. On [developer.apple.com > Certificates](https://developer.apple.com/account/resources/certificates/list) click "+",
   choose **Developer ID Application** (Profile Type **G2 Sub-CA**) and upload the request.
3. Download the certificate and double-click it. It goes into the keychain "login", next to its private key.
4. Check: `security find-identity -v -p codesigning` shows `Developer ID Application: <name> (<team id>)`.
5. Export it: Keychain Access > My Certificates, expand the certificate (the private key must be below it), right-click >
   Export, format `.p12`, with a strong password.

### API key for notarizing

1. [App Store Connect > Users and Access > Integrations > App Store Connect API](https://appstoreconnect.apple.com/access/integrations/api)
   > Team Keys > "+", with the access **Developer**.
2. Download `AuthKey_<key id>.p8`. Apple offers it only once, so keep it in the password manager.
3. Note the **Key ID** and the **Issuer ID**.

### Secrets in GitHub

| Secret | Content |
|---|---|
| `MAC_CERTS` | The `.p12` with certificate and private key, base64 |
| `MAC_CERTS_PASSWORD` | Password of the `.p12` |
| `APPLE_API_KEY_P8` | Content of `AuthKey_<key id>.p8` |
| `APPLE_API_KEY_ID` | Key ID |
| `APPLE_API_ISSUER` | Issuer ID |

`gh` reads a value from the file or asks for it, so it does not land in the shell history:

```sh
base64 -i <file>.p12 | gh secret set MAC_CERTS --repo lehmamic/lorewyrm
gh secret set MAC_CERTS_PASSWORD --repo lehmamic/lorewyrm
gh secret set APPLE_API_KEY_P8 --repo lehmamic/lorewyrm < AuthKey_<key id>.p8
gh secret set APPLE_API_KEY_ID --repo lehmamic/lorewyrm
gh secret set APPLE_API_ISSUER --repo lehmamic/lorewyrm
```

Delete the `.p12` afterwards. The values never go into a file of this repository or into a chat.

## 2. Release a version

1. Raise the version, which also changes the lockfile:
   `npm version <version> --no-git-tag-version --workspace=@lorewyrm/studio`.
   A test version is called `0.2.0-beta.1` or `0.2.0-alpha.1`. The updater knows no other names.
2. Write `docs/releases/<version>.md`: what is new for the people who use the app.
3. Merge both to `main`.
4. GitHub > Actions > **Release** > Run workflow, branch `main`, and type the same version.

| Job | What it does |
|---|---|
| Check version, notes and secrets | Stops when the branch is not `main`, a secret is missing, the version differs from `src/studio/package.json`, the tag exists or the notes are missing or empty |
| Checks | The whole workflow `build.yml` |
| Build, sign and notarize | Packs `.dmg` and `.zip`, then checks signature, ticket, Gatekeeper, both architectures and a terminal in the signed app, and the app inside the `.zip` |
| Publish | Creates the tag `v<version>` and the release. A test version becomes a pre-release |

A stable version also gets a copy of its `.dmg` with the fixed name `Lorewyrm-Studio-mac.dmg`. The web app links to
`https://github.com/lehmamic/lorewyrm/releases/latest/download/Lorewyrm-Studio-mac.dmg`, which GitHub resolves to the newest
stable release. Never rename that file and never leave it out of a stable release. Test versions do not have it.

Nothing is published before all checks have passed. After a failure, fix the cause and run the workflow again with the same
version.

Never delete a published release that people have installed from, and never reuse its version. Publish a higher version
instead.

## 3. Check a real update (by hand)

Only two signed versions show that the update itself works. Do this once after the first two releases, and again after a
change to the updater, the signing or Electron. The versions are examples.

### First version

1. Release `0.1.0` (its notes exist already).
2. Download `Lorewyrm-Studio-0.1.0-mac-universal.dmg` from the release in the browser, open it and drag the app to
   **Applications**. It must run from there, macOS does not update an app inside the `.dmg` or in Downloads.
3. Start it. It opens without a warning about an unknown developer. This also has to be true:

   ```sh
   spctl --assess --type execute -vv "/Applications/Lorewyrm Studio.app"
   # accepted, source=Notarized Developer ID
   ```

4. Sign in, open the agent panel and start a session. The terminal answers.
5. Settings > Updates shows version 0.1.0 and, after a check, "You have the newest version."

### Update on a click

1. Release `0.1.1` as described above.
2. In the running 0.1.0: Settings > Updates > **Check for updates**. The download starts, and afterwards **Update** appears at
   the top right. Without a click the app finds it 10 seconds after the start or within 4 hours.
3. Start an agent session and click Update > **Restart and update**. The app refuses, because an agent is working. End the
   session.
4. Open an article, change its text without saving and try again. The app refuses because of unsaved changes. Save it.
5. Click **Restart and update**. The app closes and opens again by itself, which can take up to a minute.
6. Settings > Updates shows version 0.1.1, you are still signed in, and a terminal still starts.

### Update on quit

1. Release `0.1.2`, let 0.1.1 download it, and quit with ⌘Q instead of the button.
2. Wait a moment and start the app. It is version 0.1.2.

### Switch and channel

1. Switch off **Automatic updates** and release `0.1.3`. Check by hand: the app offers **Download** and loads nothing on its own.
2. Release `0.2.0-beta.1`. With the channel "Stable versions" the app does not find it. With "Test versions" it does.

## 4. Pack locally

| Command | Result |
|---|---|
| `npm run pack:check --workspace=@lorewyrm/studio` | App folder with an ad hoc signature in `src/studio/release/mac-universal`, also in the workflow **Studio on macOS** (by hand) |
| `npm run pack:check:linux --workspace=@lorewyrm/studio` | Folder `src/studio/release/linux-unpacked` (`linux-arm64-unpacked` on ARM), on Linux only. Runs on every pull request, is never published |
| `node tooling/check-packed-studio.ts <path to the .app or to the Linux folder>` | Starts a terminal through the packed `node-pty`, without a window |
| `npm run dist --workspace=@lorewyrm/studio` | `.dmg` and `.zip`, signed with the certificate from the keychain. Stops on macOS without a certificate |

`dist` notarizes only when `APPLE_API_KEY` (path to the `.p8`), `APPLE_API_KEY_ID` and `APPLE_API_ISSUER` are set.

To see the update UI in development, start the Studio with `DM_STUDIO_UPDATE_FAKE=9.9.0` (or `none`, `error`). The fake
never restarts the app, and a packed app ignores the variable.

## 5. When something fails

| Symptom | Cause and fix |
|---|---|
| "cannot find valid Developer ID Application identity" | The `.p12` has no private key. Export it from My Certificates with the key below the certificate |
| Notarizing fails | The log shows the submission id. `xcrun notarytool log <id> --key <p8> --key-id <key id> --issuer <issuer id>` shows Apple's reason. Apple also refuses when a new license agreement waits in the developer account |
| `source=Notarized Developer ID` is missing | The ticket is not attached. Run the workflow again |
| The packed `node-pty` starts no terminal | `spawn-helper` lost its executable bit or is not in `app.asar.unpacked`. See `tooling/prepare-node-pty.ts` and `electron-builder.yml` |
| "The download did not work" in the app although the network is fine, or "The update could not be installed" | Mostly the signature: both versions need the same team. Also check that the app is in Applications. `~/Library/Caches/app.lorewyrm.studio.ShipIt/ShipIt_stderr.log` has the details |
| The app finds no update | The release is a draft or a pre-release and the channel is "Stable versions", or `latest-mac.yml` is missing in the release |
| The certificate expires (after 5 years) | Create a new one and replace `MAC_CERTS` and `MAC_CERTS_PASSWORD`. Published versions keep working |
