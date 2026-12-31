# Retire a content pack

An administrator takes a content pack out of use that others replace. Other packs take over, nothing is deleted, and the pack can be restored.

## Sub-features

- `pack-list` lists the installed packs with their state.
- `pack-preview` says how many entries and chapters disappear.
- `pack-retire` retires a pack, with undo.
- `pack-restore` brings it back.
- `pack-replacement` starts the rewriting of references once the pack that still had an old id is gone.
- `pack-no-revival` keeps it retired when it is uploaded again.
- A pack whose entries were deleted under `Clean up` cannot be restored, an upload brings it back. See `clean-up-compendium.md`.
- `pack-book-gone` takes a book out of every list when no active pack brings it.
- `pack-of-plugin` keeps a pack that came with a plugin: it cannot be retired or uploaded on its own.
- `pack-retire-rights` refuses everybody who is no administrator.

## How to get to it (user POV)

- Administrator: `Administration` in `Areas`, then `Extensions` (`/admin/extensions`), buttons `Retire` and `Restore` of a pack, in the list and on its page.
- After retiring: `Undo` in the notice.

## Driving it with verify.ts

Preconditions: `install-rule-system` has passed on this launch. It adds a plugin with a pack of its own and the second pack, which shares the spell `Ember Dart`, the book
`Sample Handbook` and its section `Casting` with the first sample pack.

- **The start.** The game master has the book open in the campaign.

```steps admin
signin
graphql { bookOwners(search: "Greta") { edges { node { id displayName } } } }
keep greta bookOwners edges 0 node id
graphql mutation { assignBook(input: { userId: "<greta>", bookId: "dnd-2024:sample-book" }) { bookOwner { id } errors { ... on Error { message } } } }
graphql { contentPacks { id packId version entryCount retiredAt } }
keep first contentPacks "dnd-2024-sample" id
keep second contentPacks "dnd-2024-second-sample" id
```

```steps gm
signin
graphql { myCampaigns { id name } }
keep campaign myCampaigns "The Dimming Lamps" id
graphql mutation { unlockCampaignBook(input: { campaignId: "<campaign>", bookId: "dnd-2024:sample-book" }) { campaign { id } errors { ... on Error { message } } } }
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "Compendium"
fill searchbox "Search the compendium" "Cave Toad"
see link "Cave Toad"
```

- **Only for administrators.**

```steps gm
goto /admin/extensions
see text "Only administrators can open this area"
refused "Only administrators" graphql { contentPacks { id } }
refused "Only administrators" graphql { contentPackRetirement(id: "<first>") { entryCount } }
refused "Only administrators" graphql mutation { retireContentPack(input: { id: "<first>" }) { contentPack { id } errors { ... on Error { message } } } }
refused "Only administrators" graphql mutation { restoreContentPack(input: { id: "<first>" }) { contentPack { id } errors { ... on Error { message } } } }
```

```steps player
signin
refused "Only administrators" graphql { contentPacks { id } }
refused "Only administrators" graphql mutation { retireContentPack(input: { id: "<first>" }) { contentPack { id } errors { ... on Error { message } } } }
```

- **Preview.** Only what no other pack has is counted, for a pack that shares nothing (Mausritter) and for two that overlap. Cancel changes
  nothing.

```steps admin
click in navigation "Areas" link "Administration"
click in navigation "Administration sections" link "Extensions"
see h1 "Administration"
text row /dnd-2024-sample/ "Active"
text row /dnd-2024-second-sample/ "Active"
shot list
click button "Retire mausritter-sample"
see in alertdialog text "1 entry disappears from the compendium"
see in alertdialog text "No book chapter loses sections."
click in alertdialog button "Cancel"
gone alertdialog
click button "Retire dnd-2024-second-sample"
see in alertdialog text "1 entry disappears from the compendium"
see in alertdialog text "1 book chapter loses sections"
click in alertdialog button "Cancel"
gone alertdialog
click button "Retire dnd-2024-sample"
see in alertdialog text "4 entries disappear from the compendium"
see in alertdialog text "3 book chapters lose sections"
see in alertdialog text "licenses and unlocks stay"
shot preview
click in alertdialog button "Cancel"
gone alertdialog
reload
text row /dnd-2024-sample/ "Active"
```

- **A pack that came with a plugin** has no way to retire it, and the server refuses it. It also refuses an upload of the pack on its own.

```steps admin
text row /mausritter-srd/ "Comes with the plugin"
gone button "Retire mausritter-srd"
graphql { contentPacks { id packId isFromPlugin } }
keep bundled contentPacks "mausritter-srd" id
graphql { contentPackRetirement(id: "<bundled>") { entryCount } }
answer "\"contentPackRetirement\": null"
refused "came with a plugin" graphql mutation { retireContentPack(input: { id: "<bundled>" }) { contentPack { id } errors { ... on Error { message } } } }
refused "comes with the rule plugin mausritter" http POST /admin/content-packs @src/packages/plugin-api/fixtures/plugins/mausritter/compendium/mausritter-srd
refused "comes with the rule plugin mausritter" http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/mausritter/compendium/mausritter-srd
refused "comes with the rule plugin mausritter" http POST /admin/packages?dryRun=true @src/packages/plugin-api/fixtures/plugins/mausritter/compendium/mausritter-srd
```

- **Retire, and take it back with the notice.**

```steps admin
click button "Retire dnd-2024-sample"
click in alertdialog button "Retire pack"
text row /dnd-2024-sample/ "Retired"
click button "Undo"
text row /dnd-2024-sample/ "Active"
reload
text row /dnd-2024-sample/ "Active"
```

- **Retire it.** It stays retired after a reload.

```steps admin
click button "Retire dnd-2024-sample"
click in alertdialog button "Retire pack"
text row /dnd-2024-sample/ "Retired"
reload
text row /dnd-2024-sample/ "Retired"
see button "Restore dnd-2024-sample"
shot retired
```

- **The other pack takes over.** What only the retired pack had is gone from the list, and still found by its id, marked as removed.

```steps gm
goto /
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "Compendium"
reload
fill searchbox "Search the compendium" "Lantern Hum"
see link "Lantern Hum"
fill searchbox "Search the compendium" "Cave Toad"
see text "No entries found"
fill searchbox "Search the compendium" "Ember Dart"
see link "Ember Dart"
fill searchbox "Search the compendium" "Frost Veil"
see text "No entries found"
fill searchbox "Search the compendium" "Lantern Hum"
see link "Lantern Hum"
fill searchbox "Search the compendium" "Keen Caster"
see text "No entries found"
fill searchbox "Search the compendium" "Ember Dart"
see link "Ember Dart"
fill searchbox "Search the compendium" "Sample Rule"
see text "No entries found"
fill searchbox "Search the compendium" "Ember Dart"
see link "Ember Dart"
click link "Ember Dart"
see text "The second pack tells of the same spark in other words."
shot other-layer
graphql { compendiumEntriesByIds(ids: ["dnd-2024:monster:cave-toad"], campaignId: "<campaign>") { name removed } }
answer "Cave Toad"
answer "\"removed\": true"
graphql { readableBooks(campaignId: "<campaign>") { bookId chapters { sections { sectionId title } } } }
answer "Casting in the second pack"
answer "only-second"
lacks "deep-caves"
lacks "schools"
graphql { searchBooks(systemId: "dnd-2024", campaignId: "<campaign>", search: "nobody reads") { totalCount } }
answer "\"totalCount\": 1"
click in navigation "Campaign modes" link "Compendium"
click in tablist "Entry types" tab "Books"
click link /Sample Handbook/
see h1 "Casting in the second pack"
shot other-book
```

- **No upload brings it back,** not even as a dry run. The answer says why.

```steps admin
http POST /admin/packages?dryRun=true @src/packages/plugin-api/fixtures/content-packs/dnd-2024-sample
answer "is retired, so nothing was imported"
http POST /admin/packages @src/packages/plugin-api/fixtures/content-packs/dnd-2024-sample
answer "is retired, so nothing was imported"
answer "\"status\": \"unchanged\""
http POST /admin/content-packs @src/packages/plugin-api/fixtures/content-packs/dnd-2024-sample
answer "is retired, so nothing was imported"
graphql { contentPacks { packId entryCount retiredAt } }
answer /"entryCount": 5,\s+"retiredAt": "/
reload
text row /dnd-2024-sample/ "Retired"
```

- **A book without an active pack** is in no list and cannot be assigned.

```steps admin
click button "Retire dnd-2024-second-sample"
click in alertdialog button "Retire pack"
text row /dnd-2024-second-sample/ "Retired"
click in navigation "Administration sections" link "Books"
see h2 "Books"
settle
gone link "Sample Handbook"
shot no-book
refused "is in no content pack" graphql mutation { assignBook(input: { userId: "<greta>", bookId: "dnd-2024:sample-book" }) { bookOwner { id } errors { ... on Error { message } } } }
graphql { bookOwners(search: "Greta") { edges { node { bookIds } } } }
lacks "dnd-2024:sample-book"
```

```steps gm
graphql { readableBooks(campaignId: "<campaign>") { name } }
lacks "Sample Handbook"
click in navigation "Campaign modes" link "Compendium"
click in tablist "Entry types" tab "Books"
see tabpanel "Books"
reload
see link /SRD 5\.2\.1/
gone link /Sample Handbook/
click in navigation "Campaign modes" link "Overview"
click link "Campaign settings"
see h1 "Settings of The Dimming Lamps"
reload
see in region "Books" text "No book for this rule system"
gone in region "Books" switch "Sample Handbook"
```

- **Restore.** License and unlock work again without doing them again.

```steps admin
click in navigation "Administration sections" link "Extensions"
click button "Restore dnd-2024-second-sample"
text row /dnd-2024-second-sample/ "Active"
click button "Restore dnd-2024-sample"
text row /dnd-2024-sample/ "Active"
reload
text row /dnd-2024-sample/ "Active"
text row /dnd-2024-second-sample/ "Active"
graphql { contentPacks { retiredAt } }
lacks "\"retiredAt\": \""
```

```steps gm
reload
see in region "Books" switch "Sample Handbook"
goto /
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "Compendium"
reload
fill searchbox "Search the compendium" "Lantern Hum"
see link "Lantern Hum"
fill searchbox "Search the compendium" "Ember Dart"
see link "Ember Dart"
fill searchbox "Search the compendium" "Frost Veil"
see link "Frost Veil"
fill searchbox "Search the compendium" "Keen Caster"
see link "Keen Caster"
fill searchbox "Search the compendium" "Sample Rule"
see link "Sample Rule"
fill searchbox "Search the compendium" "Cave Toad"
see link "Cave Toad"
shot restored
```

- **The start state again,** with the book locked and not assigned.

```steps gm
graphql mutation { lockCampaignBook(input: { campaignId: "<campaign>", bookId: "dnd-2024:sample-book" }) { campaign { id } errors { ... on Error { message } } } }
```

```steps admin
graphql mutation { revokeBook(input: { userId: "<greta>", bookId: "dnd-2024:sample-book" }) { bookOwner { id } errors { ... on Error { message } } } }
```

- **A rename that waits for a retirement.** Another pack still has `brass-bell`, so the upload only warns, and the old id stays its own.
  Retiring that pack makes the rename effective and starts the run.

```steps admin
graphql mutation { createWorld(input: { world: { kind: OWN, name: "Bell Harbour", description: "They ring a [bell](entry:daggerheart:item:brass-bell).", appearance: { color: AMBER } } }) { world { id } errors { ... on Error { message } } } }
keep harbour createWorld world id
http POST /admin/packages @tooling/verify/fixtures/content-packs/daggerheart-heirlooms
answer "is still an entry of the content pack daggerheart-curios"
graphql { compendiumEntriesByIds(ids: ["daggerheart:item:brass-bell"]) { name } }
answer "Brass Bell"
graphql { contentPacks { id packId } }
keep curios contentPacks "daggerheart-curios" id
click in navigation "Administration sections" link "Extensions"
click button "Retire daggerheart-curios"
click in alertdialog button "Retire pack"
text row /daggerheart-curios/ "Retired"
graphql { compendiumEntriesByIds(ids: ["daggerheart:item:brass-bell"]) { name } }
answer "Silver Chime"
click in navigation "Administration sections" link "Migrations"
click first link "daggerheart-curios 1.1.0"
see text "daggerheart:item:silver-chime"
see first text ="Finished"
shot rename-run
graphql { world(id: "<harbour>") { description } }
answer "entry:daggerheart:item:silver-chime"
click button "Take back"
click in alertdialog button "Take back the run"
see first text ="Taken back"
graphql { world(id: "<harbour>") { description } }
answer "entry:daggerheart:item:brass-bell"
graphql mutation { restoreContentPack(input: { id: "<curios>" }) { contentPack { id } errors { ... on Error { message } } } }
graphql { compendiumEntriesByIds(ids: ["daggerheart:item:brass-bell"]) { name } }
answer "Brass Bell"
```

## Gotchas

- The two sample packs have the same sources and version. Rows, buttons and the dialog name a pack by its id.
- An administrator sees every book outside a campaign. Prove with `gm` in the campaign what is gone.
- Not driven: the import at server start and the recalculation of characters. Tests of the server cover them.
