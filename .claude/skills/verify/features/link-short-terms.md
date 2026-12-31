# Look up a short term of a list

Short words such as `V` for a verbal component stand for a rule only where a text lists terms. There they open the popover and the details of their entry. In a sentence
the same word stays plain.

## Sub-features

- `term-entry` links the terms in the facts of an entry, also when the text comes from a book and the rule values from the free rules.
- `term-popover` links them in the popover of that entry too, which leads to the popover of the term.
- `term-notes` links them in the notes of the items on a character sheet, only the value and not its label.
- `term-plain` keeps the same word plain in every other fact and in the text.
- `term-german` does it with the German terms.

## How to get to it (user POV)

- An entry page in the `Compendium`, an entry beside the page and the popover of a link.
- The notes of attacks, the properties of actions, and the facts of an option or of goods in the shop. Not driven.
- The inventory of a character sheet, in the invented rule system `cinder-watch` the field `Belongings` in the tab `Kit`.

## Driving it with verify.ts

Preconditions: none. It installs the invented rule systems `glass-orchard`, whose free rules bring charms and their parts, and `cinder-watch`, and
the book `glass-orchard-breath-notes`, which covers some of the same entries.

- **Two layers:** the free rules and the book, which goes to the game master.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/cinder-watch
answer /"status": "(imported|updated|unchanged)"/
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/glass-orchard
answer /"status": "(imported|updated|unchanged)"/
http POST /admin/packages @tooling/verify/fixtures/content-packs/glass-orchard-breath-notes
answer /"status": "(imported|updated|unchanged)"/
signin
click in navigation "Areas" link "Administration"
click link "The Breath Notes"
click button "Show everyone"
click in group "Greta Gamemaster" switch "The Breath Notes"
settle
```

```steps gm
signin
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Dew Row", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "A jar of dew", pitch: "Carry the Dew Glass to shelf B.", ruleSystemId: "glass-orchard", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id world { worldId } } errors { ... on Error { message } } } }
keep jar createCampaign campaign id
keep row createCampaign campaign world worldId
goto /campaigns/<jar>/compendium/entries/glass-orchard%3Aspell%3Adew-glass
see h1 "Dew Glass"
```

- **Without the book** the values of the free rules link.

```steps gm
see in main link ="B"
see in main link ="H"
goto /campaigns/<jar>/settings
click in region "Books" switch "The Breath Notes"
settle
```

- **The entry.** The text is that of the book, the terms are those of the free rules. `B` links once, not on the shelf and not in the text.

```steps gm
goto /campaigns/<jar>/compendium/entries/glass-orchard%3Aspell%3Adew-glass
see h1 "Dew Glass"
see in main text "The notes keep the jar of dew on shelf B."
see in main link ="B"
see in main link ="H"
axe main
shot entry
hover in main link ="B"
see text "The notes count every breath of a charm."
shot entry-popover
click in main link ="B"
see in complementary "Tool: Details" h2 "Breath part"
shot entry-details
```

- **A charm that only the book has,** without any values.

```steps gm
goto /campaigns/<jar>/compendium/entries/glass-orchard%3Aspell%3Ashelf-song
see h1 "Shelf Song"
see in main link ="B"
```

- **The popover** of the entry leads on to the popover of the term. In the pitch itself `B` is no link.

```steps gm
goto /campaigns/<jar>
see link ="Dew Glass"
gone link ="B"
hover link ="Dew Glass"
see link ="B"
shot popover
hover link ="B"
see text "The notes count every breath of a charm."
shot popover-of-the-term
click link ="B"
see in complementary "Tool: Details" h2 "Breath part"
click in complementary "Tool: Details" button "Close"
```

- **German and dark.** `A` is the German term. The text of the book that is not translated keeps its English ones.

```steps gm
goto /settings/appearance
click radio "Dark"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<jar>/compendium/entries/glass-orchard%3Aspell%3Ashelf-song
see h1 "Regallied"
see in main link ="A"
goto /campaigns/<jar>/compendium/entries/glass-orchard%3Aspell%3Adew-glass
see h1 "Tauglas"
see in main link ="B"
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
goto /admin/books/glass-orchard%3Abreath-notes
click in group "Greta Gamemaster" switch "The Breath Notes"
see first text "Revoked The Breath Notes from Greta Gamemaster"
settle
```

```steps gm
graphql mutation { deleteCampaign(input: { id: "<jar>" }) { errors { ... on Error { message } } } }
graphql mutation { deleteWorld(input: { id: "<row>" }) { errors { ... on Error { message } } } }
```

## Gotchas

- The word is a link in a campaign and a button on a character sheet outside of one.
- `Two hands` leads to an entry that only the rule plugin has. It links on the sheet, but not on the pages of the compendium.
- Not driven: what a plugin says itself about an entry without a text, and an entry that only the plugin has. Tests of the app cover them.
