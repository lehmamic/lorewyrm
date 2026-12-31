# Read what a book does not have from the free rules

A book shows what it has itself. What it lacks, such as a picture, a translation or a value, comes from the free rules (SRD) of the rule system, and
the entry says so with the source and its license.

## Sub-features

- `completion-text` shows the name and the text in the language of the reader, though the book has only another one.
- `completion-image` shows the picture of the free rules, unless the book has its own.
- `completion-notice` names the shown parts with source, license and attribution.
- `completion-omits` keeps out what the pack leaves out on purpose.
- `completion-search` finds, filters and counts with the completed entry.
- `completion-overview` tells who uploads a pack which parts it overrides, omits and gets from the free rules.
- `completion-locked` changes nothing for who does not have the book.

## How to get to it (user POV)

- An entry page in the `Compendium`, an entry beside the page and the popover of a link.
- Search, filters and lists of the compendium.
- Agents over MCP.
- The answer of an upload, and `lorewyrm pack validate <pack> --plugin <plugin>`.

## Driving it with verify.ts

Preconditions: none. It installs the test plugin `glass-orchard` and a content pack with a book that lacks parts.

- **The free rules and the book,** and a campaign that has not unlocked it.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/glass-orchard
answer /"status": "(imported|updated|unchanged)"/
http POST /admin/packages @tooling/verify/fixtures/content-packs/glass-orchard-frost-ledger
answer /"status": "(imported|updated|unchanged)"/
answer /"overview": \{\s+"packId": "glass-orchard-frost-ledger"/
answer /"field": "data.season",\s+"overridden": \[\s+"glass-orchard:spell:moss-cradle"\s+\],\s+"omitted": \[\s+"glass-orchard:spell:windfall"/
http POST /admin/packages?dryRun=true @src/packages/plugin-api/fixtures/plugins/glass-orchard
answer /"installedPacks": \[[^]*"packId": "glass-orchard-frost-ledger"/
cli upload tooling/verify/fixtures/content-packs/glass-orchard-frost-ledger --dry-run
answer /data\.season +1 +1 +1/
cli upload src/packages/plugin-api/fixtures/plugins/glass-orchard --dry-run
answer /glass-orchard-frost-ledger 1\.0\.0: 3 entries of a book[^]*data\.season +1 +1 +1/
```

```steps gm
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Rime Vale", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "Under frost", ruleSystemId: "glass-orchard", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id world { worldId } } errors { ... on Error { message } } } }
keep frost createCampaign campaign id
keep rime createCampaign campaign world worldId
```

- **Without the book** only the free rules show.

```steps gm
signin
goto /campaigns/<frost>/compendium/entries/glass-orchard%3Aspell%3Afrost-guard
see h1 "Frost Guard"
see in main text /^A ring of rime/
gone text /The ledger/
gone complementary "Added from the SRD"
shot without-book
```

- **Unlock the book.** The text is that of the book, the picture that of the free rules, and the notice says so.

```steps admin
signin
click in navigation "Areas" link "Administration"
click link "The Frost Ledger"
click button "Show everyone"
click in group "Greta Gamemaster" switch "The Frost Ledger"
settle
```

```steps gm
goto /campaigns/<frost>/settings
click in region "Books" switch "The Frost Ledger"
settle
goto /campaigns/<frost>/compendium/entries/glass-orchard%3Aspell%3Afrost-guard
see in main text "The ledger keeps the frost out of a whole row of trees."
see in main img "A moon over hills"
see in main text /^Source: frost-ledger, page 12/
see in main complementary "Added from the SRD"
see in main text /^Not in the book, from .*Image, Rule values/
see in main link "CC BY 4.0"
shot completed
```

- **The picture of the book wins,** and what the pack omits stays away.

```steps gm
goto /campaigns/<frost>/compendium/entries/glass-orchard%3Aspell%3Amoss-cradle
see in main img "Moss"
gone complementary "Added from the SRD"
shot own-picture
goto /campaigns/<frost>/compendium/entries/glass-orchard%3Aspell%3Awindfall
see h1 "Windfall"
gone in main text "Autumn"
shot omitted
```

- **German, dark and on a phone.** The free rules bring the name and the text, and the list finds them.

```steps gm
goto /settings/appearance
click radio "Dark"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<frost>/compendium/entries/glass-orchard%3Aspell%3Afrost-guard
see h1 "Frostwache"
see in main text /^Ein Ring aus Reif/
see in main text /^Nicht im Buch, aus .*Name, Beschreibung, Bild, Regelwerte/
shot completed-german-dark
size 390 844
unscrolled main
shot completed-phone
size 1440 900
goto /campaigns/<frost>/compendium?type=spell&q=frostwache
see link "Frostwache"
shot found-german
goto /settings/appearance
click radio "Hell"
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
```

- **Agents** get the same, and know which parts it are.

```steps gm
mcp list_campaigns
keep frostuuid "Under frost" id
mcp get_compendium_entries {"ids":["glass-orchard:spell:frost-guard"],"locale":"de","campaignId":"<frostuuid>"}
answer "Ein Ring aus Reif"
answer "description.de"
mcp search_compendium {"systemId":"glass-orchard","search":"Frostwache","locale":"de","campaignId":"<frostuuid>"}
answer "\"totalCount\": 1"
```

- **Who does not have the book** sees nothing of it.

```steps player
graphql { compendiumEntriesByIds(ids: ["glass-orchard:spell:frost-guard"]) { description completion { parts } } }
answer "A ring of rime"
lacks "ledger"
```

- **The start state again:** no campaign or world, and the book assigned to nobody.

```steps admin
goto /admin/books/glass-orchard%3Afrost-ledger
click in group "Greta Gamemaster" switch "The Frost Ledger"
see first text "Revoked The Frost Ledger from Greta Gamemaster"
settle
```

```steps gm
graphql mutation { deleteCampaign(input: { id: "<frost>" }) { errors { ... on Error { message } } } }
graphql mutation { deleteWorld(input: { id: "<rime>" }) { errors { ... on Error { message } } } }
```

## Gotchas

- The notice names only what the page shows. Tags, word forms and the rows of a random table from the free rules are not in
  it, agents get the whole list. In the popover of a link the notice has no attribution.
- Not driven: characters that are calculated again after an update of the free rules. It needs a second version of the plugin, and tests cover it.
