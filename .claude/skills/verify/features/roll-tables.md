# Roll on random tables

A game master rolls the random tables of a rule system in the compendium, in a book, in the encounter builder, while running a session and in
the form of an NPC, and hands the result over as loot. The invented `drift-caravan` brings the tables.

## Sub-features

- `table-show` shows the rows of an entry with their ranges, results and linked entries.
- `table-roll` rolls with the nested tables, marks the drawn row and rolls one part again.
- `table-choose` takes a row instead of the dice, at the top and in a nested table.
- `table-locked` shows only the name of a locked entry and rolls on.
- `table-hand-over` adds the result to the loot of a combatant or an NPC and takes it back with undo.
- `table-search` finds a table by name in the dialog, only unlocked ones.
- `table-book` offers the tables that a section of a book links.

## How to get to it (user POV)

- Entry of a table in the compendium, also in the details panel.
- A section of a book, below its text.
- Encounter, NPC form and running session, `Roll a table`, also in the command bar.

## Driving it with verify.ts

Preconditions: none. It installs `drift-caravan` with its locked book and creates a campaign of its own.

- **Install** the rule system and the book.

```steps admin
signin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/drift-caravan
answer /"status": "(imported|updated|unchanged)"/
http POST /admin/packages @src/packages/plugin-api/fixtures/content-packs/drift-caravan-book
answer /"status": "(imported|updated|unchanged)"/
```

- **A campaign** with an encounter, a session and an NPC.

```steps gm
signin
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Salt Flats", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "The long caravan", ruleSystemId: "drift-caravan", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id } errors { ... on Error { message } } } }
keep caravan createCampaign campaign id
graphql mutation { createSession(input: { campaignId: "<caravan>", title: "Dry crossing" }) { session { id } errors { ... on Error { message } } } }
keep crossing createSession session id
graphql mutation { createEncounter(input: { campaignId: "<caravan>", title: "Ambush", sessionId: "<crossing>" }) { encounter { id } errors { ... on Error { message } } } }
keep ambush createEncounter encounter id
graphql mutation { changeEncounterCombatants(input: { id: "<ambush>", combatants: [{ name: "Road bandit", entryId: "drift-caravan:creature:road-bandit", side: ENEMY, quantity: 1 }] }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { createArticle(input: { campaignId: "<caravan>", name: "Old Tamsin", category: PERSON }) { article { id } errors { ... on Error { message } } } }
keep tamsin createArticle article id
```

- **Roll on an entry.** A chosen row is marked and said, the whole result goes to the NPC and comes back.

```steps gm
goto /campaigns/<caravan>/compendium/entries/drift-caravan%3Achance-table%3Ahoard
see h1 "Caravan hoard"
see table "Rows of Caravan hoard"
click button ="Roll"
see button "Roll again: Caravan hoard"
click button "Choose a row of Caravan hoard"
click in group "Rows" button /^41/
see text "Chosen"
text region "Random table Caravan hoard" "2 × Silk bolt"
axe main
shot entry-rolled
click button "Add to loot"
click menuitem "Old Tamsin"
see text /Old Tamsin received/
graphql { node(id: "<tamsin>") { ... on Article { npc { loot { entryId text count } } } } }
answer "\"entryId\": \"drift-caravan:goods:silk-bolt\""
click button "Undo"
settle
graphql { node(id: "<tamsin>") { ... on Article { npc { loot { entryId text count } } } } }
lacks "drift-caravan:goods:silk-bolt"
```

- **A locked entry** shows its name, and the roll goes on. A phone fits it.

```steps gm
goto /campaigns/<caravan>/compendium/entries/drift-caravan%3Achance-table%3Asealed-crate
see h1 "Sealed crate"
click button "Choose a row of Sealed crate"
click in group "Rows" button /^4/
text region "Random table Sealed crate" "Locked"
gone link "Captain's chest"
shot entry-locked
touch on
size 320 720
unscrolled main
tappable button "Roll again: Sealed crate"
tappable button "Add to loot"
shot entry-phone
size 1440 900
touch off
```

- **In the encounter builder** the result goes to a combatant of this encounter.

```steps gm
goto /campaigns/<caravan>/encounters/<ambush>
see h2 "Ambush"
click button "Roll a table"
click in dialog "Roll a table" option /Trinkets/
click in dialog "Roll a table" button "Choose a row of Trinkets"
click in group "Rows" button /^1/
axe dialog "Roll a table"
shot encounter-dialog
click in dialog "Roll a table" button "Add to loot"
click menuitem "Road bandit"
gone dialog "Roll a table"
see text /Road bandit received/
settle
graphql { myCampaigns { encounters { title combatants { name loot { entryId count carriers } } } } }
answer "\"entryId\": \"drift-caravan:goods:amber-bead\""
```

- **While running the session** the loot of the fight shows it at once.

```steps gm
graphql mutation { startSessionFight(input: { id: "<crossing>", encounterId: "<ambush>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
goto /campaigns/<caravan>/sessions/<crossing>/run?tab=initiative&encounter=<ambush>
click button ="Loot"
click button "Roll a table"
click in dialog "Roll a table" option /Trinkets/
click in dialog "Roll a table" button "Choose a row of Trinkets"
click in group "Rows" button /^2/
click in dialog "Roll a table" button "Add to loot"
click menuitem "Road bandit · Ambush"
gone dialog "Roll a table"
see in region ="Loot" text "Copper bell"
shot session-loot
```

- **In the form of an NPC** the result joins the draft.

```steps gm
goto /campaigns/<caravan>/npcs/new
click button "Roll a table"
click in dialog "Roll a table" option /Trinkets/
click in dialog "Roll a table" button "Choose a row of Trinkets"
click in group "Rows" button /^3/
click in dialog "Roll a table" button "Add to loot"
gone dialog "Roll a table"
see in list "Loot" text "A carved mule"
shot npc-draft
```

- **The book.** Its license opens the locked entry, and its section offers the tables that it links.

```steps admin
click in navigation "Areas" link "Administration"
see h1 "Administration"
click link ="Caravan tales (fixture)"
see h2 "Caravan tales (fixture)"
click button "Show everyone"
click in group "Greta Gamemaster" switch "Caravan tales (fixture)"
settle
```

```steps gm
goto /campaigns/<caravan>
click link "Campaign settings"
click in region "Books" switch "Caravan tales (fixture)"
settle
goto /campaigns/<caravan>/compendium/books/drift-caravan%3Adrift-caravan-book/treasures/buried
see h1 "Buried loads"
see button "Roll on Caravan hoard"
click button "Roll on Captain's chest"
click in dialog "Roll a table" button ="Roll"
see in dialog "Roll a table" button "Roll again: Captain's chest"
shot book-dialog
```

## Gotchas

- Not driven: handing over to a character, the command bar, the details panel and what a player sees. The tests of `roll-tables` cover the
  character, the command and the player.
- Only chosen rows are checked against names, a rolled one is random.
