# Content packs: build, check, upload

A content pack brings compendium entries, book text and images for one rule system. The steps are the same for every pack. Why content comes in
packs is in [ADR-006](14-decision-log/adr-006-compendium-and-content-packs.md).

Book content never goes into this repository or the container image. A server in the cluster gets it by upload. A local server can also
import packs from a folder at start (`Compendium:PackPath`, see [08-development.md](08-development.md#run)).

## 1. Get the role (once)

Uploading needs the Keycloak realm role `administrator` or `package-publisher`. The local test user is an administrator. In production, assign
the role as described under [Administrators](../infrastructure/README.md#administrators). CI uses the
[package publisher](../infrastructure/README.md#package-publisher).

## 2. Build

The D&D 2024 pack is built in the private repository `dnd-books`:

```bash
uv run tools/compendium/build_pack.py
```

The result is a folder with `pack.json` and `images/`. Every pack has this layout. Samples are in
`src/packages/plugin-api/fixtures/content-packs/`.

These parts of `pack.json` are optional:

- `manifest.sources[].published`: when a book was published, `YYYY-MM` or `YYYY-MM-DD`. When two open books define an entry differently, the
  newest wins. A book without a date counts as the oldest.
- `manifest.facets`: labels for filter values that the plugin does not name. A key that the plugin does not declare as a filter works only for the
  entries of this pack.
- `books`: the text of a source, as chapters with sections in GitHub Markdown without HTML.
- `entries`: leave them out for a pack that is only a book.

| Link in a section | Meaning |
|---|---|
| `![alt](images/<file>)` | Image of the pack |
| `[Ember Dart](entry:<system>:<type>:<slug>)` | Opens the entry |
| `[Resting](section:<chapter>/<section>)` | Another section of the same book |

A source of the kind `srd` is open for everyone. With chapters in `books` it is on the shelf as a readable book, with its `license` and
`attribution`.

## 3. Check

```bash
npm run packs:validate -- <folder>
```

`inspect` writes an HTML report of what a pack contains, what is missing and what differs from another version:

```bash
node tooling/lorewyrm.ts inspect <folder> --with src/systems/dnd-2024
node tooling/lorewyrm.ts inspect <folder> --compare production
```

The report of a book pack holds names from the book. Never publish it. All options are in the
[README of the CLI](../src/packages/cli/README.md#inspect-a-package).

## 4. Upload

Raise `manifest.version` for every change, also for a small one. Finish a sign-in in the Studio first, because both use the port 47813.

```bash
npm run packs:upload -- <folder> --target local
npm run packs:upload -- <folder> --target production --dry-run
npm run packs:upload -- <folder> --target production
```

The command checks the pack, opens the browser for the sign-in and uploads the pack. It also takes a zip or a rule plugin. With `--dry-run` the
server checks everything and writes nothing.

Do not upload while a new version of the server is being deployed. Uploads wait for each other only within one server, and two servers run
during a deploy. If two uploads met, upload the packs again one after the other, each with a new version.

Outside this repository use `npx @lorewyrm/cli`, see its [README](../src/packages/cli/README.md).

## 5. Read the result

| Status | Meaning |
|---|---|
| `imported` | The pack is new |
| `updated` | Changed entries were written. Entries that are no longer in the pack are marked as removed |
| `unchanged` | The server already has this content, or the pack is [retired](#8-retire-a-pack). See `warnings` |

A pack never changes the content of another one. The result lists where they meet:

- `extendedIds`: entries of other packs for which this pack brings its own version.
- `ruleConflicts`: entries for which another book has other rule data, and which book wins by date. A game master can change the order of
  the books in a campaign.

A book that several packs bring is shown with the chapters of the pack that was imported first. To show those of a new pack,
[retire](#8-retire-a-pack) the old one.

| Error | What to do |
|---|---|
| 403, or "no realm role" | Assign the role, then run the command again |
| 409 | The server knows this version with other content. Raise `manifest.version`. Only `-dev` versions such as `1.1.0-dev.1` may be overwritten |
| 413 | The archive is larger than 90 MB. Split the pack |
| 422 | The pack is invalid. Every problem is listed and nothing was written |
| 504, 524 or a lost connection | The import may still be running. Run the command again later, it should report `unchanged` |

A pack may have at most 5,000 files and 256 MB unpacked. If the server stops during an import, run the same upload again. It completes the rest.

### Rule plugins

`POST /admin/packages` takes plugins and content packs as a zip and recognizes the kind by the files at its root:

| Files | Kind |
|---|---|
| `manifest.json` and `system.js`, optional `pack.json`, `golden.json` and `compendium/<pack-id>/` | plugin |
| `pack.json` with a `manifest`, optional `images/` | content pack |

- The server runs the golden cases of a plugin before it writes anything. A plugin without golden cases is accepted with a warning.
- `manifest.json`, `system.js` and `pack.json` of a plugin may have at most 15 MB together.
- The packs in `compendium/` may have only sources of the kind `srd`. They are imported only from the highest installed version of the
  system, and from a prerelease only when the server prefers prereleases (`RulePlugins:PreferPrereleases`).

## 6. Assign and unlock the books

After the upload a book is still closed, also locally. The search does not find its entries.

1. As an administrator, open **Administration > People** and switch on the books of a person, or open a book under
   **Administration > Books** and switch on its people. Only people who have signed in once are listed.
2. As game master, open the settings of the campaign and switch on the books under **Books**. An administrator who is game master can do this without
   step 1.

The content is then open for everyone in that campaign. Revoking a book closes it at once. Administrators can read every book without both steps.

## 7. Free rules in the D&D 2024 plugin

The plugin `src/systems/dnd-2024` ships the whole SRD 5.2.1, so characters work without a content pack. The files in
`src/systems/dnd-2024/srd/` are generated from the pack of step 2. Never edit them by hand:

```bash
node tooling/extract-srd.ts --pack <folder> --names <dnd-books>/content/compendium/srd-5.2.1-names.yaml
npm run build:systems
```

Then raise the version in `manifest.json`. To check that every option of a content pack can be chosen and every class can be played to level 20, run:

```bash
npm run packs:check-options -- <folder>
```

## 8. Retire a pack

Retire a pack when others replace it, under **Administration > Content packs**. The page first shows how many entries and chapters no other active
pack has.

- Other packs take over the entries and books they also have. The rest leaves the lists and the shelf. Licenses and unlocks stay.
- Nothing is deleted. **Restore** brings the pack back.
- Uploading a retired pack writes nothing and answers `unchanged` with a warning. Restore it first.
- A pack that came with a plugin cannot be retired.

Do not retire or restore a pack during a deploy. If retiring stops in the middle, the pack is still listed as active. Retire it again.
