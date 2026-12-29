# Import: wiki and prototype campaigns

One command imports a Markdown wiki (Elarion) and campaigns of the prototype into a running server. It signs in as you and uses the GraphQL
endpoint, so everything belongs to you and all rules of the server apply.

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
| `--language` | Language of the source, `de` or `en`. Default: your language in the app, `en` when that is neither of both |
| `--dry-run` | Signs in and compares, writes nothing |

The browser opens for the sign-in. Finish a sign-in in the Studio first, because both use the port 47813.

`npm run import:seed` fills a local server from `seed/`, a small invented world with one campaign. A second one is skipped,
because its rule system Mausritter is not active. The seed is English.

## Languages

An article has one text per language: name, aliases, short description, content, role and the texts of an NPC. A run writes and
compares only the texts in its language, and says which one that is. Nothing is translated.

A run in a second language, with a translated source at the same paths, adds a text to each article. The texts in other languages
stay. Everything else belongs to the article or is not an article, and the source wins as usual: category, parent, references,
scene transitions with their conditions, stat blocks, loot and order. Names of worlds, campaigns and sessions have one language.

A wrong `--language` is not undone by another run: it adds a second copy. Run `--dry-run` first when you are not sure.

## Running it again

**The source wins.** Changes made in the app to an imported article, scene or stat block are lost when they differ from the source. For an article
this means its text in the language of the run. `--dry-run` lists them first.

- Imported articles and stat blocks are found by a source key, also after they were renamed. The content of everything without a key stays
  untouched.
- No article is deleted. One that is missing in the source is only reported.
- A moved file counts as a new article. An article deleted in the app comes back as a new one.
- Worlds and campaigns are found by name and never changed. After you rename one in the app, the next run creates a new one. For a world,
  pass the new name with `--world`.
- A run that stopped halfway is completed by the next one.
- The status is set only when an article is created. The import never publishes: `canon` and `published` become a draft, `ready` stays ready and hidden.

## What is mapped

The report warns about what was left out or not found. Texts that are too long are shortened. An NPC role over 200 characters is shortened in the
role field without a warning.

| Source | Becomes |
|---|---|
| Wiki file | Article of the world. `title`, `description`, `category`, `status` and `aliases` are mapped, and `seat` for organisations, military and formations. Files `*.en.md` and `_*` are skipped. The parent is the `index.md` of the folder |
| Campaign of the prototype | Campaign with party, rhythm and colour. It is skipped while its rule system is not active |
| Document | Article of the campaign, with the edits made in the prototype. Open points become a checklist under `## Offen` |
| Scene | Article of the category scene with its transitions |
| NPC | Article of the category person. Open points, stat block texts that say more than the name, and loot texts over 200 characters go into the secret |
| Faction and location of an NPC | References, when an article with this name exists in the campaign or the world. Otherwise text at the top of the content |
| Stat block of an NPC | An own stat block or a monster of the compendium. Unlock its book in the campaign first |
| Loot | Compendium entry when its id exists, otherwise text |
| D&D stat block | Stat block of the campaign |
| Relative link | Link between the articles. A link without an imported target becomes plain text, a relative image is removed |

An unknown category or status in the wiki stops the import before anything is written.

## Add a type

1. Write an importer in `tooling/import/<type>-importer.ts` (type `Importer`). A type that is an article uses `syncArticles` with its own
   source key prefix.
2. Add it to the list in `tooling/import/importers.ts`. The importers run in this order.
3. Add tests next to the code (`npm run test:tooling`) and a sample to `seed/`. `SeedImportTests` imports it.
