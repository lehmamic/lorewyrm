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
- `manifest.sources[].cover`: a picture in `images/` for the compendium, best portrait 3:4. Only who may read the source sees it. Without one the
  app draws a cover with the name of the book. This needs plugin API 1.47.
- `manifest.facets`: labels for filter values that the plugin does not name. A key that the plugin does not declare as a filter works only for the
  entries of this pack.
- `manifest.values`: [names for values and uses](#name-values-and-uses) that the plugin does not name. This needs plugin API 1.58.
- `books`: the text of a source, as chapters with sections in GitHub Markdown without HTML.
- `entries`: leave them out for a pack that is only a book.

| Link in a section | Meaning |
|---|---|
| `![alt](images/<file>)` | Image of the pack |
| `[Ember Dart](entry:<system>:<type>:<slug>)` | Opens the entry |
| `[Resting](section:<chapter>/<section>)` | Another section of the same book |
| `[Naps](section:<chapter>/<section>#<slug>)` | A heading in a section of the same book, also of the same section |

The slug is the one GitHub gives the heading: lower case, without punctuation, spaces as `-`, and `-1`, `-2` for a heading that is there again.
`## 30 feet down` is `30-feet-down`, also for a reader who sees metres. It is per language: a link in the `de` text names the `de` heading of
the target section, or the heading of the original language when the section has no `de` text. The import and `pack validate` report a heading
that does not exist. This needs plugin API 1.59.

A source of the kind `srd` is open for everyone. With chapters in `books` it is on the shelf as a readable book, with its `license` and
`attribution`.

### Explain a choice

A choice and each of its fixed options take a `description` next to the `label`, in every language of the pack. It shows without a click:

```json
{ "id": "bond", "type": "pick", "count": 1, "description": { "en": "Choose what ties you to the lantern." },
  "options": [{ "id": "oath", "label": { "en": "Oath" }, "description": { "en": "You swore to keep it burning." } }] }
```

This needs plugin API 1.19. Locks and texts that depend on the character come from a rule plugin, not from a pack.

### Name values and uses

A use or value that only your pack knows shows under its key, such as `lanternCharges`, until the pack names it. The keys are the
ones the plugin gets from your entries. Name them in the manifest, like the plugin does in its `values`:

```json
{ "manifest": { "values": { "lanternCharges": { "label": { "en": "Lantern charges", "de": "Laternenladungen" } } } } }
```

- Each name needs every language of the pack. It has only a `label`: limits, defaults and the rule entry stay with the plugin.
- The sheet, the rest dialog, print, the preview and MCP show it in the language of the reader.
- A name of the plugin wins, so a pack cannot rename a value of the plugin.
- When several packs name a key, an active pack wins over a retired one, then the first by id.

This needs plugin API 1.58.

### Short descriptions

An entry and a variant take a `summary` next to the `description`, a fixed option too:

```json
{ "summary": { "en": "Repeats whispers.", "de": "Wiederholt Geflüster." } }
```

- Plain text without Markdown, at most 300 characters per language, in every language of the pack or listed in `untranslated`.
- Popovers, lists and print show it. Without one the app shows the shortened beginning of the description, the page of an entry always shows the
  description.
- Who does not have the book sees no summary of it.

This needs plugin API 1.35.

### Word forms

Texts on a character sheet link the name of an entry. An entry and a variant give further forms of it, per language:

```json
{ "wordForms": { "de": ["Seilknotens", "Fussseilknoten"] }, "listForms": { "de": ["Knoten"] } }
```

- `wordForms` link like the name, everywhere. Use them for inflections, compounds and joined words. A form has at least four characters.
- `listForms` link only in a list of terms, such as the properties of a weapon. Use them for a short or common word.
- No language is required, and a language without forms takes none from another one.
- Who does not have the book gets no form of it.
- [`npm run links:compare`](08-development.md#compare-links) shows which links the word forms add, take or change in texts you have.

The rules are in the [plugin API](../src/packages/plugin-api/README.md#word-forms). This needs plugin API 1.37.

### Relationships between entries

The app shows what an entry belongs to and what belongs to it, such as the subclasses on a class, when the rule plugin of the system
declares it. A pack takes part by putting the named entries into the `data` of its entries, under the key of the facet:

```json
{ "id": "demo:song:low-tide", "type": "song", "data": { "choirs": ["ferry", "demo:choir:lantern"] } }
```

- Name an entry by its whole id, or by its slug. It can come from this pack, another pack or the compendium of the plugin.
- A reader sees only the entries of the books that are open to them. A name without an entry is left out.
- A facet of your own takes part in names and filters with `entryType` in the `facets` of the manifest, without `values`. It is no
  relationship on the page of an entry, which only a rule plugin declares.

Which keys take part, and the rules, are in the [plugin API](../src/packages/plugin-api/README.md#relationships-between-entries). This
needs plugin API 1.39.

### Names of entry types

The compendium, the search and the administration call the entry types what the rule plugin of the system names them in
`entryTypes`, with its icons and in its order. A pack declares nothing for it: it only uses the same `type`. A type that the
plugin does not name is shown by its id, such as "Weather sign" for `weather-sign`, after the named ones. Check a pack against
its plugin with `lorewyrm pack validate <folder> --plugin <folder>`.

The rules are in the [plugin API](../src/packages/plugin-api/README.md#names-and-icons-of-entry-types). This needs plugin API 1.41.

### Groups and order in lists

A rule plugin can group and order the entries of a type: groups by `tags`, the order inside a group by numbers in `data`. Give your entries
the tags and numbers that the plugin reads, or they are listed after the others. See the
[plugin API](../src/packages/plugin-api/README.md#groups-and-order-of-entries).

### Entries outside the default list

An entry with `"unlisted": true`, such as a generated variant of one item, is left out of the compendium list until a search or a filter
narrows it. Links and pickers show it as any other entry. See the
[plugin API](../src/packages/plugin-api/README.md#entries-outside-the-default-list). This needs plugin API 1.43.

### What a book does not have

An entry of a book with the id of an entry in the free rules (SRD) of the rule plugin needs only what the book has itself. Everything else
comes from the SRD, for everyone who has the book open:

| Part | Name in `omits` |
|---|---|
| Picture, tags, word forms, list forms | `image`, `tags`, `wordForms`, `listForms` |
| Rule parts | `choices`, `grants`, `rolls`, `progression`, `prerequisites`, `params`, `capacity`, `contents`, `rollTable` |
| Each top-level key of `data`, with its facet | `data.<key>`, or `data` for all |
| Each language of a text | `name.<language>`, `description.<language>`, `summary.<language>`, or without a language for all |

- **What the book has counts as a whole,** also when it holds less than the SRD. Lists and the values below a key of `data` are never mixed.
- An empty list, an empty object and an empty text count as missing.
- To leave a part out on purpose, name it in `omits`. It then stays as it is in the book instead of coming from the SRD:

```json
{ "id": "dnd-2024:monster:reed-stalker", "type": "monster", "name": { "en": "Reed Stalker" }, "omits": ["data.choices", "image", "description.de"] }
```

- A text is shown in the language of the reader from the book, else in that language from the SRD, else in the original language of the book.
- `untranslated` does not keep a language of the SRD out, `omits` does.
- Only the SRD fills a book. Between books the order of the campaign decides, and one book never shows parts of another. `unlisted` is
  decided by the book alone.
- The page of an entry says which text or picture comes from the SRD, with its source and license.
- Characters are calculated again when a part from the SRD changes.

`lorewyrm plugin preview --with <pack>` and `lorewyrm pack check-options` complete the entries in the same way. `omits` needs plugin API 1.49.

### Random tables

An entry with a `rollTable` is a table that the game master rolls in the compendium, and the result goes into loot. The shape and an example
are in the [plugin API](../src/packages/plugin-api/README.md#random-tables). This needs plugin API 1.54.

`pack validate` and the server refuse a table whose rows do not cover the dice exactly once, dice above the limits and tables that form a
circle. A table may name entries of another pack:

- `pack validate` warns about an entry that the pack does not have. With `--plugin <folder>` it knows the entries of the plugin, and it
  refuses a circle or a wrong target across both.
- The server compares with the installed packs. An entry that none has, or a `table` target without a `rollTable`, is a warning of the
  upload, and a circle across packs is refused.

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
npm run packs:validate -- <folder> --plugin src/systems/dnd-2024/dist --details
```

`inspect` writes an HTML report of what a pack contains, what is missing and what differs from another version:

```bash
node tooling/lorewyrm.ts inspect <folder> --with src/systems/dnd-2024/dist
node tooling/lorewyrm.ts inspect <folder> --compare production
```

The report of a book pack holds names from the book. Never publish it. All options are in the
[README of the CLI](../src/packages/cli/README.md#inspect-a-package).

### What a pack overrides and what comes from the SRD

With `--plugin <folder>` the command compares the pack with the free rules of the plugin and counts per [part](#what-a-book-does-not-have):

```
frost-ledger 1.0.0: 3 entries of a book also in the free rules of the plugin
  field        overridden  omitted  from the plugin
  data.season           1        1                1
  image                 1        0                1
```

| Column | Entries where the free rules have the part and |
|---|---|
| `overridden` | the book has it itself, also with the same content |
| `omitted` | the pack names it in `omits` |
| `from the plugin` | the book gets it from the free rules |

- `--details` adds the ids. The command names the pack, ids, parts and tags, never a value.
- A part that the free rules do not have is not listed, and entries that only the pack has are not counted.
- An entry with texts of several books counts in each column that holds for one of them.
- An `omits` that keeps nothing out is an error: the free rules do not have the part, the book has it itself, or a wider name covers it.
- **Lost tags:** the `tags` of a pack replace those of the plugin. When an entry thereby drops out of a choice that filters by such a tag, a
  warning names the entry and the tag. Add the tag to the pack, or name `tags` in `omits` to drop all on purpose. The check knows the
  `pick` choices in entries and workflows, not those that the code of a plugin builds. A pack with other tags on purpose keeps the warning.
- `--strict` makes every warning an error, for a build that has to stop.

## 4. Upload

Raise `manifest.version` for every change, also for a small one. Finish a sign-in in the Studio first, because both use the port 47813.

```bash
npm run packs:upload -- <folder> --target local
npm run packs:upload -- <folder> --target production --dry-run
npm run packs:upload -- <folder> --target production
```

The command checks the pack, opens the browser for the sign-in and uploads the pack. It also takes a zip or a rule plugin. With `--dry-run` the
server checks everything and writes nothing. `--details` adds the ids to the overview. `--strict` ends with exit code 1 after a warning. The
server has written the package by then, so use it together with `--dry-run`.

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
- `overview`: [what the pack overrides, omits and gets](#what-a-pack-overrides-and-what-comes-from-the-srd) from the installed version of its
  plugin, with the ids per part, the lost tags and the `omits` without an effect. The last one is a warning here, not an error, so that a pack
  the server took before stays valid when a new version of the plugin drops a part. A retired pack has no overview.

A dry run of a rule plugin gives the same overview for every installed pack of the system that is not retired, as `installedPacks`, compared
with the free rules in the uploaded package, also when a real upload would not import them, as for a prerelease or a lower version. So you see
before a release which packs lose a tag or get other parts.

A dry run of a rule plugin also tries to migrate every character and stat block of the system with an older `stateVersion`, with the code
of the real run. The command prints how many are ok, failed and, for characters, waiting for a locked book, then each failed id with its
state version and message. With a failure it ends with exit code 1
([ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md)). A content pack and a real upload run no trial.

For a pack with books the result also counts the changed and removed sections.

A book that several packs bring is shown with the chapters of the pack that was imported first. To show those of a new pack,
[retire](#8-retire-a-pack) the old one.

| Error | What to do |
|---|---|
| 403, or "no realm role" | Assign the role, then run the command again |
| 409 | The server knows this version with other content. Raise `manifest.version`. Only `-dev` versions such as `1.1.0-dev.1` may be overwritten |
| 413 | The archive is larger than 90 MB. Split the pack |
| 422 | The pack is invalid. Every problem is listed and nothing was written |
| 504, 524 or a lost connection | The import may still be running. Run the command again later, it should report `unchanged` |

A pack that comes with a [rule plugin](#rule-plugins) cannot be uploaded on its own, also not as a dry run: the answer is 422. Upload a new
version of the plugin instead. Once the highest version of the plugin is installed without the pack, you can upload it as a content pack.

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

The content is then open for everyone in that campaign. Revoking a book closes it at once. Outside a campaign administrators can read every
book without both steps.

## 7. Free rules in the D&D 2024 plugin

The plugin `dnd-2024` ships the SRD 5.2.1 as a content pack of its own, so characters work without a book pack. It lives in
[lehmamic/lorewyrm.plugins.dnd2024](https://github.com/lehmamic/lorewyrm.plugins.dnd2024), where its entries are maintained; `npm run plugins:fetch`
gets the release that this repository is tested with. To check that every option of a content pack can be chosen and every class can be played to
level 20, run in a clone of that repository after `npm ci`:

```bash
npx lorewyrm pack check-options <folder> --plugin .
```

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
with an unknown `kind` or condition is skipped. An entry with `armorRules` decides for itself. One
without it, or with an empty list, gets the rules of the [SRD entry](#what-a-book-does-not-have). When neither has the key, the rules in the
`armor-rules.json` of the plugin for that id apply. An entry that needs no rules although the SRD has some says both: `"armorRules": []` in `data` and
`"omits": ["data.armorRules"]`.

Martial Arts is decided per weapon: the SRD ends it while any other weapon is wielded, but in the app an equipped
weapon is one that is ready, not one in the hand.

Training with armor (`dnd-2024:proficiency:light-armor`, `medium-armor`, `heavy-armor`, `shields`), the required
`data.strength` and `data.stealthDisadvantage` of armor need no rules.

## 8. Retire a pack

Retire a pack when others replace it, under **Administration > Extensions**, which lists the installed rule plugins and
content packs and what they depend on. Retiring first shows how many entries and chapters no other active
pack has.

- Other packs take over the entries and books they also have. The rest leaves the lists and the shelf, but still resolves by id. Licenses and
  unlocks stay.
- Nothing is deleted. **Restore** brings the pack back. It is refused when its `replaces` conflicts with a pack uploaded since
  ([Rename an entry](#rename-an-entry)).
- Uploading a retired pack writes nothing and answers `unchanged` with a warning. Restore it first.
- A pack that came with a plugin cannot be retired. When the plugin no longer brings it, [upload it on its own](#5-read-the-result) first.
- Of a plugin at most two releases per major stay (0.x counts as major 1): the newest, and the highest that the newest published Studio can run when
  that is another one. The rest goes by itself after an install, at the start of the server and after a release of the Studio:

  - A replaced version waits until its characters and stat blocks are migrated. A failed one does not keep it. It is listed under
    **Administration > Migrations** and its stored values stay readable.
  - A Studio that can run no installed version asks for an update and shows the stored values.
  - The version kept for the Studio has to be deleted on its own, **Delete all unused versions** leaves it out. A replaced version that **Undo**
    brings back goes again within the hour.
  - When it is not known which plugin API the newest Studio can run, nothing goes. See [Studio release](05-studio-release.md#2-release-a-version).
  - A prerelease goes at the install of a higher version of its major that needs no newer API.
  - **Administration > Extensions** says why a second version is still there. Uploading a version that is gone writes nothing.
- Everything else is deleted by hand under **Administration > Clean up**:

  - What nothing uses goes at once: removed entries, removed layers, retired packs, images that nothing shows, and plugin versions that a higher one
    of the same major replaces or whose major no campaign stands on. **Undo** brings it back for 30 minutes through the message, and every deletion
    is in the log of the server.
  - What is still used stays. Choose a replacement and the references are rewritten in the background, as with `replaces`.
  - A reference holds only the id of an entry. So a retired pack or a removed layer counts as used only through entries that no active pack
    has any more, and the page lists only those.
  - Before you delete the last version of a major, take back the conversions to the next major that you do not want. A character without a campaign
    whose conversion is taken back later can be viewed but not changed until a version of its major is installed again.
  - The server guards against uploads during a clean up only within one process. Do not clean up while a new version rolls out.
  - A retired pack that lost entries cannot be restored any more. Upload it again to use it.

Do not retire or restore a pack during a deploy. If retiring stops in the middle, the pack is still listed as active. Retire it again.
