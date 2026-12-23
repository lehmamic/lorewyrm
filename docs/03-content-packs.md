# Content packs: build, check, upload

A content pack brings compendium entries and their images for one rule system. The way is the same for every pack and
every system. Model and reasons: [ADR-006](14-decision-log/adr-006-compendium-and-content-packs.md).

Book content never goes into this repository or the container image. Locally the server can import packs from a folder at
start (`Compendium:PackPath`, see `AGENTS.md`); a server in the cluster gets them by upload.

## 1. Get the role (once)

Uploading needs the Keycloak realm role `administrator` or `package-publisher`. The local test user is an administrator. In
production assign the role as described in [infrastructure/README.md](../infrastructure/README.md#administrators).
`package-publisher` is for CI, see [Package publisher](../infrastructure/README.md#package-publisher).

## 2. Build

The D&D 2024 pack is built in the repository `dnd-books`:

```bash
uv run tools/compendium/build_pack.py
```

The result is the folder `dist/compendium/dnd-2024-core` with `pack.json` and `images/`. Any other pack has the same
layout; samples are in `src/packages/plugin-api/fixtures/content-packs/`.

### Filters and book text

Both are optional, see [ADR-010](14-decision-log/adr-010-book-content-in-content-packs.md).

- `manifest.facets`: which `data` keys of an entry type can be filtered, with labels for the key and its values.
- `books`: the text of a source of the pack, as chapters with sections in GitHub Markdown without HTML.

| Link in the text | Meaning |
|---|---|
| `![alt](images/<file>)` | Image of the pack |
| `[Ember Dart](entry:<system>:<type>:<slug>)` | Opens the entry |
| `[Resting](section:<chapter>/<section>)` | Another section of the same book |

A pack may have no `entries`, so a large book can be a pack of its own and stay below the limits in step 5.

## 3. Check

```bash
node tooling/validate-content-pack.ts <folder>
```

## 4. Upload

```bash
npm run packs:upload -- <folder> --target local
npm run packs:upload -- <folder> --target production
```

The command checks the pack again, opens the browser for the sign-in, and sends the pack as a zip to
`POST /admin/content-packs`. Close a Studio sign-in first: both use the port 47813. `DMTOOL_ISSUER` and `DMTOOL_API_URL`
override the addresses of the target.

## 5. Read the result

| Status | Meaning |
|---|---|
| `imported` | The pack is new |
| `updated` | Only changed entries were written; entries left out of the pack are marked as removed |
| `unchanged` | The server already has exactly this pack |

For a pack with books the result also counts the changed and removed sections.

| Error | What to do |
|---|---|
| 403, or "no realm role" | Assign the role, then run the command again |
| 413 | The archive is larger than 90 MB |
| 422 | The pack or the zip is invalid. Every problem is listed and nothing was written |
| 504, 524 or a lost connection | The import may still be running. Run the command again later, it should report `unchanged` |

Further limits: 5,000 files and 256 MB unpacked. The import uses no transaction: if the server stops in the middle, run
the same upload again and it completes the rest. Uploading the previous version instead goes back to it. Uploads run one
after the other: a second one waits until the first is done.

## 6. Assign and unlock the books

Uploading unlocks nothing: entries that are only in sources of the kind `book` do not appear in the search, and by id
the API returns only their name. This applies locally too.

1. As an administrator, open **Administration > People**, find the user and switch on their books, or open a book
   under **Administration > Books** and switch on its people. Only people who have signed
   in once are listed. Emails are not verified, so make sure you know who it is.
2. As game master, open the settings of the campaign and switch on the books under **Books**. An administrator can switch on every book
   there without step 1.

The content is then open for everyone in that campaign, and only there. Administrators read every book without both steps. Revoking a book locks it at once.

## 7. Free rules in the D&D 2024 plugin

The plugin `src/systems/dnd-2024` ships the whole SRD 5.2.1, so characters work without a content pack
([ADR-019](14-decision-log/adr-019-compendium-entries-in-rule-plugins.md)). The files in `src/systems/dnd-2024/srd/` are
generated from the pack of step 2. Never edit them by hand:

```bash
node tooling/extract-srd.ts --pack <folder> --names <dnd-books>/content/compendium/srd-5.2.1-names.yaml
npm run build:systems
```

Raise the version in `manifest.json` afterwards. Check that every option of a content pack can be chosen and every class
and subclass played to level 20:

```bash
node tooling/check-character-options.ts <folder>
```
