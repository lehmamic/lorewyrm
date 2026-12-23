# Install a rule system

An administrator uploads a rule plugin or a content pack to the running server. The rule system can then be chosen for new campaigns.

## Sub-features

- `package-check` checks a package without writing anything.
- `package-upload` installs it. The same version with the same content changes nothing.
- `package-facets` lets existing entries be filtered by what a new plugin declares, without importing their pack again.
- `pack-layers` adds a second content pack that shares an entry and a book with an installed one.
- `plugin-compendium` brings the free rules of a plugin into the compendium, for everyone.
- `plugin-book` puts the chapters of these rules on the shelf, with their attribution.
- `package-rights` refuses everybody who is neither administrator nor package publisher.

## How to get to it (user POV)

- `lorewyrm upload <folder> --target local|production`, or in this repository `npm run packs:upload`. It signs in and sends a zip.
- Any other program: `POST /admin/packages`, with `?dryRun=true` to check only. `/admin/content-packs` takes content packs only.
- `lorewyrm plugin dev --target local` uploads after every change.
- The folder in `Compendium:PackPath`, which the server reads at its start. This is how the sample packs get in.
- There is no page for it.

## Driving it with verify.ts

Preconditions: none. `@<folder>` builds and zips the package with the code of `lorewyrm upload` and sends it as `admin`. Run this journey after the others, only
`retire-content-pack`, `open-every-page` and `order-books` come after it: it adds a rule system to the wizard.

- **Only for administrators.**

```steps gm
refused "403" http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/daggerheart
```

- **A pack before its plugin.** Its entries are there, but nothing says what they can be filtered by.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/upload-packs/daggerheart-sample
answer "\"status\": \"imported\""
graphql { compendiumFilters(systemId: "daggerheart", type: "adversary") { types { type count } facets { label } } }
answer /"facets": \[\]/
```

- **Check only.** The server says what would happen, the rule system and the filters stay as they were.

```steps admin
http POST /admin/packages?dryRun=true @src/packages/plugin-api/fixtures/plugins/daggerheart
answer "\"status\": \"imported\""
graphql { compendiumFilters(systemId: "daggerheart", type: "adversary") { facets { label } } }
answer /"facets": \[\]/
graphql { ruleSystems { id status } }
answer /"daggerheart",\s+"status": "PLANNED"/
```

- **Install it.** A second upload changes nothing.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/daggerheart
answer "\"status\": \"imported\""
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/daggerheart
answer "\"status\": \"unchanged\""
graphql { ruleSystems { id status } }
answer /"daggerheart",\s+"status": "ACTIVE"/
```

- **Filter what was there before.** The plugin declares the tier of an adversary, the pack does not.

```steps admin
graphql { compendiumFilters(systemId: "daggerheart", type: "adversary") { facets { label values { label count } } } }
answer /"label": "Tier 1",\s+"count": 1/
graphql { compendiumEntries(systemId: "daggerheart", facets: [{ key: "tier", values: ["2"] }]) { nodes { name } } }
answer "Glass Warden"
lacks "Ash Crawler"
```

- **A second pack for the same book.** The result names the entry of the other pack that got a layer, also when it only checks.

```steps admin
http POST /admin/packages?dryRun=true @tooling/verify/fixtures/content-packs/dnd-2024-second-sample
answer /"extendedIds": \[\s+"dnd-2024:spell:ember-dart"\s+\]/
graphql { compendiumEntriesByIds(ids: ["dnd-2024:spell:lantern-hum"]) { name } }
lacks "Lantern Hum"
http POST /admin/packages @tooling/verify/fixtures/content-packs/dnd-2024-second-sample
answer "\"status\": \"imported\""
answer /"extendedIds": \[\s+"dnd-2024:spell:ember-dart"\s+\]/
graphql { compendiumEntriesByIds(ids: ["dnd-2024:spell:lantern-hum"]) { name } }
answer "Lantern Hum"
```

- **The book stays that of the first pack.** Shelf, reader and search do not know the chapters of the second one.

```steps admin
graphql { readableBooks(systemId: "dnd-2024") { bookId chapters { sections { sectionId title } } } }
answer "\"sectionId\": \"deep-caves\""
lacks "only-second"
lacks "Casting in the second pack"
graphql { bookSection(bookId: "dnd-2024:sample-book", chapterId: "magic", sectionId: "only-second") { title } }
answer "\"bookSection\": null"
graphql { searchBooks(systemId: "dnd-2024", search: "moonlit") { totalCount } }
answer "\"totalCount\": 0"
```

- **A plugin with its own compendium.** Its free rules are open to a player, also without a campaign.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/mausritter
answer "\"packId\": \"mausritter-srd\""
```

```steps player
signin
goto /compendium?system=mausritter
see h1 "Compendium"
see text /^The free rules of every rule system/
click link "Acorn Helmet"
see h1 "Acorn Helmet"
see text "The cap of an acorn"
shot free-rules
mcp search_compendium {"systemId":"mausritter","search":"Eichelhelm"}
answer "Acorn Helmet"
```

- **The free rules as a book.** The same player reads and searches it without a campaign, but cannot see the licensed books.

```steps player
goto /compendium?system=mausritter
click in main link "Books"
see h1 "Books"
see text /^The free rules of every rule system/
see link "CC BY 4.0"
see text /^Invented rules of the test plugin/
shot free-shelf
click link /^Free rules \(fixture\)/
see h1 "Light underground"
see link "CC BY 4.0"
click link "Resting"
see h1 "Resting"
shot free-reader
click link "All books"
fill searchbox "Search in all books" "whiskerbell"
click in list "Search results" link "Resting"
see h1 "Resting"
graphql { readableBooks(systemId: "dnd-2024") { bookId } }
answer "dnd-2024:sample-srd"
lacks "dnd-2024:sample-book"
```

- **Proof.** A game master can choose it for a new campaign.

```steps gm
signin
goto /
click first link "New campaign"
see h1 "New campaign"
click combobox /World/
click option "Thalmere"
click button "Next"
fill textbox /^Name/ "Ember and ash"
click combobox /Rule system/
click option "Daggerheart"
click button "Next"
see h2 "Party"
shot chosen
```

## Gotchas

- `lorewyrm upload` itself is not driven: it signs in at Keycloak. The package and the endpoint are the same.
- A changed package needs a new version. The same version with other content is refused with 409, except a `-dev` version, which is replaced.
- Entries and chapters belong to a pack. A second pack never changes those of the first, and a book shows the pack imported first (for the
  SRD the one of the plugin). The second pack is invented and lies in `tooling/verify/fixtures/content-packs/`, because the server imports
  everything in `src/packages/plugin-api/fixtures/content-packs/` at its start.
- A newer version replaces the older ones of its major version. Uploading an old one again answers `unchanged` with a warning.
