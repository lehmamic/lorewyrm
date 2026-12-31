# Install a rule system

An administrator uploads a rule plugin or a content pack to the running server. The rule system can then be chosen for new campaigns.

## Sub-features

- `package-check` checks a package without writing anything.
- `package-upload` installs it. The same version with the same content changes nothing.
- `package-facets` lets existing entries be filtered by what a new plugin declares, without importing their pack again.
- `pack-layers` adds a second content pack that shares an entry and a book with an installed one.
- `plugin-compendium` brings the free rules of a plugin into the compendium, for everyone.
- `plugin-book` puts the chapters of these rules on the shelf, with their attribution.
- `package-rename` renames entries with `replaces`, also an opponent of an encounter and its fight, runs the rewriting of references and takes it back.
- `package-rights` refuses everybody who is neither administrator nor package publisher.
- `package-superseded` converts what is stored after an install and keeps a former version only for the published Studio.
- `package-trial` says before an install whether a new version can migrate the stored characters and stat blocks, and writes nothing.

## How to get to it (user POV)

- `lorewyrm upload <folder> --target local|production`, or in this repository `npm run packs:upload`. It signs in and sends a zip.
- Any other program: `POST /admin/packages`, with `?dryRun=true` to check only. `/admin/content-packs` takes content packs only.
- `lorewyrm plugin dev --target local` uploads after every change.
- `lorewyrm upload <folder> --dry-run` before a release: it prints the trial migration and ends with exit code 1 on a failure.
  `--details` names the entries behind its numbers, `--strict` also fails on a warning.
- The folder in `Compendium:PackPath`, which the server reads at its start. This is how the sample packs get in.
- There is no page for it. `Administration` in `Areas` lists the installed plugins and packs under `Extensions` and a rename under `Migrations`.

## Driving it with verify.ts

Preconditions: none. `@<folder>` builds and zips the package with the code of `lorewyrm upload` and sends it as `admin`. Run this journey after 1 to 27 of
the order in `README.md`: it adds a rule system to the wizard.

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
graphql { searchBooks(systemId: "dnd-2024", search: "nobody reads") { totalCount } }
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
click in tablist "Entry types" tab "Books"
see tabpanel "Books"
url "/compendium/books?system=mausritter"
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

- **Rename an entry.** A world names one in a link, an encounter and its running fight have another as an opponent. The next version of the pack gives it a new id, and the old one is refused while the entry
  is still there.

```steps admin
http POST /admin/packages @tooling/verify/fixtures/content-packs/daggerheart-curios
answer "\"status\": \"imported\""
graphql mutation { createWorld(input: { world: { kind: OWN, name: "Rename Shore", description: "At the gate hangs a [whistle](entry:daggerheart:item:tin-whistle).", appearance: { color: AMBER } } }) { world { id updatedAt } errors { ... on Error { message } } } }
keep shore createWorld world id
answer "\"updatedAt\": null"
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Hound Hills", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "Hunt of the hounds", ruleSystemId: "daggerheart", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id } errors { ... on Error { message } } } }
keep hunt createCampaign campaign id
graphql mutation { createSession(input: { campaignId: "<hunt>", title: "Night of the hounds" }) { session { id } errors { ... on Error { message } } } }
keep night createSession session id
graphql mutation { createEncounter(input: { campaignId: "<hunt>", title: "Kennel", sessionId: "<night>" }) { encounter { id } errors { ... on Error { message } } } }
keep kennel createEncounter encounter id
graphql mutation { changeEncounterCombatants(input: { id: "<kennel>", combatants: [{ name: "Ash Hound", entryId: "daggerheart:adversary:ash-hound", side: ENEMY, quantity: 2 }, { name: "Old Grey", entryId: "daggerheart:adversary:ash-hound", side: ENEMY, quantity: 1 }] }) { encounter { combatants { name } } errors { ... on Error { message } } } }
answer "Ash Hound"
graphql mutation { startSessionFight(input: { id: "<night>", encounterId: "<kennel>" }) { session { run { fights { fighters { name number } } } } errors { ... on Error { message } } } }
answer "Ash Hound"
http POST /admin/packages?dryRun=true @tooling/verify/fixtures/content-packs/daggerheart-curios-renamed
answer "\"status\": \"updated\""
graphql { compendiumEntriesByIds(ids: ["daggerheart:item:tin-whistle"]) { id name } }
answer "Tin Whistle"
http POST /admin/packages @tooling/verify/fixtures/content-packs/daggerheart-curios-renamed
answer "\"status\": \"updated\""
graphql { compendiumEntriesByIds(ids: ["daggerheart:item:tin-whistle"]) { id name replacedIds } }
answer "\"id\": \"daggerheart:item:reed-flute\""
answer "\"name\": \"Reed Flute\""
signin
goto /compendium/entries/daggerheart%3Aitem%3Atin-whistle
see h1 "Reed Flute"
shot old-id
```

- **The opponent** carries the new name in the encounter and in the fight. A name that somebody chose stays, in the
  fight with the number it has among the opponents of the same entry.

```steps admin
goto /campaigns/<hunt>/encounters/<kennel>
see h2 "Kennel"
see first text ="Cinder Hound"
see first text ="Old Grey"
gone text "Ash Hound"
shot renamed-opponent
goto /campaigns/<hunt>/sessions/<night>/run
click button "Run initiative: Kennel"
see listitem "Cinder Hound 1"
see listitem "Cinder Hound 2"
see listitem /^Old Grey/
gone text "Ash Hound"
shot renamed-fighters
mcp list_campaigns
keep hunting "Hunt of the hounds" id
mcp list_encounters {"campaignId":"<hunting>"}
answer "Cinder Hound"
answer "Old Grey"
lacks "Ash Hound"
```

- **The run** rewrites the link and the opponents and leaves the date of the world as it was.

```steps admin
goto /worlds
click in navigation "Areas" link "Administration"
click in navigation "Administration sections" link "Migrations"
text row /daggerheart-curios 1\.1\.0/ "Entry ids replaced"
text row /daggerheart-curios 1\.1\.0/ "Finished"
click link "daggerheart-curios 1.1.0"
see h2 "daggerheart-curios 1.1.0"
text row /tin-whistle/ "daggerheart:item:reed-flute"
text region "daggerheart-curios 1.1.0" "3 converted"
shot run
graphql { world(id: "<shore>") { description updatedAt } }
answer "entry:daggerheart:item:reed-flute"
answer "\"updatedAt\": null"
```

- **Take it back.** The old id is in the text again and still leads to the new entry.

```steps admin
click button "Take back"
see in alertdialog text "3 documents get their old ids back."
shot take-back
click in alertdialog button "Take back the run"
see first text ="Taken back"
reload
gone button "Take back"
graphql { world(id: "<shore>") { description } }
answer "entry:daggerheart:item:tin-whistle"
graphql { compendiumEntriesByIds(ids: ["daggerheart:item:tin-whistle"]) { name } }
answer "Reed Flute"
graphql { node(id: "<kennel>") { ... on Encounter { combatants { name entryId } } } }
answer "daggerheart:adversary:ash-hound"
answer "Cinder Hound"
lacks "Ash Hound"
graphql { node(id: "<night>") { ... on Session { run { fights { fighters { name number groupKey } } } } } }
answer "daggerheart:adversary:ash-hound"
answer "Cinder Hound"
lacks "Ash Hound"
```

- **A former version to try the next one against.** It has no hook `migrate`.

```steps admin
http POST /admin/packages @tooling/verify/fixtures/plugins/migrating-former
answer "\"status\": \"imported\""
```

- **A character and a stat block of it.**

```steps gm
graphql mutation { startOwnCharacter(input: { ruleSystemId: "migrating" }) { character { id } errors { ... on Error { message } } } }
keep sound startOwnCharacter character id
graphql mutation($draft: SaveCharacterDraftInput!, $complete: CompleteCharacterWorkflowInput!) { saveCharacterDraft(input: $draft) { errors { ... on Error { message } } } completeCharacterWorkflow(input: $complete) { errors { ... on Error { message } } } } variables {"draft":{"id":"<sound>","stepId":"values","name":"Trial Tansy","state":"{\"systemId\":\"migrating\",\"level\":1,\"values\":{\"might\":9},\"choices\":{},\"entries\":[{\"id\":\"migrating:origin:hills\"}]}"},"complete":{"id":"<sound>"}}
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Trial hills", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "Trial of the hills", ruleSystemId: "migrating", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id } errors { ... on Error { message } } } }
keep trial createCampaign campaign id
graphql mutation { createStatblock(input: { campaignId: "<trial>", name: "Trial Sentry", data: "{\"toughness\":5}" }) { statblock { id } errors { ... on Error { message } } } }
```

- **Trial without a failure.** The real command ends with 0.

```steps admin
cli upload src/packages/plugin-api/fixtures/plugins/migrating --dry-run
answer "Characters: 1 ok, 0 failed, 0 waiting for a book"
answer "Stat blocks: 1 ok, 0 failed"
answer "Dry run: nothing was written."
answer "exit code 0"
```

- **A character the new version refuses.**

```steps gm
graphql mutation { startOwnCharacter(input: { ruleSystemId: "migrating" }) { character { id } errors { ... on Error { message } } } }
keep broken startOwnCharacter character id
graphql mutation($draft: SaveCharacterDraftInput!, $complete: CompleteCharacterWorkflowInput!) { saveCharacterDraft(input: $draft) { errors { ... on Error { message } } } completeCharacterWorkflow(input: $complete) { errors { ... on Error { message } } } } variables {"draft":{"id":"<broken>","stepId":"values","name":"Trial Bramble","state":"{\"systemId\":\"migrating\",\"level\":1,\"values\":{\"might\":9},\"choices\":{},\"entries\":[{\"id\":\"migrating:origin:hills\"}],\"data\":{\"unmigratable\":true}}"},"complete":{"id":"<broken>"}}
```

- **Trial with a failure.** The command names the character by id, not by name, and ends with 1.

```steps admin
refused "Characters: 1 ok, 1 failed, 0 waiting for a book" cli upload src/packages/plugin-api/fixtures/plugins/migrating --dry-run
answer "Stat blocks: 1 ok, 0 failed"
answer /Failed character [0-9a-f-]{36} \(state version 1\.0\.0\): .*This character cannot be migrated\./
answer "exit code 1"
lacks "Trial Bramble"
lacks "Trial Tansy"
```

- **Nothing was written.** The former version is still installed, the characters are as before and not held.

```steps gm
graphql { character(id: "<sound>") { stateVersion state migrationHold { reason } } }
answer "\"stateVersion\": \"1.0.0\""
answer "might"
answer "\"migrationHold\": null"
graphql { character(id: "<broken>") { stateVersion migrationHold { reason } } }
answer "\"stateVersion\": \"1.0.0\""
answer "\"migrationHold\": null"
```

```steps admin
graphql { migrationRuns { ruleSystemId targetVersion } }
lacks /"migrating",\s+"targetVersion": "1\.1\.0"/
```

- **Install it.** The run converts one character and lists the other. The former version stays for the published Studio and counts as unused.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/migrating
answer "\"status\": \"imported\""
goto /admin/migrations
text row /Migrating \(fixture\) 1\.1\.0/ "Finished"
click link "Migrating (fixture) 1.1.0"
text row /Trial Bramble/ "This character cannot be migrated."
goto /admin/extensions
text row /^Migrating \(fixture\)/ "+1 more version"
text row /^Migrating \(fixture\)/ "Kept for Studio 0.10.0"
click link "Migrating (fixture)"
text row /^1\.0\.0/ "Kept for Studio 0.10.0, which cannot run a newer version yet."
shot kept-for-studio
goto /admin/cleanup
text row /Migrating \(fixture\) 1\.0\.0/ "Kept for Studio 0.10.0"
see button "Delete Migrating (fixture) 1.0.0"
gone button "Delete Migrating (fixture) 1.1.0"
```

```steps gm
graphql { character(id: "<sound>") { stateVersion } }
answer "\"stateVersion\": \"1.1.0\""
graphql { character(id: "<broken>") { stateVersion state migrationHold { reason } } }
answer "\"stateVersion\": \"1.0.0\""
answer "might"
answer "\"reason\": \"FAILED\""
```

## Gotchas

- `lorewyrm upload` signs in as the package publisher, as in CI. The sign-in in the browser is not driven.
- Not driven: a trial of a new major and one with a locked book.
- `tooling/verify/studio-release.ts` stands in for the newest release of the Studio, which runs plugins up to API 1.11.
- A changed package needs a new version. The same version with other content is refused with 409, except a `-dev` version, which is replaced.
- Entries and chapters belong to a pack. A second pack never changes those of the first, and a book shows the pack imported first (for the
  SRD the one of the plugin). The second pack is invented and lies in `tooling/verify/fixtures/content-packs/`, because the server imports
  everything in `src/packages/plugin-api/fixtures/content-packs/` at its start.
- A newer version replaces the older ones of its major version, once the run is finished and the published Studio does not need them.
  `fill-a-gap` drives a version that goes. Uploading an old one again answers `unchanged` with a warning.
- A rename starts its run once. A second launch is needed to drive it again, the pairs stay with the earlier run even after taking it back.
