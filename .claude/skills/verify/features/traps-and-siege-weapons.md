# Put traps and siege weapons into an encounter

A game master puts compendium entries without a stat block, such as traps and siege weapons, into an encounter, prepares how many there are, a
note, a fixed initiative and a level range, and uses their text, values and rolls in the fight. They do not change the difficulty. Only a rule
system that names kinds of hazards shows any of this.

## Sub-features

- `hazard-add` adds entries of the hazard kinds only, removes them and undoes that.
- `hazard-prepare` keeps number, note, fixed initiative and level range.
- `hazard-values` shows text, values and rolls for the level that counts.
- `hazard-fight` lists them in the fight with note, rolls and the hit points of each copy, whose maximum can be changed.
- `hazard-initiative` keeps a hazard without initiative out of the order, takes it in and out again.
- `hazard-late` adds what the encounter got after the start.
- `hazard-rights` shows a player nothing of this.
- `hazard-agent` changes them over MCP, and changing the combatants keeps them.

## How to get to it (user POV)

- Campaign, `Plan`, then `Encounters`: the section `Hazards and objects` of an encounter and of `New encounter`.
- A running session, tab `Encounter`: the section `Hazards and objects` below the order of initiative.

## Driving it with verify.ts

Preconditions: none. It installs the invented rule system `rope-warden` and creates a world, a campaign, a session and an encounter of its own.

- **A rule system with hazards,** a campaign with a session, and a player.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/rope-warden
answer /"status": "(imported|updated|unchanged)"/
```

```steps gm
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Gorge Country", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "The high crossing", ruleSystemId: "rope-warden", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id world { worldId } } errors { ... on Error { message } } } }
keep crossing createCampaign campaign id
keep gorge createCampaign campaign world worldId
graphql mutation { createSession(input: { campaignId: "<crossing>", title: "Over the gorge" }) { session { id } errors { ... on Error { message } } } }
keep climb createSession session id
graphql mutation { inviteToCampaign(input: { id: "<crossing>", invitee: { name: "Paul" }, role: PLAYER }) { campaign { membership { invitations { token } } } errors { ... on Error { message } } } }
keep crossingToken inviteToCampaign campaign membership invitations 0 token
signin
```

```steps player
graphql mutation { acceptInvitation(input: { token: "<crossingToken>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
```

- **A new encounter** with an opponent, a trap and two siege weapons. Only hazard kinds can be picked. Removing and `Undo`.

```steps gm
goto /campaigns/<crossing>/encounters/new
click button "Add opponents and allies"
click option /^Cliff marten/
click button "Add opponents and allies"
click button "Add hazards and objects"
gone option /^Cliff marten/
gone option /^Hemp line/
click option /^Snapping line/
click option /^Stone slinger/
click button "Add hazards and objects"
click in listitem "Stone slinger" button "One more"
value spinbutton "Number of Stone slinger" "2"
fill textbox "Note on Stone slinger" "Aimed at the rope bridge"
click button "Remove Snapping line"
gone listitem "Snapping line"
focused button "Add hazards and objects"
click last button "Undo"
see listitem "Snapping line"
click switch "In the initiative: Snapping line"
fill spinbutton "Initiative of Snapping line" "25"
press Tab
see in listitem "Snapping line" text "Counts now: Levels 1 to 4"
click combobox "Level of Snapping line"
click option "Levels 5 to 8"
click button "Text, values and rolls: Snapping line"
see in listitem "Snapping line" button "Roll Harm: 3d6"
see in listitem "Snapping line" text ="14"
axe main
shot builder
click button ="Session"
click option "Over the gorge"
click in form "New encounter" button "Create"
see listitem "Stone slinger"
settle
reload
value spinbutton "Number of Stone slinger" "2"
value textbox "Note on Stone slinger" "Aimed at the rope bridge"
value spinbutton "Initiative of Snapping line" "25"
graphql { campaign(id: "<crossing>") { encounters { id combatants { id } hazards { id name quantity note initiative level } } } }
keep trail campaign encounters 0 id
answer /"name": "Snapping line",\s+"quantity": 1,\s+"note": null,\s+"initiative": 25,\s+"level": 5/
answer /"name": "Stone slinger",\s+"quantity": 2,\s+"note": "Aimed at the rope bridge",\s+"initiative": null,\s+"level": null/
size 390 844
touch on
settle
unscrolled main
tappable button "Text, values and rolls: Stone slinger"
tappable button "Remove Stone slinger"
scroll heading ="Hazards and objects"
shot builder-phone
touch off
size 1440 900
```

- **The fight.** The weapons wait outside the order, the trap stands in it with its fixed value and is not rolled for.

```steps gm
goto /campaigns/<crossing>/sessions/<climb>/run?tab=initiative&encounter=<trail>
see region "Hazards and objects"
click button "Start the fight"
see list "Order of initiative"
click button "Roll initiative"
value spinbutton "Initiative of Snapping line" "25"
gone in list "Order of initiative" text /Stone slinger/
see in list "Copies of Stone slinger" text /Stone slinger 2/
see in region "Hazards and objects" text "Aimed at the rope bridge"
see in region "Hazards and objects" button "Roll Throw: 1d20+4"
fill spinbutton "Damage or healing for Stone slinger 1" "6"
click button "Damage Stone slinger 1"
settle
graphql { node(id: "<climb>") { ... on Session { run { fights { fighters { name number damage maximumHitPoints initiative hazardId } } } } } }
answer /"name": "Stone slinger",\s+"number": 1,\s+"damage": 6,\s+"maximumHitPoints": 40,\s+"initiative": null/
click button "Change the maximum of Stone slinger 2"
fill spinbutton "Maximum hit points of Stone slinger 2" "25"
click button "Set the maximum of Stone slinger 2"
settle
graphql { node(id: "<climb>") { ... on Session { run { fights { fighters { name number damage maximumHitPoints initiative } } } } } }
answer /"name": "Stone slinger",\s+"number": 2,\s+"damage": 0,\s+"maximumHitPoints": 25/
axe main
shot fight
```

- **Into the initiative and out again,** and a level range changed while fighting.

```steps gm
fill spinbutton "Initiative of Stone slinger" "30"
press Tab
click button "Put into the initiative: Stone slinger"
see in list "Order of initiative" text /Stone slinger 1/
click button "Start round 1"
see text "Round 1 · Stone slinger"
click button "Take out of the initiative: Stone slinger"
see text "Round 1 · Snapping line"
gone in list "Order of initiative" text /Stone slinger/
click combobox "Level of Snapping line"
click option "Levels 9 to 12"
see in region "Hazards and objects" button "Roll Harm: 5d6"
```

- **The agent** adds weather to the encounter. Changing the combatants keeps the hazards. The fight offers to add the weather.

```steps gm
mcp list_campaigns
keep crossinguuid "The high crossing" id
mcp list_encounters {"campaignId":"<crossinguuid>"}
keep trailuuid 0 id
keep martenuuid 0 combatants 0 id
keep snareuuid 0 hazards 0 id
keep slingeruuid 0 hazards 1 id
mcp change_encounter_hazards {"encounterId":"<trailuuid>","hazards":[{"id":"<snareuuid>","name":"Snapping line","entryId":"rope-warden:snare:snapping-line","quantity":1,"initiative":25,"level":9},{"id":"<slingeruuid>","name":"Stone slinger","entryId":"rope-warden:war-engine:stone-slinger","quantity":2,"note":"Aimed at the rope bridge"},{"name":"Cross gale","entryId":"rope-warden:weather:cross-gale","quantity":1}]}
mcp change_encounter_combatants {"encounterId":"<trailuuid>","combatants":[{"id":"<martenuuid>","name":"Cliff marten","side":"Enemy","quantity":2,"entryId":"rope-warden:beast:cliff-marten"}]}
mcp get_encounter {"encounterId":"<trailuuid>"}
answer "Cross gale"
answer "Aimed at the rope bridge"
refused "hazard" mcp change_encounter_hazards {"encounterId":"<trailuuid>","hazards":[{"name":"Hemp line","entryId":"rope-warden:rope:hemp-line","quantity":1}]}
reload
click button "Add to the fight: Cross gale"
see list "Copies of Cross gale"
gone button "Add to the fight: Cross gale"
shot late
```

- **A player gets nothing.**

```steps player
signin
graphql { campaign(id: "<crossing>") { encounters { hazards { name } } } }
answer /"encounters": \[\]/
graphql { encounter(id: "<trail>") { hazards { name } } }
answer "\"encounter\": null"
refused "not found" graphql mutation { changeEncounterHazards(input: { id: "<trail>", hazards: [] }) { errors { ... on Error { message } } } }
goto /campaigns/<crossing>/encounters/<trail>
gone text "Stone slinger"
gone heading ="Hazards and objects"
```

- **After the end,** and in German.

```steps gm
goto /campaigns/<crossing>/sessions/<climb>/run?tab=initiative&encounter=<trail>
click button "End fight"
see heading "This fight has ended"
see in region "Hazards and objects" text "34 of 40 hit points"
gone button "Put into the initiative: Stone slinger"
gone combobox "Level of Snapping line"
goto /settings/appearance
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<crossing>/encounters/<trail>
see heading ="Gefahren und Objekte"
see button "Gefahren und Objekte hinzufügen"
see switch "In der Initiative: Snapping line"
size 390 844
settle
unscrolled main
scroll heading ="Gefahren und Objekte"
shot german-phone
size 1440 900
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
graphql mutation { deleteCampaign(input: { id: "<crossing>" }) { errors { ... on Error { message } } } }
graphql mutation { deleteWorld(input: { id: "<gorge>" }) { errors { ... on Error { message } } } }
```

## Gotchas

- The campaign has no character, so a trap that follows the party counts its lowest level range.
- Names of hazards are saved as they were added, so they stay English in German.
- Not driven: a party that sets the range, a rule system without hazard kinds, a retired content pack and an agent in the Studio.
  Tests of the app cover the first three.
