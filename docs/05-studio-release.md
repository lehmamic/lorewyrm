# Studio: sign, release, update

Lorewyrm Studio for macOS is built, signed, notarized and published by the workflow **Release**
(`.github/workflows/release.yml`). Installed apps find the release on GitHub and update themselves. Reasons:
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
| Build, sign and notarize | Packs `.dmg` and `.zip`, then checks signature, ticket, Gatekeeper, both architectures and a terminal in the signed app, and the app inside the `.zip`. Writes `studio-plugin-apis.json` |
| Publish | Creates the tag `v<version>` and the release. A test version becomes a pre-release |

A stable version also gets a copy of its `.dmg` with the fixed name `Lorewyrm-Studio-mac.dmg`. The web app links to
`https://github.com/lehmamic/lorewyrm/releases/latest/download/Lorewyrm-Studio-mac.dmg`, which GitHub resolves to the newest
stable release. Never rename that file and never leave it out of a stable release. Test versions do not have it.

Every release also gets `studio-plugin-apis.json` with the versions of the plugin API that this Studio runs, for example
`{"pluginApis":["1.64"]}`. The server reads it from the newest stable release every hour and after a migration run, and then deletes
the [versions of rule plugins that nobody needs any more](03-content-packs.md#8-retire-a-pack). Without the file it deletes nothing, except for 0.10.0
and 0.11.0, which are known to run API 1.48. `StudioReleases:NewestUrl` in the settings of the server says where the newest release is. An empty value
switches the lookup off, and the last known Studio still counts.

Nothing is published before all checks have passed. After a failure, fix the cause and run the workflow again with the same
version.

Never delete a published release that people have installed from, and never reuse its version. Publish a higher version
instead.

## 3. Check a real update (by hand)

Only two signed versions show that the update works. Repeat this check after a change to the updater, the signing or Electron. You need an installed
older version and a newer release.

1. Install the older version from its `.dmg` into **Applications**. macOS does not update an app that runs from another place. It has to open without a
   warning about an unknown developer, and this command has to accept it:

   ```sh
   spctl --assess --type execute -vv "/Applications/Lorewyrm Studio.app"
   # accepted, source=Notarized Developer ID
   ```

2. Sign in and open Settings > Updates > **Check for updates**. The download starts, and afterwards **Update** appears at the top right. Without a
   click the app checks 10 seconds after the start and every 4 hours.
3. Start an agent session and click Update > **Restart and update**. The app refuses, because an agent is working. End the session.
4. Change the text of an article without saving and try again. The app refuses because of unsaved changes. Save it.
5. Click **Restart and update**. The app closes and opens again by itself, which can take up to a minute.
6. Settings > Updates shows the new version, you are still signed in, and a terminal still starts.

Also check these cases:

- **On quit:** let the app download the update and quit with ⌘Q. The next start runs the new version.
- **Automatic updates off:** the app offers **Download** and loads nothing on its own.
- **Channel:** a test version is found only with "Test versions".

## 4. Pack locally

| Command | Result |
|---|---|
| `npm run pack:check --workspace=@lorewyrm/studio` | App folder with an ad hoc signature in `src/studio/release/mac-universal`, also in the workflow **Studio on macOS** (by hand) |
| `npm run pack:check:linux --workspace=@lorewyrm/studio` | Folder `src/studio/release/linux-unpacked` (`linux-arm64-unpacked` on ARM), on Linux only. Runs on every pull request, is never published |
| `node tooling/check-packed-studio.ts <path to the .app or to the Linux folder>` | Starts a terminal through the packed `node-pty`, without a window |
| `npm run dist --workspace=@lorewyrm/studio` | `.dmg` and `.zip`, signed with the certificate from the keychain. Stops on macOS without a certificate |

After an update of `electron`, `electron-builder` or `node-pty`, or a change of `electron-builder.yml`, run `pack:check` on a Mac or start the
workflow **Studio on macOS**. Pull requests check only Linux.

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
