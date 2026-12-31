# Describe people of the game master

A game master describes an NPC and gives it a stat block. Once it is published, players see only its harmless side.

## Sub-features

- `npc-create` creates an NPC and describes it.
- `npc-statblock` gives it a stat block.
- `npc-choices` makes the open choices of a compendium stat block on the NPC, shows the values with them, and asks before another stat block or
  none drops them, with undo.
- `npc-sheet` keeps hit points, temporary hit points and conditions of an NPC on its page, the same ones as in a fight, and resets them with undo.
- `npc-appears` adds the NPC to a plot or a scene from its own page and removes it there, with undo. The plots above such a
  scene are named too, see [Plan plots and scenes](plan-scenes.md), and so are the encounters with this NPC.
- `npc-link` turns names in a text into links that show a preview on hover and open beside the page. There the stat block with hit points and
  conditions stands above the texts, for the game master only.
- `npc-ready` marks it as fully prepared, still hidden from players, and filters the list by status.
- `npc-list` searches the list, filters it by `Belongs to` and groups it, kept in the address.
- `npc-publish` shows it to the players.
- `npc-secrets-hidden` keeps secret and stat block from them.
- `npc-languages` keeps the texts and secrets per language, shows a player none of the secrets and searches both names.

## How to get to it (user POV)

- Game master: `Plan`, then `NPCs` in `Planning`. Players: `NPCs` in `Campaign modes`. Both: the overview.
- Command bar: `Go to NPCs`, `New NPC`, or the name.
- `New article` with the category `Person`.
- `Used by` on a stat block, a link in a text, or the name of the NPC in an encounter, a plot, a scene or a running session.
- `Create character sheet` on an NPC without a stat block: driven by `character-pictures`.
- Page of the NPC, for the game master: `Character sheet` and, below it, the choices in `Stat block`. Command bar:
  `Reset hit points and conditions`.
- Page of the NPC: `Add to a plot or scene` under `Appears in`. The page of a plot or a scene does the same, see `plan-scenes.md`.
- `Add to the group…` on that page: see `convert-npc.md`.

## Driving it with verify.ts

Preconditions: `invite-players` and `write-articles` have passed on this launch.

- **Create and describe it.**

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "NPCs"
see h1 "NPCs"
click button "New NPC"
fill in form "New NPC" textbox /^Name/ "Captain Brine"
click in form "New NPC" button "Create"
see h2 "Captain Brine"
click button ="Edit"
fill textbox "Content" "He drinks with Tallow in Port Ember."
fill textbox "Role" "Smuggler"
fill textbox "Appearance" "A coat that smells of tar."
fill textbox "Secret" "Sells the stolen wicks."
click button ="Save"
see h2 "Captain Brine"
see in region "Behind the screen" text "Sells the stolen wicks."
```

- **Give it a stat block and publish it.** The name of another NPC in the text is a link, with a preview on hover.

```steps gm
click button "Choose a stat block"
fill combobox "Search a stat block" "Wax"
click option /^Wax Guard/
see in region ="Stat block" text /13 \(2d8/
gone text ="NPC"
hover link ="Tallow"
see text ="NPC"
shot preview
click link ="Tallow"
see in complementary "Tool: Details" h2 "Tallow"
click in complementary "Tool: Details" button ="Close"
gone complementary "Tool: Details"
```

- **Mark it ready** and filter the list. The filter is in the URL.

```steps gm
click button "Change status: Draft"
click menuitemradio "Ready"
see button "Change status: Ready"
text in list "NPCs" link /^Captain Brine/ "Ready"
click combobox "Filter by status"
click option ="Ready"
url "status=ready"
reload
see in list "NPCs" link /^Captain Brine/
gone in list "NPCs" link /^Tallow/
shot npc-ready
click combobox "Filter by status"
click option "All statuses"
see in list "NPCs" link /^Tallow/
```

- **Ready stays hidden.**

```steps player
signin
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "NPCs"
see h1 "NPCs"
gone link /^Captain Brine/
graphql { myCampaigns { npcs { name } } }
lacks "Captain Brine"
```

- **Publish it.**

```steps gm
click button ="Publish"
see button "Change status: Published"
text in list "NPCs" link /^Captain Brine/ "Published"
settle
reload
see in region "Behind the screen" text "Sells the stolen wicks."
see in region ="Stat block" text /13 \(2d8/
shot npc-gm
```

- **Where the NPC appears.** It joins a scene from its own page, leaves it and comes back with `Undo`.

```steps gm
click button "Add to a plot or scene"
click option /^The cellar door/
see in list "Appears in" link "The cellar door"
click button "Remove from The cellar door"
gone button "Remove from The cellar door"
click button ="Undo"
see button "Remove from The cellar door"
settle
reload
see in list "Appears in" link "The cellar door"
see button "Remove from The cellar door"
shot npc-appears
```

- **Players** see how it looks, but no secret, no stat block and no link to an NPC they do not know.

```steps player
signin
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "NPCs"
see h1 "NPCs"
gone in list "NPCs" link /^Tallow/
click in list "NPCs" link /^Captain Brine/
see h2 "Captain Brine"
see text "A coat that smells of tar."
gone text "Sells the stolen wicks."
gone region "Behind the screen"
gone region ="Stat block"
gone list "Appears in"
gone button "Add to a plot or scene"
gone link ="Tallow"
gone button ="Edit"
shot npc-player
```

- **Stored.** The server leaves the secret out as well.

```steps gm
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp list_articles {"campaignId":"<campaign>"}
keep npc "Captain Brine" id
mcp get_article {"articleId":"<npc>"}
answer "Sells the stolen wicks."
```

```steps player
mcp get_article {"articleId":"<npc>"}
answer "A coat that smells of tar."
lacks "Sells the stolen wicks."
graphql { myCampaigns { id name npcs { articleId name } } }
keep lamps myCampaigns "The Dimming Lamps" id
keep brine myCampaigns "The Dimming Lamps" npcs "Captain Brine" articleId
goto /campaigns/<lamps>?tool=details&entry=article%3A<brine>
see in complementary "Tool: Details" h2 "Captain Brine"
see in complementary "Tool: Details" text "A coat that smells of tar."
gone region ="Stat block"
gone text "Game masters only"
gone text "Hit points of Captain Brine"
shot npc-player-panel
click in complementary "Tool: Details" button ="Close"
click in navigation "Campaign modes" link "NPCs"
click in list "NPCs" link /^Captain Brine/
see h2 "Captain Brine"
graphql { myCampaigns { npcs { name role } } }
answer "Captain Brine"
lacks "Tallow"
```

- **In two languages.** The texts and the secrets follow `Language`, the stat block does not.

```steps gm
goto /
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "NPCs"
click in list "NPCs" link /^Captain Brine/
see h2 "Captain Brine"
click button ="Edit"
click radio "Deutsch, missing"
gone text "Sells the stolen wicks."
fill in form "Edit article" textbox /^Name/ "Kapitän Salzlauge"
fill textbox "Appearance" "Ein Mantel, der nach Teer riecht."
fill textbox "Secret" "Verkauft die gestohlenen Dochte."
click button ="Save"
see h2 "Captain Brine"
see in region "Behind the screen" text "Sells the stolen wicks."
fill searchbox "Search NPCs" "Salzlauge"
see in list "NPCs" link /^Captain Brine/
gone in list "NPCs" link /^Tallow/
click button "Clear the search"
mcp get_article {"articleId":"<npc>","language":"de"}
answer "Verkauft die gestohlenen Dochte."
```

- **A player sees neither secret,** in no language.

```steps player
graphql mutation { updateMyPreferences(input: { locale: "de" }) { errors { ... on Error { message } } } }
reload
see h2 "Kapitän Salzlauge"
see text "Ein Mantel, der nach Teer riecht."
gone text "Verkauft die gestohlenen Dochte."
gone text "Sells the stolen wicks."
shot npc-player-german
mcp get_article {"articleId":"<npc>","language":"de"}
answer "Ein Mantel"
lacks "Verkauft die gestohlenen Dochte."
lacks "Sells the stolen wicks."
mcp list_articles {"campaignId":"<campaign>"}
lacks "Verkauft"
graphql mutation { updateMyPreferences(input: { locale: "en" }) { errors { ... on Error { message } } } }
reload
see h2 "Captain Brine"
gone text "Sells the stolen wicks."
```

### Choices and the character sheet

Preconditions: none. These steps run on their own, also without the steps above. They install the test plugin `mausritter`, whose creature
`Moss Warden` leaves a knack, two tricks and a temper open.

- **A campaign with that rule system,** an NPC and an own stat block for a second opponent.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/mausritter
answer /"status": "(imported|updated|unchanged)"/
```

```steps gm
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Root Hollow", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "Under the roots", pitch: "Find the old seed.", ruleSystemId: "mausritter", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id } errors { ... on Error { message } } } }
keep roots createCampaign campaign id
graphql mutation { createStatblock(input: { campaignId: "<roots>", name: "Old Crow", data: "{\"hp\":4,\"armour\":1}" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
signin
goto /campaigns/<roots>/npcs
click button "New NPC"
fill in form "New NPC" textbox /^Name/ "Mother Moss"
click in form "New NPC" button "Create"
see h2 "Mother Moss"
gone region ="Character sheet"
```

- **Choose.** Every open choice is named, a pick is saved at once and the values follow. `Trained` opens `Drill`.

```steps gm
click button "Choose a stat block"
fill combobox "Search a stat block" "Moss"
click option /^Moss Warden/
see in region ="Stat block" text ="4 open"
text region ="Character sheet" /5\s*\/\s*5/
click in region ="Knack" radio /Stout heart/
text region ="Character sheet" /7\s*\/\s*7/
click in region ="Temper" radio /Trained/
click in region ="Drill" radio /Shield drill/
see in region ="Tricks" text ="2 open"
settle
reload
checked in region ="Knack" radio /Stout heart/
checked in region ="Drill" radio /Shield drill/
text region ="Character sheet" /7\s*\/\s*7/
axe region ="Character sheet"
shot npc-choices
```

- **Hit points stay on the NPC,** and a reset is undone.

```steps gm
fill spinbutton "Damage or healing for Mother Moss" "3"
click button "Damage Mother Moss"
text region ="Character sheet" /4\s*\/\s*7/
settle
reload
text region ="Character sheet" /4\s*\/\s*7/
click button "Reset hit points and conditions"
text region ="Character sheet" /7\s*\/\s*7/
click button ="Undo"
text region ="Character sheet" /4\s*\/\s*7/
size 390 844
unscrolled region ="Character sheet"
unscrolled region ="Stat block"
shot npc-sheet-phone
size 1440 900
```

- **A fight** takes the same hit points and gives them back. The name in the order of initiative opens the NPC beside the fight, with the same
  hit points to change in either place.

```steps gm
goto /campaigns/<roots>/encounters
click link "New encounter"
click in form "New encounter" button "Create"
see h2 "Encounter 1"
click button "Add opponents and allies"
click option /^Mother Moss/
click option /^Old Crow/
settle
goto /campaigns/<roots>/sessions
click link "New session"
click in form "New session" button "Create"
see h2 "Session 1"
click link "Run session"
click tab "Encounter"
click button ="Encounter"
click option "Encounter 1"
click button "Start the fight"
text list "Fighters of Mother Moss" /4\s*\/\s*7/
fill spinbutton "Damage or healing for Mother Moss" "1"
click button "Damage Mother Moss"
text list "Fighters of Mother Moss" /3\s*\/\s*7/
settle
click in list "Fighters of Mother Moss" link "Mother Moss"
see in complementary "Tool: Details" h2 "Mother Moss"
text in complementary "Tool: Details" region ="Stat block" /3\s*\/\s*7/
fill in complementary "Tool: Details" spinbutton "Damage or healing for Mother Moss" "1"
click in complementary "Tool: Details" button "Heal Mother Moss"
text in complementary "Tool: Details" region ="Stat block" /4\s*\/\s*7/
text list "Fighters of Mother Moss" /4\s*\/\s*7/
settle
fill in list "Fighters of Mother Moss" spinbutton "Damage or healing for Mother Moss" "1"
click in list "Fighters of Mother Moss" button "Damage Mother Moss"
text in complementary "Tool: Details" region ="Stat block" /3\s*\/\s*7/
unscrolled complementary "Tool: Details"
shot fight-npc-panel
settle
click in complementary "Tool: Details" button ="Close"
goto /campaigns/<roots>/npcs
click link /^Mother Moss/
text region ="Character sheet" /3\s*\/\s*7/
shot npc-after-fight
```

- **Other picks change a running fight,** and an ended fight keeps the values it ended with, whatever happens to the NPC afterwards.

```steps gm
click in region ="Knack" radio /Quick paws/
text region ="Character sheet" /1\s*\/\s*5/
settle
goto /campaigns/<roots>/sessions
click link /^Session 1/
click link "Run session"
click tab "Encounter"
text list "Fighters of Mother Moss" /1\s*\/\s*5/
goto /campaigns/<roots>/npcs
click link /^Mother Moss/
click in region ="Knack" radio /Stout heart/
text region ="Character sheet" /3\s*\/\s*7/
settle
goto /campaigns/<roots>/sessions
click link /^Session 1/
click link "Run session"
click tab "Encounter"
text list "Fighters of Mother Moss" /3\s*\/\s*7/
click button "End fight"
see text "Choose who fights, then roll initiative."
click button ="Encounter"
click option "Encounter 1"
see heading "This fight has ended"
goto /campaigns/<roots>/npcs
click link /^Mother Moss/
click button "Reset hit points and conditions"
text region ="Character sheet" /7\s*\/\s*7/
settle
graphql { node(id: "<roots>") { ... on Campaign { sessions { run { fights { endedAt fighters { name damage maximumHitPoints statblockMaximumHitPoints } } } } } } }
answer /"name": "Mother Moss",\s*"damage": 4,\s*"maximumHitPoints": 7,\s*"statblockMaximumHitPoints": 7/
click button ="Undo"
text region ="Character sheet" /3\s*\/\s*7/
settle
```

- **Another stat block drops the choices,** so it asks first. `Undo` brings them back.

```steps gm
click button "Remove Moss Warden"
see alertdialog "Remove the stat block?"
click in alertdialog button "Cancel"
checked in region ="Knack" radio /Stout heart/
click button "Remove Moss Warden"
click in alertdialog button "Remove stat block"
gone region ="Stat block"
click button ="Undo"
checked in region ="Knack" radio /Stout heart/
settle
reload
checked in region ="Knack" radio /Stout heart/
text region ="Character sheet" /3\s*\/\s*7/
```

## Gotchas

- `link ="Tallow"` needs the `=`, because the entry in the list starts with the same name.
- The name of a hidden NPC stays readable in the text. Only the link is gone.
- Only the first mention of a name becomes a link, and only from 4 letters on.
- Links typed with `@` or `[[` are not driven.
