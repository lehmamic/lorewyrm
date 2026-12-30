# Look up a short term of a list

Short words such as `Wet` stand for a rule only where a text lists terms. There they open the popover and the details of their entry. In a sentence
the same word stays plain.

## Sub-features

- `term-entry` links the terms in the facts of an entry, also when the text comes from a book and the rule values from the free rules.
- `term-popover` links them in the popover of that entry too, which leads to the popover of the term.
- `term-notes` links them in the notes of the items on a character sheet, only the value and not its label.
- `term-plain` keeps the same word plain in every other fact and in the text.
- `term-german` does it with the German terms.

## How to get to it (user POV)

- An entry page in the `Compendium`, an entry beside the page and the popover of a link.
- The inventory of a character sheet, in the invented rule system `cinder-watch` the field `Belongings` in the tab `Kit`.

## Driving it with verify.ts

Preconditions: none. It installs the invented rule system `cinder-watch`, its free rules `cinder-watch-porters` and a book that covers the same
entries, `cinder-watch-porters-ledger`.

- **Two layers:** the free rules and the book, which goes to the game master.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/cinder-watch
answer /"status": "(imported|updated|unchanged)"/
http POST /admin/packages @tooling/verify/fixtures/content-packs/cinder-watch-porters
answer /"status": "(imported|updated|unchanged)"/
http POST /admin/packages @tooling/verify/fixtures/content-packs/cinder-watch-porters-ledger
answer /"status": "(imported|updated|unchanged)"/
signin
click in navigation "Areas" link "Administration"
click link "The Porters' Ledger"
click button "Show everyone"
click in group "Greta Gamemaster" switch "The Porters' Ledger"
settle
```

```steps gm
signin
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Well Lane", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "Buckets at night", pitch: "Carry the Drip yoke through a Wet night.", ruleSystemId: "cinder-watch", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id world { worldId } } errors { ... on Error { message } } } }
keep buckets createCampaign campaign id
keep lane createCampaign campaign world worldId
goto /campaigns/<buckets>/settings
click in region "Books" switch "The Porters' Ledger"
settle
```

- **The entry.** The text of the book lists `Wet`, the free rules bring the values. Only the term in the list links.

```steps gm
goto /campaigns/<buckets>/compendium/entries/cinder-watch%3Atool%3Adrip-yoke
see h1 "Drip yoke"
see in main text /Wet buckets hang from the yoke of the ledger/
see in main link ="Wet"
text in main definition /slow/ "Wet, slow"
axe main
shot entry
hover in main link ="Wet"
see text "The ledger counts every drop."
click in main link ="Wet"
see in complementary "Tool: Details" h2 "Soaked through"
shot entry-details
```

- **A fact of the view,** for an entry without facts in its text.

```steps gm
goto /campaigns/<buckets>/compendium/entries/cinder-watch%3Atool%3Arain-ladle
see h1 "Rain ladle"
see in main link ="Wet"
```

- **The popover** of the entry leads on to the popover of the term. In the pitch itself `Wet` is no link.

```steps gm
goto /campaigns/<buckets>
see link ="Drip yoke"
gone link ="Wet"
hover link ="Drip yoke"
see link ="Wet"
shot popover
hover link ="Wet"
see text "The ledger counts every drop."
shot popover-of-the-term
click link ="Wet"
see in complementary "Tool: Details" h2 "Soaked through"
```

- **German and dark.** The German text comes from the free rules.

```steps gm
goto /settings/appearance
click radio "Dark"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<buckets>/compendium/entries/cinder-watch%3Atool%3Adrip-yoke
see h1 "Tropfjoch"
see in main link ="Nass"
shot entry-german-dark
goto /settings/appearance
click radio "Hell"
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
```

- **The notes of an item.** The rope needs two hands, and the term leads to the entry of the rule plugin.

```steps player
signin
graphql mutation { startOwnCharacter(input: { ruleSystemId: "cinder-watch" }) { character { id } errors { ... on Error { message } } } }
keep wyn startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<wyn>", stepId: "review", state: $state, name: "Wyn Ashby" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"cinder-watch\",\"level\":1,\"values\":{\"might\":2,\"quickness\":1},\"choices\":{\"cinder-watch:calling:warden#drills\":{\"entries\":[\"cinder-watch:tool:fire-hook\",\"cinder-watch:tool:sling\"]},\"create#watchword\":{\"options\":[\"steady\"]},\"create#home\":{\"options\":[\"tower\"]}},\"entries\":[{\"id\":\"cinder-watch:calling:warden\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<wyn>" }) { errors { ... on Error { message } } } }
goto /characters/<wyn>?tab=kit
see table "Equipment"
text row /Tar rope/ /Handling: Two hands/
hover in row /Tar rope/ button ="Two hands"
see text "Only a warden with both hands free can use it."
shot notes
click in row /Tar rope/ button ="Two hands"
see in complementary "Tool: Details" h2 "Two-handed"
click in complementary "Tool: Details" button "Close"
size 390 844
touch on
settle
unscrolled main
scroll table "Equipment"
shot notes-390
size 320 700
settle
unscrolled main
axe main
touch off
size 1440 900
```

- **The start state again:** no campaign or world, and the book assigned to nobody.

```steps admin
goto /admin/books/cinder-watch%3Aporters-ledger
click in group "Greta Gamemaster" switch "The Porters' Ledger"
see first text "Revoked The Porters' Ledger from Greta Gamemaster"
settle
```

```steps gm
graphql mutation { deleteCampaign(input: { id: "<buckets>" }) { errors { ... on Error { message } } } }
graphql mutation { deleteWorld(input: { id: "<lane>" }) { errors { ... on Error { message } } } }
```

## Gotchas

- The word is a link in a campaign and a button on a character sheet outside of one.
- `Two hands` leads to an entry that only the rule plugin has. It links on the sheet, but not on the pages of the compendium.
- Not driven: what a plugin says itself about an entry without a text, and an entry that only the plugin has. Tests of the app cover them.
