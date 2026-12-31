# Run a holding with facilities and turns

A character owns a holding as soon as the rule system allows one. The player adds and enlarges facilities, gives each an order when a turn is
due, and finds money and items on the sheet. The game master decides when a turn is due and sees all holdings of the campaign. The name of the
holding comes from the plugin. Only a rule system that offers it, with a content pack that has its rules, shows any of this.

## Sub-features

- `holding-absent` shows nothing without the content pack, and nothing while the character may not have a holding yet.
- `holding-add` adds a facility for money, with its limit, its requirements and the reason when it is locked. Undo gives the money back.
- `holding-change` enlarges, replaces and removes a facility.
- `holding-turn` gives orders in a turn that the game master called, pays them, and puts money and items into the inventory. Undo takes it back.
- `holding-event` rolls an event on the random table of the rules for the latest turn.
- `holding-history` lists the taken turns.
- `holding-connect` connects the holdings of two characters once both want it.
- `holding-overview` shows the game master every holding of the campaign and calls turns, for one or for all.

## How to get to it (user POV)

- The page of a character: a tab with the name of the holding, or a section of its own under a sheet without tabs. The invented rule system
  `drift-caravan` calls it `Way station` and has no tabs.
- The page of the characters of a campaign, for its game master: the switch `View`, as soon as one character has a facility or took a turn.
- The command bar on a character page offers to add a facility, to take the turn and to call one, and in that overview
  `<holdings>: call a turn for all`.

## Driving it with verify.ts

Preconditions: none. It installs the invented rule system `drift-caravan` and its content pack `drift-caravan-stations`, and creates a world, a
campaign and characters of its own.

- **Two players in a campaign,** still without the content pack.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/drift-caravan
answer /"status": "(imported|updated|unchanged)"/
http POST /admin/packages @src/packages/plugin-api/fixtures/content-packs/drift-caravan-stations
answer /"status": "(imported|updated|unchanged)"/
```

```steps gm
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Amber Dunes", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "Wells of the West", ruleSystemId: "drift-caravan", startLevel: 2, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id } errors { ... on Error { message } } } }
keep wells createCampaign campaign id
graphql mutation { inviteToCampaign(input: { id: "<wells>", invitee: { name: "Paul" }, role: PLAYER }) { campaign { membership { invitations { token } } } errors { ... on Error { message } } } }
keep wellsToken inviteToCampaign campaign membership invitations 0 token
```

```steps player
graphql mutation { acceptInvitation(input: { token: "<wellsToken>" }) { errors { ... on Error { message } } } }
graphql mutation { startCharacter(input: { campaignId: "<wells>", workflowId: "create" }) { character { id } errors { ... on Error { message } } } }
keep sefa startCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<sefa>", stepId: "review", state: $state, name: "Sefa Reed" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"drift-caravan\",\"level\":2,\"values\":{\"stamina\":3},\"choices\":{\"drift-caravan:role:drover#craft\":{\"entries\":[\"drift-caravan:tool:chisel\"]},\"drift-caravan:role:drover#kit\":{\"options\":[\"coins\"]},\"drift-caravan:home:dune#kit\":{\"options\":[\"coins\"]}},\"entries\":[{\"id\":\"drift-caravan:role:drover\"},{\"id\":\"drift-caravan:home:dune\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<sefa>" }) { errors { ... on Error { message } } } }
graphql mutation { startCharacter(input: { campaignId: "<wells>", workflowId: "create" }) { character { id } errors { ... on Error { message } } } }
keep ilo startCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<ilo>", stepId: "review", state: $state, name: "Ilo Marsh" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"drift-caravan\",\"level\":2,\"values\":{\"stamina\":3},\"choices\":{\"drift-caravan:role:drover#craft\":{\"entries\":[\"drift-caravan:tool:chisel\"]},\"drift-caravan:role:drover#kit\":{\"options\":[\"coins\"]},\"drift-caravan:home:dune#kit\":{\"options\":[\"coins\"]}},\"entries\":[{\"id\":\"drift-caravan:role:drover\"},{\"id\":\"drift-caravan:home:dune\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<ilo>" }) { errors { ... on Error { message } } } }
graphql mutation { changeCharacterPlay(input: { id: "<sefa>", patch: "{\"values\":{\"coins\":30,\"knots\":0}}" }) { errors { ... on Error { message } } } }
graphql mutation { changeCharacterPlay(input: { id: "<ilo>", patch: "{\"values\":{\"coins\":30,\"knots\":0}}" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
signin
goto /settings/appearance
click radio "Dark"
settle
goto /campaigns/<wells>/characters/<sefa>
see h1 "Sefa Reed"
see region "Condition"
gone heading ="Way station"
gone button "Add a facility"
shot without-the-book
```

- **The game master unlocks the book** with the rules for the campaign.

```steps admin
graphql { bookOwners(search: "Greta") { edges { node { id displayName } } } }
keep greta bookOwners edges 0 node id
graphql mutation { assignBook(input: { userId: "<greta>", bookId: "drift-caravan:drift-caravan-stations" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
```

```steps gm
graphql mutation { unlockCampaignBook(input: { campaignId: "<wells>", bookId: "drift-caravan:drift-caravan-stations" }) { campaign { id } errors { ... on Error { message } } } }
answer "\"errors\": null"
```

- **Add a facility:** the bell foundry says why it is locked, the spice mill can be paid. Undo gives the money back.

```steps player
goto /campaigns/<wells>/characters/<sefa>
see heading ="Way station"
see text "No turn is due"
see text "The game master calls the next turn."
gone button "Call a turn"
see text "Rooms: 0 of 2"
click button "Add a facility"
click in dialog "Add a facility" button ="Facility"
type "Bell"
click option /^Bell foundry/
see text "Something is missing."
text list "Requirements" /Missing:/
disabled in dialog "Add a facility" button "Add"
axe dialog "Add a facility"
shot facility-locked
click in dialog "Add a facility" button ="Facility"
type "Spice"
click option /^Spice mill/
see text "You can add this."
see in dialog "Add a facility" text ="5 MK"
see in dialog "Add a facility" text ="7 days"
shot facility-possible
click in dialog "Add a facility" button "Add"
see first text "Spice mill added"
gone dialog "Add a facility"
focused button "Add a facility"
see text "Under construction"
see text "Rooms: 1 of 2"
click last button "Undo"
see text "There is no facility yet."
click button "Add a facility"
click in dialog "Add a facility" button ="Facility"
type "Spice"
click option /^Spice mill/
click in dialog "Add a facility" button "Add"
gone dialog "Add a facility"
click button "Add a facility"
click in dialog "Add a facility" button ="Facility"
type "Water"
click option /^Water trough/
click in dialog "Add a facility" button "Add"
gone dialog "Add a facility"
settle
reload
see text "Rooms: 1 of 2"
see text "Yard: 1 of 2"
graphql { character(id: "<sefa>") { play } }
answer /coins\W+23\b/
refused "game master" graphql mutation { changeCharacterPlay(input: { id: "<sefa>", patch: "{\"holding\":{\"called\":1}}" }) { errors { ... on Error { message } } } }
```

- **The game master calls a turn** in the overview of the campaign. Undo takes the call back.

```steps gm
signin
goto /campaigns/<wells>/characters
see h1 "Characters"
click in radiogroup "View" radio "Way stations"
url "view=holdings"
see link "Sefa Reed"
gone link "Ilo Marsh"
see text "No turn is due"
click button "Call a turn for Sefa Reed"
see text "Turn 1 is due"
click last button "Undo"
see text "No turn is due"
click button "Call a turn for all"
see text "Turn 1 is due"
settle
reload
see text "Turn 1 is due"
axe main
shot overview
```

- **Take the turn:** the mill is finished with it, the trough has no order to give.

```steps player
goto /campaigns/<wells>/characters/<sefa>
see text "Turn 1 is due"
click button "Take the turn"
see dialog "Take turn 1"
see in dialog "Take turn 1" text "Will be finished"
axe dialog "Take turn 1"
shot first-turn
click in dialog "Take turn 1" button "Take the turn"
see first text "Turn 1 taken"
gone dialog "Take turn 1"
gone text "Under construction"
see in list "Taken turns" text "Spice mill, Small is finished"
```

- **Orders, costs and yields:** grinding costs 1 MK and gives spice pouches. An order for a large mill is locked with its reason.

```steps gm
click button "Call a turn for all"
see text "Turn 2 is due"
settle
```

```steps player
reload
click button "Take the turn"
see dialog "Take turn 2"
click in dialog "Take turn 2" button ="Spice mill, Small"
see option /Locked: Only in the size Large/
shot orders
click option /^Grind/
see in dialog "Take turn 2" text ="1 MK"
click in dialog "Take turn 2" button "Take the turn"
see first text "Turn 2 taken"
see in list "Taken turns" text "Paid 1 MK"
see in list "Taken turns" button "Spice pouch"
settle
graphql { character(id: "<sefa>") { play } }
answer /coins\W+22\b/
answer "spice-pouch"
```

- **An event** of the random table, and enlarging the mill while it works.

```steps player
click button "Roll an event"
see first text "Event of turn 2 rolled"
see button "Roll the event again"
see in list "Taken turns" text /^Event:/
click button "Enlarge Spice mill"
see dialog "Enlarge Spice mill"
see in dialog "Enlarge Spice mill" text ="8 MK"
axe dialog "Enlarge Spice mill"
shot enlarge
click in dialog "Enlarge Spice mill" button "Enlarge"
gone dialog "Enlarge Spice mill"
see text "Enlarging to Large"
click button "Remove Water trough"
see first text "Water trough removed"
gone button "Remove Water trough"
click last button "Undo"
see button "Remove Water trough"
settle
```

- **Connect two holdings.** The other character needs a facility first, then asks, and the first one agrees.

```steps player
goto /campaigns/<wells>/characters/<ilo>
click button "Add a facility"
click in dialog "Add a facility" button ="Facility"
type "Water"
click option /^Water trough/
click in dialog "Add a facility" button "Add"
gone dialog "Add a facility"
click button "Connect with a character"
click menuitem "Sefa Reed"
see text "has not answered yet"
settle
goto /campaigns/<wells>/characters/<sefa>
see text "wants to connect"
click button "Connect with Ilo Marsh"
see in list "Facilities of Ilo Marsh" button "Water trough"
settle
reload
see list "Facilities of Ilo Marsh"
see button "Disconnect from Ilo Marsh"
scroll heading ="Way station"
axe main
shot sheet-dark
size 390 844
touch on
settle
unscrolled main
tappable button "Add a facility"
tappable button "Enlarge Water trough"
tappable button "Remove Spice mill"
scroll heading ="Way station"
shot sheet-390
size 320 700
settle
unscrolled main
scroll heading ="Way station"
shot sheet-320
touch off
size 1440 900
```

- **The overview** now has both, with their connection. In the character page the game master may call and take turns too.

```steps gm
reload
see text "Connected with Ilo Marsh"
see text "Connected with Sefa Reed"
axe main
shot overview-both
size 390 844
settle
unscrolled main
shot overview-390
size 1440 900
goto /campaigns/<wells>/characters/<sefa>
see button "Call a turn"
```

- **German,** with the words of the rule system.

```steps player
goto /settings/appearance
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<wells>/characters/<sefa>
see heading ="Wegstation"
see button "Einrichtung hinzufügen"
see text "Kein Zug ist fällig"
unscrolled main
axe main
scroll heading ="Wegstation"
shot german
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
click radio "Light"
settle
```

## Gotchas

- The drover of the journey gets 30 MK from a `graphql` step, because the starting money of the invented rules is too little for a mill.
- `spice-mill` takes 7 days to build and a turn has 7 days, so it is finished with the first turn and works from the second one on.
- What the event table gives is random. The journey looks only at the heading.
- Not driven: a holding outside a campaign, where the player calls the turns, a sheet with tabs, a locked character, an order over several turns,
  the refusals of the plugin API and replacing a facility. Their tests are in `@lorewyrm/shared`, the server and `@lorewyrm/plugin-api`.
