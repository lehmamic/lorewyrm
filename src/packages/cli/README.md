# @lorewyrm/cli

Build, test, check, inspect and upload rule plugins and content packs for [Lorewyrm](https://github.com/lehmamic/lorewyrm). Needs Node 22
or newer.

```sh
npm install --save-dev @lorewyrm/cli @lorewyrm/plugin-api
npx lorewyrm --help
```

## Commands

| Command | What it does |
|---|---|
| `lorewyrm plugin build <folder…>` | Checks manifest, pack and golden cases and writes the package to `dist/` |
| `lorewyrm plugin test <folder…>` | Builds, runs the cases in `golden.json` and migrates the characters in `migrations/fixtures/`. It knows the entries of `compendium/` and fails when the plugin asks for an id that is no entry id |
| `lorewyrm plugin release <folder…>` | Tests and writes the character snapshots of the version in `manifest.json`. Uploads nothing |
| `lorewyrm plugin dev [folder] [--target local] [--inspect]` | Builds and tests again after every change. With `--target local` it also uploads each green build to the local server, with `--inspect` it writes the report of `inspect` |
| `lorewyrm plugin preview [folder] [options]` | Shows the [character sheet](#preview-the-character-sheet) of the plugin in the browser, or writes pictures of it |
| `lorewyrm pack validate <folder>` | Checks `pack.json` and `images/` against the schema and the import rules |
| `lorewyrm pack check-options <folder> --plugin <folder>` | Runs the npm script `check-options` of the plugin with the pack |
| `lorewyrm inspect <folder\|zip> [options]` | Writes an HTML report of what a plugin or a pack contains and what is missing |
| `lorewyrm upload <folder\|zip> [--target local\|production] [--dry-run]` | Checks a plugin or a pack and uploads it. `local` is the default target, a dry run writes nothing |

`plugin build` and `pack validate` warn on stderr about entries without a description and about entries without a `summary`, the short text of
popovers, lists and print. Warnings do not change the exit code.

A failed command prints the reason and ends with exit code 1. So does a dry run of a plugin whose [trial migration](#trial-migration) failed.

`plugin test`, `plugin release`, `plugin dev` and `inspect` (only for a plugin) run the code of the plugin with your rights. Use them only for code you trust.

## Preview the character sheet

`plugin preview` builds the plugin into a temporary folder and shows the character sheet of the Lorewyrm app in your browser, without a
server, a sign-in or a database. `dist/` stays as it is.

```sh
npx lorewyrm plugin preview .
npx lorewyrm plugin preview . --character hero.json --with my-pack
npx lorewyrm plugin preview . --screenshot pictures --width narrow --locale en
```

| Option | Meaning |
|---|---|
| `--character <file>` | The character to show, a JSON file of the schema `CharacterDraft`. Without it the page offers the examples: the `deriveStats` cases in `golden.json` without an expected error, and the newest folder of `migrations/fixtures/` |
| `--with <folder\|zip>` | A content pack whose entries are added. May be repeated |
| `--no-open` | Only prints the address |
| `--screenshot <folder>` | Writes PNG pictures of the whole sheet, then ends |
| `--tab <id>` | Only this tab, in the widths that have it. May be repeated, the default is every tab |
| `--width narrow\|medium\|wide` | 390, 820 or 1440 pixels. May be repeated, the default is all three |
| `--locale de\|en` | May be repeated, the default is both |

The last three need `--screenshot`. A picture is named `<character>-<tab>-<width>-<locale>.png`, without `<tab>` for a sheet without tabs.
A sheet in one column (`narrow` and `medium`) with tabs and sections in the area `start` has one tab more, `_start`: it is named
"Attributes" and holds the sections of `start` and `side`. A wide picture has no such tab.
The character is the one of `--character`, else the first example. The command ends with exit code 1 when the build or the plugin fails or
there is no character, so a script or CI notices it.

You can switch tabs, roll, take damage, heal, set conditions and equip items. Nothing is saved, a reload brings the character back. After a
change in the plugin folder or in the file of `--character` the command builds again and the open page updates. A pack of `--with` is read
again with the next build. A failed build shows in the terminal and on the page, above the last good sheet.

The pictures need an installed Chrome or Chromium, nothing is downloaded. Set `CHROME_PATH` to its program when it is not in a usual place.
Chrome takes no picture higher than 16,384 pixels, the command then fails instead of writing a cut one.

The preview shows the sheet of **this version of the CLI**, which can differ from the one of the app. It has no permissions, does not save
and runs none of the checks of the server. The code of the plugin runs only in the locked worker of the browser, as in the app. The server
of the preview listens only on your computer. With `--with` the page and the pictures may hold the text of a book: do not publish them.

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

## Develop against a local server

`lorewyrm plugin dev --target local` uploads every green build as `<version>-dev.<time>`, also the packs in `compendium/`. The time is
the start of the command, so each change overwrites the version of this run. It builds into a temporary folder,
so your sources and `dist/` stay as they are. A broken build or a failed upload is printed and the watch goes on.

- The local server has to run with the setting `RulePlugins:PreferPrereleases`, otherwise it installs the plugin but no campaign
  uses it and the packs are not imported.
- Raise the version in `manifest.json` first: `1.1.0-dev.…` is lower than an installed `1.1.0`. The server warns about it.
- Reload the app after an upload, it keeps the plugin it has already loaded.

## Release a version

Every version of a plugin has to migrate the characters of all earlier versions. `plugin test` proves it with snapshots: it migrates
every character in `migrations/fixtures/<version>/` to the current version and checks it with `validateStep` and `deriveStats`.

1. Raise the version in `manifest.json` (and `package.json`).
2. Put a character for each new part of the state into `migrations/fixtures/<new version>/<name>.json`. The first release needs at least one.
3. Run `lorewyrm plugin release .`. It carries the characters of the last release over to the new version and keeps files that exist.
4. Commit the snapshots, then upload. Do not change the snapshots of a released version any more.

A prerelease such as `1.2.0-next.1` gets no snapshots. Use invented characters only, the files belong to your repository.

## Trial migration

Before you release a plugin, ask the server whether it can migrate what it stores:

```sh
npx lorewyrm upload . --target production --dry-run
```

The server migrates every affected character and NPC stat block in memory and writes nothing. Affected are those of the system that are
not deleted and were written by a lower version, also those of a new major that nobody has confirmed yet. The command prints the number
of characters that are ok, failed and waiting for a book, the number of stat blocks that are ok and failed, and every failed id with its
state version and message.

| Exit code | Meaning |
|---|---|
| 0 | Nothing failed. A character that waits for a locked book is no failure |
| 1 | At least one character or stat block failed, the package was refused, or the server is too old to try a new version |

A version that a higher one has replaced has nothing to try and ends with 0. A version that is already installed is tried again.
A server that is too old for a trial ends with 1 for a new version. For a version it already has it answers `unchanged`, and the command
ends with 0.

Ok means that the state can be migrated or stays as it is. The trial does not calculate a character whose state does not change, so it does
not find an error in `deriveStats` for that character. Golden cases and migration fixtures are for that.

The log of a CI run may be public. The server replaces the name of a character or stat block and the content of its state in a message by `…`:
texts, numbers and the names of properties. What stays are entry ids, the id of the rule system, `true`, `false` and `null`, and the
property names that the plugin API itself fixes, such as `systemId`, `level` or `entries` of a character. The server also replaces the
texts of entries from content packs that the migration read: names, descriptions, tags and the texts in their rule data. Identifiers such as `pick` or
`skill` stay, and so do the entries that a plugin brings itself. This is best effort: a value that
the plugin changed, cut or calculated with first can slip through. Throw messages without content in `migrate` and `migrateStatblock`.
The result is true for the moment of the trial: what changes afterwards is not covered.

## Check the options of a pack

`pack check-options` validates the pack, then runs `npm run check-options` in the folder of the plugin. The script finds the absolute
path of the pack in `LOREWYRM_CONTENT_PACK`. What it checks is up to the plugin.

## Inspect a package

`lorewyrm inspect` takes the sources of a plugin, a built plugin, a content pack, or a zip of a built plugin or a content pack, and writes one HTML file without network access.

```sh
npx lorewyrm inspect .
npx lorewyrm inspect my-pack --with ../my-plugin --reference names.yaml
npx lorewyrm inspect my-pack --compare my-pack-1.0.0.zip
npx lorewyrm inspect . --compare production@1.2.0
```

| Option | Meaning |
|---|---|
| `--with <folder\|zip>` | Another package whose entries are known, such as the plugin of a pack. May be repeated |
| `--reference <file>` | YAML or JSON with lists of names to compare with |
| `--compare <folder\|zip>` | Another version: what is new, removed and changed |
| `--compare local\|production[@version]` | What is installed on the server. Without a version the highest stable one. A folder of that name is `./local` |
| `--output <file>` | Where to write the report. The default is a new folder for temporary files |

The report shows the entries per type with source and languages, what an entry grants per level and what belongs to it, for a plugin also
its golden cases, workflows, sheet and values. **Gaps** are errors: an invalid entry, an unknown id, a choice without entries, a missing
translation. **Hints** may be on purpose: no description, no `summary`, `untranslated`, an entry nothing leads to, a class without spells. The command
ends with exit code 0 also with gaps; `plugin build` and `pack validate` are the checks. The HTML may change in every version.

An entry belongs to another one when a key in its `data` is named like an entry type (`class` or `classes`) and holds ids or slugs of that type.

A reference has one list per entry type, singular or plural, and optionally the source it stands for:

```yaml
source: srd-5-2-1
spells: [Light, Shield]
magicItems: [Bag of Holding]
features: [Wizard/1/Spellcasting, Warlock/0/Devil's Sight] # owner/level/name, level 0 is any level
```

When the pack has that source, only its entries count, with the name they have there. A row `owner/level/name` without an entry of that name is
listed **as a choice, to check** when the owner has a choice at that level: the name may stand for the choice, or it is missing.

`--compare` compares entries, book text and the other parts of `pack.json`. Manifest, code and golden cases are not compared.

A report holds names and ids, no descriptions. When one of the packages has a source of the kind `book`, also one of `--with` or `--compare`, keep the report private. Comparing such a pack with a server
needs the realm role `administrator`.

## Sign-in

`upload`, `plugin dev --target local` and `inspect --compare local|production` open the browser. They wait on port 47813, which the Lorewyrm Studio uses for its sign-in too. The account needs the realm role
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

Every change needs a new version: the server refuses other content under a version it has. Only `-dev` versions, such as
`1.1.0-dev.1`, may be overwritten.
