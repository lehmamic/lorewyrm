# See where removed compendium content is still used

An administrator sees which characters, NPC stat blocks, loot, encounters and texts still use content that the compendium no longer brings.
The area only reads.

## Sub-features

- `cleanup-lists` lists retired packs, removed layers and removed entries with the number of objects per place.
- `cleanup-detail` shows the referencing objects by place, with campaign or world.
- `cleanup-open` opens an object that the administrator may open, and links no other one.
- `cleanup-back` forgets a pack once it is restored.
- `cleanup-german` says all of it in German.
- `cleanup-rights` refuses everybody who is no administrator.

## How to get to it (user POV)

- Administrator: `Administration` in `Areas`, then `Clean up` under `Compendium`.
- The name of a row opens its references, `All removed content` leads back.

## Driving it with verify.ts

Preconditions: `install-rule-system` and `retire-content-pack` have passed on this launch. They leave the replaced item
`daggerheart:item:tin-whistle` and the campaign `Hunt of the hounds` of the administrator.

- **What a rename left behind.**

```steps admin
signin
graphql mutation { createWorld(input: { world: { kind: OWN, name: "Whistle Reef", description: "At the gate hangs a [whistle](entry:daggerheart:item:tin-whistle).", appearance: { color: TEAL } } }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
click in navigation "Areas" link "Administration"
click in navigation "Administration sections" link "Clean up"
see h2 "Retired packs"
see h2 "Removed layers"
click in table "Removed entries" link "Tin Whistle"
see h2 "Tin Whistle"
click in table /Links in texts/ link "Whistle Reef"
see h1 "Whistle Reef"
```

- **Use what is about to go,** in all five places. The character of the game master is in no campaign.

```steps gm
signin
graphql mutation { startOwnCharacter(input: { ruleSystemId: "dnd-2024" }) { character { id } errors { ... on Error { message } } } }
keep hummer startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<hummer>", stepId: "review", state: $state, name: "Tansy Hum" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"dnd-2024\",\"level\":1,\"values\":{},\"choices\":{},\"entries\":[{\"id\":\"dnd-2024:spell:lantern-hum\"}]}"}
answer "\"errors\": null"
```

```steps admin
http POST /admin/packages @tooling/verify/fixtures/content-packs/dnd-2024-sample-almanac
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Toad Hollow", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "Toads below", ruleSystemId: "dnd-2024", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id } errors { ... on Error { message } } } }
keep toads createCampaign campaign id
graphql { bookOwners(search: "Ada") { edges { node { id displayName } } } }
keep ada bookOwners edges 0 node id
graphql mutation { assignBook(input: { userId: "<ada>", bookId: "dnd-2024:sample-almanac" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { unlockCampaignBook(input: { campaignId: "<toads>", bookId: "dnd-2024:sample-almanac" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { createArticle(input: { campaignId: "<toads>", name: "Whistling Toad", category: PERSON }) { article { id } errors { ... on Error { message } } } }
keep toad createArticle article id
graphql mutation { setNpcStatblock(input: { id: "<toad>", statblock: { entryId: "dnd-2024:monster:cave-toad" } }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql { myCampaigns { id name } }
keep hunt myCampaigns "Hunt of the hounds" id
graphql mutation { createEncounter(input: { campaignId: "<hunt>", title: "Flute cache" }) { encounter { id } errors { ... on Error { message } } } }
keep cache createEncounter encounter id
graphql mutation { changeEncounterCombatants(input: { id: "<cache>", combatants: [{ name: "Cache Hound", entryId: "daggerheart:adversary:cinder-hound", side: ENEMY, quantity: 1, loot: [{ entryId: "daggerheart:item:reed-flute" }] }] }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { createWorld(input: { world: { kind: OWN, name: "Flute Landing", description: "A [flute](entry:daggerheart:item:reed-flute) lies by the water.", appearance: { color: TEAL } } }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
```

- **Retire the three packs.**

```steps admin
click in navigation "Areas" link "Administration"
click in navigation "Administration sections" link "Content packs"
click button "Retire daggerheart-curios"
click in alertdialog button "Retire pack"
text row /daggerheart-curios/ "Retired"
click button "Retire dnd-2024-second-sample"
click in alertdialog button "Retire pack"
text row /dnd-2024-second-sample/ "Retired"
click button "Retire dnd-2024-sample-almanac"
click in alertdialog button "Retire pack"
text row /dnd-2024-sample-almanac/ "Retired"
```

- **The lists.** Each number counts objects once per place.

```steps admin
click in navigation "Administration sections" link "Clean up"
text row /daggerheart-curios/ "Retired"
see in table "Retired packs" link /Sample Handbook/
see in table "Removed layers" link "Ember Dart"
see in table "Removed entries" link "Reed Flute"
see in table "Removed entries" link "Cinder Hound"
see in table "Removed entries" link "Lantern Hum"
graphql { removedCompendium { entries { entryId references { characters statblocks loot encounters markdownLinks } } } }
answer /"daggerheart:item:reed-flute",\s+"references": \{\s+"characters": 0,\s+"statblocks": 0,\s+"loot": 1,\s+"encounters": 0,\s+"markdownLinks": [1-9]/
answer /"daggerheart:adversary:cinder-hound",\s+"references": \{\s+"characters": 0,\s+"statblocks": 0,\s+"loot": 0,\s+"encounters": 1,\s+"markdownLinks": 0/
answer /"dnd-2024:spell:lantern-hum",\s+"references": \{\s+"characters": 1,\s+"statblocks": 0,\s+"loot": 0,\s+"encounters": 0,\s+"markdownLinks": 0/
reload
see h2 "Removed entries"
shot lists
size 360 800
scroll table "Removed entries"
see table "Removed entries"
shot lists-phone
size 1440 900
```

- **The objects.** A character of somebody else is named and not linked.

```steps admin
click in table "Removed entries" link "Lantern Hum"
see h2 "Lantern Hum"
see in table "Characters (1)" text "Tansy Hum"
gone link "Tansy Hum"
click link "All removed content"
click in table "Removed entries" link "Cinder Hound"
see in table "Encounters (1)" link "Flute cache"
shot references
click link "All removed content"
click in table "Removed entries" link "Reed Flute"
see in table /Links in texts/ link "Flute Landing"
click in table "Loot (1)" link "Flute cache"
see h2 "Flute cache"
click in navigation "Areas" link "Administration"
click in navigation "Administration sections" link "Clean up"
click in table "Retired packs" link "Invented open rules"
see h2 "Invented open rules"
see first columnheader "Entries used"
see in table "Loot (1)" link "Flute cache"
shot pack
click link "All removed content"
click in table "Removed layers" link "Cave Toad"
see h2 "Cave Toad"
click in table "NPC stat blocks (1)" link "Whistling Toad"
see h2 "Whistling Toad"
goto /admin/cleanup
click in table "Removed layers" link "Ember Dart"
see h2 "Ember Dart"
see text "Removed layer"
```

- **German.**

```steps admin
goto /settings/appearance
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
goto /admin/cleanup
see h2 "Stillgelegte Pakete"
see h2 "Entfernte Ebenen"
see h2 "Entfernte Einträge"
see first columnheader "NSC-Statblöcke"
shot german
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
```

- **Only for administrators.**

```steps gm
goto /admin/cleanup
see text "Only administrators can open this area"
refused "Only administrators" graphql { removedCompendium { entries { entryId } } }
refused "Only administrators" graphql { compendiumReferences(entryId: "daggerheart:item:reed-flute") { name } }
```

```steps player
signin
refused "Only administrators" graphql { removedCompendium { entries { entryId } } }
refused "Only administrators" graphql { compendiumReferences(packId: "daggerheart-curios") { name } }
```

- **Restore.** What is back is no longer listed, what the rename replaced stays.

```steps admin
click in navigation "Areas" link "Administration"
click in navigation "Administration sections" link "Content packs"
click button "Restore dnd-2024-second-sample"
text row /dnd-2024-second-sample/ "Active"
click button "Restore dnd-2024-sample-almanac"
text row /dnd-2024-sample-almanac/ "Active"
click button "Restore daggerheart-curios"
text row /daggerheart-curios/ "Active"
goto /admin/cleanup/packs/daggerheart-curios
see text "This is not removed"
click link "Back to the clean up"
see in table "Removed entries" link "Tin Whistle"
gone link "Reed Flute"
gone link "Lantern Hum"
graphql mutation { revokeBook(input: { userId: "<ada>", bookId: "dnd-2024:sample-almanac" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
```

```steps gm
graphql mutation { deleteCharacter(input: { id: "<hummer>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
```

## Gotchas

- Retiring a pack applies the replacements again. `Whistle Reef`, and `Rename Shore` when it is there, then link the reed flute, so its number of texts varies.
- Retiring `daggerheart-curios` can replace `brass-bell` with `silver-chime` again, so the description of `Bell Harbour` may change. Nothing
  here depends on it.
- The campaign `Toads below`, the encounter `Flute cache` and the worlds `Whistle Reef` and `Flute Landing` of the administrator stay.
- `open-every-page` opens the detail pages for content that is not removed, they say so.
- On a phone the tables scroll sideways in their own box, like every table of the administration. The page itself does not, which
  `open-every-page` checks.
- Not driven: `Show more`, which needs more than 50 removed rows. A test of the page covers it.
