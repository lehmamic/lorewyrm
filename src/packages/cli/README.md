# @lorewyrm/cli

Build, test, check and upload rule plugins and content packs for [Lorewyrm](https://github.com/lehmamic/lorewyrm). Needs Node 22
or newer.

```sh
npm install --save-dev @lorewyrm/cli @lorewyrm/plugin-api
npx lorewyrm --help
```

## Commands

| Command | What it does |
|---|---|
| `lorewyrm plugin build <folder…>` | Checks manifest, pack and golden cases and writes the package to `dist/` |
| `lorewyrm plugin test <folder…>` | Builds, runs the cases in `golden.json` and migrates the characters in `migrations/fixtures/` |
| `lorewyrm plugin release <folder…>` | Tests and writes the character snapshots of the version in `manifest.json`. Uploads nothing |
| `lorewyrm plugin dev [folder]` | Builds and tests again after every change. Uploads nothing |
| `lorewyrm pack validate <folder>` | Checks `pack.json` and `images/` against the schema and the import rules |
| `lorewyrm pack check-options <folder> --plugin <folder>` | Runs the npm script `check-options` of the plugin with the pack |
| `lorewyrm upload <folder\|zip> [--target local\|production] [--dry-run]` | Checks a plugin or a pack and uploads it. `local` is the default target, a dry run writes nothing |

A failed command prints the reason and ends with exit code 1.

`plugin test`, `plugin release` and `plugin dev` run the code of the plugin with your rights. Use them only for code you trust.

## A rule plugin

| File | Content |
|---|---|
| `manifest.json` | Id, version and API version of the plugin |
| `src/system.ts` | The code, see [`@lorewyrm/plugin-api`](https://www.npmjs.com/package/@lorewyrm/plugin-api) |
| `pack.json` | Optional: entries, sheet, workflows, theme |
| `golden.json` | Cases for `plugin test`, which needs at least one for `deriveStats` and `resolveRoll`. The server runs them too |
| `migrations/fixtures/<version>/` | Optional: finished characters of every release, for `plugin test` |
| `compendium/<pack-id>/` | Optional: content packs that belong to the plugin, only with sources of the kind `srd` |

When there is a `package.json` with a version, it must be the version of the manifest. The plugin is checked with the
version of `@lorewyrm/plugin-api` that is installed next to the CLI.

## Release a version

Every version of a plugin has to migrate the characters of all earlier versions. `plugin test` proves it with snapshots: it migrates
every character in `migrations/fixtures/<version>/` to the current version and checks it with `validateStep` and `deriveStats`.

1. Raise the version in `manifest.json` (and `package.json`).
2. Put a character for each new part of the state into `migrations/fixtures/<new version>/<name>.json`. The first release needs at least one.
3. Run `lorewyrm plugin release .`. It carries the characters of the last release over to the new version and keeps files that exist.
4. Commit the snapshots, then upload. Do not change the snapshots of a released version any more.

A prerelease such as `1.2.0-next.1` gets no snapshots. Use invented characters only, the files belong to your repository.

## Check the options of a pack

`pack check-options` validates the pack, then runs `npm run check-options` in the folder of the plugin. The script finds the absolute
path of the pack in `LOREWYRM_CONTENT_PACK`. What it checks is up to the plugin.

## Sign-in

`upload` opens the browser. It waits on port 47813, which the Lorewyrm Studio uses for its sign-in too. The account needs the realm role
`administrator` or `package-publisher`.

In CI set the secret of the client `lorewyrm-publisher` instead:

```yaml
- run: npx lorewyrm upload . --target production
  env:
    LOREWYRM_PUBLISHER_SECRET: ${{ secrets.LOREWYRM_PUBLISHER_SECRET }}
```

| Variable | Meaning |
|---|---|
| `LOREWYRM_PUBLISHER_SECRET` | Client secret, signs in without a browser. Each target has its own |
| `LOREWYRM_API_URL`, `LOREWYRM_ISSUER` | Override the server and the Keycloak realm of the target |

Every change needs a new version: the server refuses other content under a version it has.
