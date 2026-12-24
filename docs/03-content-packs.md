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

- `manifest.facets`: labels for values of a filter that the plugin does not name. Which `data` keys can be filtered is declared by the plugin
  (`facets` in its `pack.json`), and its labels win. A key the plugin does not declare can be filtered for the entries of this pack only.
- `manifest.sources[].published`: when a book was published, `YYYY-MM` or `YYYY-MM-DD`. When two open books define an entry differently, the
  newest wins; without a date a book counts as the oldest. A server older than plugin API 1.15 rejects the field, so deploy first.
- `books`: the text of a source of the pack, as chapters with sections in GitHub Markdown without HTML.

| Link in the text | Meaning |
|---|---|
| `![alt](images/<file>)` | Image of the pack |
| `[Ember Dart](entry:<system>:<type>:<slug>)` | Opens the entry |
| `[Resting](section:<chapter>/<section>)` | Another section of the same book |

A pack may have no `entries`, so a large book can be a pack of its own and stay below the limits in step 5.

### Rename an entry

An entry whose id changes names its former ids, so that characters, loot, encounters and links keep working:

```json
{ "id": "dnd-2024:item:lantern", "type": "item", "replaces": ["dnd-2024:item:lamp"] }
```

This needs plugin API 1.17 and works the same in a content pack, a compendium pack of a plugin and the plugin's `pack.json`.

- The old id leads to the new entry at once, and a run under **Administration > Migrations** rewrites the stored references. An
  administrator can take it back for 30 days. Chapters of books are not rewritten.
- **Keep `replaces` in every later version of the pack.** Dropping it while the entry stays ends the alias for the ids that no run has
  rewritten, such as links in chapters and in other packs.
- A merge is several ids in one `replaces`. A chain (`a` replaced by `b`, later `b` by `c`) leads to the last entry.

The import refuses, also in a dry run:

1. a replaced id that is still an entry of the same pack,
2. two entries that replace the same id, in one pack or across active packs,
3. replacements that form a circle, also across active packs,
4. an old and a new id of another type or rule system.

If a replaced id is still an entry of **another** active pack, the upload succeeds with a warning that names the id and the pack. The entry
stays valid there, and the replacement takes effect once it is gone. `lorewyrm pack validate` and `lorewyrm plugin build` report what one
package alone shows.

## 3. Check

```bash
npm run packs:validate -- <folder>
```

To see what a pack or plugin contains and what is missing, write an HTML report:

```bash
node tooling/lorewyrm.ts inspect <folder> --with src/systems/dnd-2024
node tooling/lorewyrm.ts inspect src/systems/dnd-2024 --reference <dnd-books>/content/compendium/srd-5.2.1-names.yaml
node tooling/lorewyrm.ts inspect <folder> --compare production
```

It lists the entries per type with source and languages, the relations (class, subclasses, features per level, spell lists), gaps, and the
differences to a reference, another version or the server. The report of a book pack holds names from the book: never publish it. Reasons and options:
[ADR-045](14-decision-log/adr-045-inspecting-packages-with-the-cli.md) and the [README of the CLI](../src/packages/cli/README.md#inspect-a-package).

### Open rules as a book

A source of the kind `srd` with chapters in `books` is a readable book for everyone, with and without a campaign. The shelf and the reader
show its `license` (`CC-BY-4.0` and `CC-BY-SA-4.0` with a link) and its `attribution`, which may contain Markdown and is not translated. An
`srd` source without chapters is not on the shelf. It is never assigned or unlocked, so it is not in the administration of the books.

## 4. Upload

```bash
npm run packs:upload -- <folder> --target local
npm run packs:upload -- <folder> --target production --dry-run
npm run packs:upload -- <folder> --target production
```

The command checks the pack again, opens the browser for the sign-in, and sends the pack as a zip to `POST /admin/packages`. With
`--dry-run` the server checks everything and writes nothing. The folder of a rule plugin or a finished zip works too. Every change of a pack needs a new
`manifest.version`, also a small one. Close a Studio sign-in first: both use the port 47813. `LOREWYRM_ISSUER` and
`LOREWYRM_API_URL` override the addresses of the target.

Outside this repository the same commands come from npm: `npx @lorewyrm/cli pack validate <folder>` and `npx @lorewyrm/cli upload <folder>`. In CI
set `LOREWYRM_PUBLISHER_SECRET` ([Package publisher](../infrastructure/README.md#package-publisher)), then nobody has to sign in. See
[`src/packages/cli/README.md`](../src/packages/cli/README.md).

## 5. Read the result

| Status | Meaning |
|---|---|
| `imported` | The pack is new |
| `updated` | Only changed entries were written; entries left out of the pack are marked as removed. An entry that another pack still has stays |
| `unchanged` | The server already has exactly this pack, had exactly this rule plugin until a newer version replaced it, or the pack is [retired](#8-retire-a-pack) (see `warnings`). The compendium packs of a replaced version are not imported |

`imported` and `updated` are also what a dry run answers: it runs every check and writes nothing.

A dry run of a rule plugin also tries to migrate every character and stat block of the system with an older `stateVersion`, with the code
of the real run. The command prints how many are ok, failed and, for characters, waiting for a locked book, then each failed id with its
state version and message. With a failure it ends with exit code 1
([ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md)). A content pack and a real upload run no trial.

For a pack with books the result also counts the changed and removed sections.

A pack may bring entries and chapters that another pack already has. It adds its own layer and never changes the other one. `extendedIds` in
the result names the entries of other packs that got a layer with this import; the command prints the first ten. A book of several packs is
shown once, with the chapters of the pack that was imported first (for an `srd` source the one of the plugin). So after uploading
`dnd-2024-phb` next to `dnd-2024-core` the reader still shows the chapters of `dnd-2024-core`, until that pack is [retired](#8-retire-a-pack).

When another book has other rule data for an entry of the pack, `ruleConflicts` in the result names both books, says which one wins by date and links
both versions; the command prints the first ten. Other wording is no conflict. It is empty for an unchanged pack. In a campaign the order of the
game master can turn the winner around ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).

Do not upload packs while a new version of the server is being deployed, for two reasons:

- The old version does not know the layers of chapters.
- Two servers run at that time, and uploads wait for each other only within one server. Two uploads at the same moment can drop the layer
  of one pack from an entry or chapter that both packs have. Uploading that pack again without a new version answers `unchanged` and repairs nothing.

If it happened, upload the packs that share the entries or the book once more, one after the other, each with a new version.

| Error | What to do |
|---|---|
| 403, or "no realm role" | Assign the role, then run the command again |
| 409 | The server has, or had until a newer version replaced it, this version with other content. Raise `manifest.version` and upload again. Only `-dev` versions such as `1.1.0-dev.1` may be overwritten |
| 413 | The archive is larger than 90 MB |
| 422 | The pack or the zip is invalid. Every problem is listed and nothing was written |
| 504, 524 or a lost connection | The import may still be running. Run the command again later, it should report `unchanged` |

Further limits: 5,000 files and 256 MB unpacked, and 15 MB for the `manifest.json`, `system.js` and `pack.json` of a rule plugin
together, because they are stored as one MongoDB document. The import uses no transaction: if the server stops in the middle, run
the same upload again and it completes the rest. Uploading the previous version instead goes back to it. Uploads run one
after the other: a second one waits until the first is done.

### The endpoint for packages

`POST /admin/packages` takes content packs and rule plugins as `application/zip` and recognizes the kind by the content:

| Files at the root of the zip | Kind |
|---|---|
| `manifest.json` and `system.js`, optional `pack.json`, `golden.json` and `compendium/<pack-id>/` (each a content pack) | `plugin` |
| `pack.json` with a `manifest`, optional `images/`, no `system.js` | `contentPack` |

Both kinds get the same answer. For a content pack `goldenCases` is 0 and `contentPacks` has one element. The alias answers with
that element alone.

```json
{
  "kind": "plugin",
  "id": "dnd-2024",
  "version": "1.4.0",
  "status": "imported",
  "warnings": [],
  "details": { "goldenCases": 98, "contentPacks": [{ "packId": "dnd-2024-srd", "version": "1.0.0", "status": "imported", "added": 900 }] }
}
```

The server checks every part first, runs the golden cases of a plugin and then writes, the plugin last. The errors are those of the table
above, with all problems of all parts in `problems`. A plugin without golden cases is accepted with a warning. Its compendium packs
belong to its system, have only sources of the kind `srd` and lie in a folder named like their id. Plugin and packs have versions of
their own: a pack can get a new version while the plugin stays the same, the status is then `updated`.

Only the highest installed version of a system brings its compendium packs, in any major. The packs of a lower version are checked but not
imported, and `warnings` says so. The same goes for a prerelease, unless the server prefers prereleases (`RulePlugins:PreferPrereleases`).
At start the server treats the plugins it ships with by the same rules. A pack with other content under the same version is then logged
and not overwritten; only the folders in `Compendium:PackPath` overwrite. A higher version of a pack that was uploaded for a plugin stays:
the start does not put the lower one it ships with over it.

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
generated from the pack of step 2. Never edit them by hand. The extraction also writes the rules of
`src/systems/dnd-2024/armor-rules.json` into the entries with those ids (see below) and the weapon into the damage rolls
of each weapon:

```bash
node tooling/extract-srd.ts --pack <folder> --names <dnd-books>/content/compendium/srd-5.2.1-names.yaml
npm run build:systems
```

Raise the version in `manifest.json` afterwards. Check that every option of a content pack can be chosen and every class
and subclass played to level 20:

```bash
npm run packs:check-options -- <folder>
```

This is `lorewyrm pack check-options`, which runs the script `check-options` of the plugin.

### Rules for armor and shield

A `dnd-2024` entry that needs a certain armor says so in `data.armorRules`, a list of rules. Each rule has a `kind`
and a condition `while`:

```json
{
  "id": "dnd-2024:feature:glass-scales",
  "type": "feature",
  "name": { "en": "Glass Scales" },
  "data": {
    "armorRules": [
      { "kind": "armor-class", "base": 12, "abilities": ["con"], "while": { "armor": ["none", "light"] } },
      { "kind": "bonus", "target": "speed.walk", "amount": 5, "while": { "shield": false } }
    ]
  }
}
```

`while.armor` lists the armor that may be worn (`none`, `light`, `medium`, `heavy`) and `while.shield` says whether a
shield has to be wielded (`true`) or must not be (`false`). What is left out does not matter.
Rules of an item count only while it is equipped.

| `kind` | Fields | Effect while the condition holds |
|---|---|---|
| `armor-class` | `base`, `abilities` | A base AC formula: `base` plus these modifiers. The best formula counts, they are never added. A shield and other bonuses come on top |
| `bonus` | `target`, `amount` | Adds `amount` to a derived value. `amount` is a number or `{ "value": "<key>" }`, such as a value of the progression |
| `grants` | `targets` | The `value` grants of this entry to these targets count only while the condition holds |
| `weapon-style` | `weapons`, `ability`, `die` | For a weapon that matches one filter (`category`, `range` `melee` or `ranged`, optional `property`): `ability` for attack and damage if it is better, and the die with as many sides as the value `die` if it is better |
| `feature` | | Nothing to calculate |

The sheet names every entry with a rule whose condition does not hold. Ability scores cannot be a `target`. A rule
with an unknown `kind` or condition is skipped. An entry with `armorRules`, also an empty list, decides for itself; an
entry without it that has the id of one in `armor-rules.json` gets those rules, so that older packs keep working.

Martial Arts is decided per weapon: the SRD ends it while any other weapon is wielded, but in the app an equipped
weapon is one that is ready, not one in the hand.

Training with armor (`dnd-2024:proficiency:light-armor`, `medium-armor`, `heavy-armor`, `shields`), the required
`data.strength` and `data.stealthDisadvantage` of armor need no rules.

## 8. Retire a pack

An administrator retires a pack that others replace under **Administration > Content packs**. Before that, the page names how many entries
and chapters no other active pack has. All layers and book sections of the pack are marked as removed, and nothing is deleted:

- Another layer or pack that has an entry or a book takes over. An entry without one leaves the lists and still resolves by id.
- A book that no active pack brings is in no list. Its licenses and unlocks stay.
- **Restore** brings everything back. A layer that an import had removed before stays removed. It is refused when its `replaces` conflicts
  with a pack uploaded since ([Rename an entry](#rename-an-entry)).
- No upload brings the pack back, also not with a new version and not as a dry run: it writes nothing and answers `unchanged` with a warning.
  The import at server start skips it and logs the warning. Restore the pack first, then upload.
- A pack that came with a plugin cannot be retired.

Do not retire or restore a pack while a new version of the server is being deployed: the old version ignores the mark, still shows the
sections and drops the mark when it saves. After a rollback to an older version, restore the retired packs and retire them again.
If retiring stops in the middle, the pack is still listed as active: retire it again.
