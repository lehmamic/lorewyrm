# Import: wiki and prototype campaigns

One command brings the content of a Markdown wiki (Elarion) and campaigns of the prototype into a running server. It
signs in as you and uses the GraphQL endpoint, so everything belongs to you and all rules of the server apply. Reasons:
[ADR-007](14-decision-log/adr-007-import-through-the-api-with-source-keys.md).

Private world and campaign content never goes into this repository. The command reads it from local folders.

## Run it

```bash
npm run import -- --target local --dry-run \
  --wiki ~/Data/Repositories/elarion/src/content/world \
  --prototype ~/Data/Repositories/DM-Tool/prototype
```

| Option | Meaning |
|---|---|
| `--target` | `local` (default) or `production` |
| `--wiki` | Content folder of the wiki. At least one of `--wiki` and `--prototype` is required |
| `--prototype` | Folder `prototype` with `data/campaign.json` and `workspace/state.json` |
| `--world` | Name of the world. Default: the title of the wiki, for a campaign its own world |
| `--campaign` | Campaign id in the prototype, repeatable. Default: `camp:wiederkehr` |
| `--dry-run` | Signs in and compares, writes nothing |

The browser opens for the sign-in; close a Studio sign-in first, both use the port 47813. `LOREWYRM_ISSUER` and
`LOREWYRM_API_URL` override the addresses of the target, `DMTOOL_ACCESS_TOKEN` replaces the sign-in (tests).

`npm run import:seed` fills a local server from `seed/`, a small invented world with one campaign. `SeedImportTests`
imports the same files.

## Running it again

The source wins. Every imported article and stat block carries a source key, so a later run finds it even after it was
renamed.

- A changed article or stat block is overwritten. **Changes made in DM Tool to an imported one are lost** when they differ
  from the source; `--dry-run` lists them first.
- An article that is missing in the source is reported and stays. A moved file counts as a new article.
- Aliases are overwritten only when the source has the field `aliases`; an empty one clears them.
- A seat that was set by hand is cleared when the source has none. A seat the source names but that is not found stays as
  it is, with a warning. Other references are kept.
- An article deleted in DM Tool comes back as a new one. The deleted one cannot be
  restored while the new one exists.
- Articles without a source key are never changed. They only move behind the imported ones when those get a new order.
- An existing world or campaign is found by its name and never changed. After you rename it in DM Tool, the next run
  creates a new one; name a renamed world with `--world`.
- A run that stopped halfway is completed by the next one.

## What is mapped

**Wiki.** Every `.md` file except `*.en.md` and files with a leading `_`. The parent is the `index.md` of the folder, or
of the next folder above; first-level folders and files in the root are top level. `title`, `description`, `category`,
`status`, `seat` and `aliases` (a list or one name) are mapped, other fields are left out and named once in the report.
An unknown category or status stops the import before anything is written. `canon` and `published` become a draft, with one
warning for all of them: the import never publishes. The status is set only when an article is created; later runs keep the
one in DM Tool.

**Prototype.** The campaign with party, rhythm and colour, and its documents with the edits made in the prototype.
Open points become a checklist under `## Offen` and replace an older section with them in the text. A child of a skipped
document moves up to the next imported one. A campaign is skipped with a message while its rule system is not active
(Mausritter).

**NPCs.** An NPC becomes a `Person` article of the campaign with the prototype id as source key.

- The role becomes the short description and the role of the person, there shortened to 200 characters. A role over 300
  characters is also shortened in the short description, with a warning, and goes to the top of the content in full.
  Without a role in the source, one set in DM Tool is kept.
- Faction and location become the references `faction` and `location`: first the linked article, then the article with this name in the campaign, then
  in the world. For the name also the part before the first comma counts. A text without an exact match goes to the top
  of the content, with a warning.
- The stat block is an own one or a monster of the compendium. An unknown monster, or one in a book that is locked in
  the campaign, is a warning; unlock the book and import again. A stat block text that says more than the name of the
  monster goes into the secret, like the open points.
- Loot becomes free text, or a compendium entry when its id exists. A single text is split at commas, but not inside
  brackets or numbers. A loot text over 200 characters is shortened, with a warning, and goes into the secret in full.
- A stat block or loot set in DM Tool is kept when the source has none. The import never publishes an NPC and never
  hides one. `phase` and `relationIds` are left out and counted in the report.

**Scenes.** A scene becomes an article of the category scene, with its parent, its order and its transitions. Documents
below a scene stay below it. Transitions are written after all articles exist. One to a missing document, to something
that is not a scene or to the scene itself is left out, two to the same scene are merged and a condition over 300
characters is cut, each with a warning. The source wins here too: **transitions changed in DM Tool on an imported scene
are overwritten by the next run.**

**Stat blocks.** The D&D stat blocks of the campaign with the prototype id as source key. German and English sizes and
skills become the ids of the rule plugin, a missing challenge rating becomes 0. An unknown size, skill, value or field
is named as a warning and left out, like the reference to the monster it was copied from. A base that was set in DM Tool
is kept.

**Links.** Relative links between articles become links in DM Tool, also from a campaign into the wiki. A link without
an imported target becomes plain text and a relative image is removed, each with a warning.

## Add a type

Write one importer (`tooling/import/<type>-importer.ts`, type `Importer`) and add it to the list in
`tooling/import/importers.ts`. Importers run in this order and share the context: API client, sources, and the worlds
and campaigns that are already resolved. A type that is an article uses `syncArticles` with its own source key prefix.
Tests are next to the code in `tooling/import/` (`npm run test:tooling`); add a sample to `seed/`.
