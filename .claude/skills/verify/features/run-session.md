# Run a session with a fight

A game master plans a session and an encounter, then runs the session: scenes, live notes, initiative, rounds and damage are kept, also after a
reload, and start the session log.

## Sub-features

- `session-create` plans a session on the next date of the rhythm.
- `encounter-build` adds opponents and links the encounter to the session.
- `encounter-page` shows difficulty, characters, opponents and links in one column. Each opponent is a card with its controls below the name.
- `encounter-loot` folds the loot of a row into one line that opens, and says for a loot item of a row of several opponents whether each has it or only some.
- `encounter-scenes` links one encounter to several scenes.
- `scene-run` starts with a scene, goes on to the next one and keeps the path.
- `live-notes` writes the notes of the session in the tool `Live notes` beside every tab, saves by itself, and keeps text and cursor while another
  tool is shown or the panel is closed. Only the page of the running session has the tool, and leaving it closes the panel.
- `scene-npcs` shows the NPCs of the running scene and adds one, for this session only or for good.
- `scene-side` keeps the NPCs, the present characters and the encounters at the top of the columns beside the scene. From 1024 px of the main
  area "Where from" is left and "Where to" right of it, from 640 px both are right of it, below that they follow the scene.
- `npc-panel` opens every NPC and character of the running session beside the page, from the scene, the tabs and the order of initiative. The stat
  block of an NPC stands on top there, with the hit points and conditions of its page and of the fight, and only the game master sees it.
- `log-draft` fills a new log with the scenes and the live notes.
- `fight-run` rolls initiative, starts rounds and records damage.
- `fight-temporary` gives, changes and removes temporary hit points of a monster and of a character. A lower value is
  taken only on request, and the character keeps its value on the sheet.
- `fight-conditions` switches conditions of a monster and of a character, with levels and descriptions.
- `fight-npc` keeps hit points and conditions of an NPC on its article, so that they are the same before, in and after a fight. An ended fight
  keeps the values it ended with. Monsters keep theirs in the fight. Driven in [Describe people of the game master](manage-npcs.md).
- `fight-persist` restores the running fight after a reload.
- `fight-line-up` chooses who takes part before the fight starts, without a change to the encounter.
- `fight-late` adds combatants to a running fight, gives them an initiative and removes fighters with undo.
- `fight-end` marks the encounter as played.
- `fight-loot` sums up the loot of a fight with its origin, that of defeated opponents first while the fight runs, all of it after the end.
- `loot-hand-out` rolls the dice in a text for every opponent, checks loot off and gives it to the inventory of a character, with undo.
- `run-npcs` shows the NPCs of the running scene with the values that the rule plugin puts first, and opens one beside them.
- `run-characters` shows the characters of the players with hit points and values, and opens a sheet beside them.
- `session-presence` leaves out a character that is absent from one session (`setSessionCharacterPresence`, MCP
  `set_session_character_presence`).
- `run-input` keeps what is typed while another tab or a detail is shown.
- `scenes-played` marks the scenes of the path when the session counts as played, and `Not played yet` takes that back.
  The start scene counts until another scene is entered.
- `played-before` names, while a later session is led, the sessions in which a scene was played.

## How to get to it (user POV)

- Campaign, `Sessions`, then `New session`, `Without a date` or a date under "Next free dates".
- Campaign, `Plan`, then `Encounters` in the navigation `Planning`.
- Dashboard: `Upcoming sessions`. Overview: `Sessions`, or `Open sessions` under "Next steps".
- Page of the session: `New encounter` and `Add an existing encounter`. A running session: tab `Encounter`.
- Command bar: `New session`, `Run session`, `Open session`, `New encounter`, `Next turn`, `Write session log`.
- Tab `Scene`: the keys `1` to `9` open a scene under `Where to`, `Backspace` steps back.
- Tab `Encounter`: `Start the fight` and, after the end, `Start again` with the choice of who takes part. In a running fight `Add combatants`,
  `Remove … from the fight` at a fighter and `Remove all: …` at a group.
- Encounter, `Loot` at a row: `Each` or `Only some`, from two opponents in the row. The line `Loot: …` in the card opens the list with the dice.
- Tab `Encounter` in a running fight: `Loot` in the bar. After the end the loot stands below `This fight has ended`.
- `Run from here` on the page of a scene or a plot, see [Run the session from a scene or a plot](run-from-a-scene.md).
- `Run session` on the page of the session. An encounter linked to it offers `Run initiative`.
- A running session, tab `Scene`: `Other scene`, a scene under `Where to`. In `NPCs` the button `Add an NPC` opens the field
  `NPC` with `This session` or `Always in this scene`. `Characters` and `Encounters` stand beside the scene.
- A running session, any tab: the tool `Live notes` in the navigation `Tools`, ⌘J or Ctrl J, or `Open tool: Live notes` in the command bar.
- A running session, tabs `NPCs` and `Characters`: a card opens the NPC or the sheet beside the page, `Here in this session` says who is there.
- Page of the encounter: `Add a scene` under `Scenes`.
- Page of the session, region `Session log`, `Write log`.
- Page of the session: `Mark as played`, `Not played yet`.

## Driving it with verify.ts

Preconditions: a fresh launch. The campaign has no session and no encounter. The seed contains the own stat block `Wax Guard` with 13 hit
points, the NPC `Tallow` and the scene `Fog on the pier`, which leads to `The cellar door`.

- **Plan the session.**

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Sessions"
click link "New session"
click in form "New session" button "Create"
see h2 "Session 1"
see button /^Status: Scheduled/
```

- **Build the encounter.** Two guards, linked to the session and to two scenes. The list of the picker keeps its height, so that a search with few
  matches moves nothing below it.

```steps gm
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Encounters"
click link "New encounter"
click in form "New encounter" button "Create"
see h2 "Encounter 1"
click button "Add opponents and allies"
click option "Wax Guard"
click in listitem "Wax Guard" button "One more"
value spinbutton "Number of Wax Guard" "2"
click button ="Session"
click option "Session 1"
see link "Open Session 1"
click button "Add a scene"
click option "Fog on the pier"
see in list "Scenes" link "Fog on the pier"
click button "Add a scene"
click option "The cellar door"
see in list "Scenes" link "The cellar door"
see option /^Aboleth/
place scenes button "Add a scene"
fill combobox "Search monsters, stat blocks and NPCs" "Wax Guard"
gone option /^Aboleth/
unmoved scenes button "Add a scene"
settle
reload
see in list "Scenes" link "Fog on the pier"
see in list "Scenes" link "The cellar door"
shot encounter
```

- **Run the scenes.** The group starts at the pier and follows the wax. The path is there again after a reload.

```steps gm
click link "Open Session 1"
see h2 "Session 1"
click link "Run session"
see h2 "No scene yet"
click button "Other scene"
click option "Fog on the pier"
see h2 "Fog on the pier"
see button "Run initiative: Encounter 1"
click in region "Where to" button /The cellar door.*if they follow the wax/
see h2 "The cellar door"
text list "Scenes that lead here" "Came from here"
gone switch "Live notes"
settle
reload
see h2 "The cellar door"
text list "Path so far" /Fog on the pier.*The cellar door/
shot scenes
```

- **Live notes beside the page.** They save by themselves, also when another tool is opened at once. One click leads back to the same place in the
  text: what is typed next lands in the middle, where the cursor was.

```steps gm
click in navigation "Tools" button "Live notes"
focused in complementary "Tool: Live notes" textbox "Notes of this session"
type "The miller about the keys."
text in complementary "Tool: Live notes" status "Saving…"
text in complementary "Tool: Live notes" status "Saved"
press "Home"
press "ControlOrMeta+ArrowRight"
press "ControlOrMeta+ArrowRight"
type " lied"
click in navigation "Tools" button "Compendium"
see in complementary "Tool: Compendium" searchbox "Search the compendium"
click in navigation "Tools" button "Live notes"
focused in complementary "Tool: Live notes" textbox "Notes of this session"
text in complementary "Tool: Live notes" textbox "Notes of this session" "The miller lied about the keys."
type "!!"
text in complementary "Tool: Live notes" textbox "Notes of this session" "The miller lied!! about the keys."
click in complementary "Tool: Live notes" button "Close"
gone complementary "Tool: Live notes"
press "ControlOrMeta+j"
focused in complementary "Tool: Live notes" textbox "Notes of this session"
press "Backspace"
press "Backspace"
text in complementary "Tool: Live notes" textbox "Notes of this session" "The miller lied about the keys."
text in complementary "Tool: Live notes" status "Saved"
unscrolled complementary "Tool: Live notes"
axe complementary "Tool: Live notes"
shot live-notes
settle
reload
text in complementary "Tool: Live notes" textbox "Notes of this session" "The miller lied about the keys."
```

- **Only while leading.** Leaving the page saves what was typed last and closes the panel. The page of the session has no such tool, and coming back
  opens nothing by itself.

```steps gm
press "ControlOrMeta+j"
press "ControlOrMeta+End"
type " Ask twice."
click link "Back to the session"
see h2 "Session 1"
gone complementary "Tool: Live notes"
gone in navigation "Tools" button "Live notes"
see in navigation "Tools" button "Details"
click link "Run session"
see h2 "The cellar door"
see in navigation "Tools" button "Live notes"
gone complementary "Tool: Live notes"
press "ControlOrMeta+p"
see dialog "Command bar"
type ">Live notes"
click in dialog "Command bar" option "Open tool: Live notes"
focused in complementary "Tool: Live notes" textbox "Notes of this session"
text in complementary "Tool: Live notes" textbox "Notes of this session" "The miller lied about the keys. Ask twice."
click in complementary "Tool: Live notes" button "Close"
```

- **On a phone** the tool comes from below, like the others.

```steps gm on web
signin
goto /
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "Sessions"
click link /Session 1/
see h2 "Session 1"
click link "Run session"
see h2 "The cellar door"
size 390 844
click button ="Tools"
click in dialog button "Live notes"
text in dialog "Live notes" textbox "Notes of this session" "The miller lied about the keys. Ask twice."
unscrolled dialog "Live notes"
shot live-notes-phone
press Escape
gone dialog "Live notes"
size 1440 900
```

- **NPCs while leading.** The scene has no NPC yet. One joins for this session only and is still there after a reload. Then the same one is
  added for good. Taking it out of the scene again leaves the one of this session, and `Undo` brings it back.

```steps gm
see in region "NPCs" button "Add an NPC"
click in region "NPCs" button "Add an NPC"
checked in region "NPCs" radio "This session"
click in region "NPCs" button ="NPC"
click option /^Tallow/
see in region "NPCs" text "Only this session"
settle
reload
see h2 "The cellar door"
see in region "NPCs" link "Tallow"
see in region "NPCs" text "Only this session"
see in region "NPCs" button "Remove Tallow from this session"
click in region "NPCs" button "Add an NPC"
click in region "NPCs" radio "Always in this scene"
click in region "NPCs" button ="NPC"
click option /^Tallow/
see in region "NPCs" button "Remove Tallow from this scene"
gone in region "NPCs" text "Only this session"
click in region "NPCs" button "Remove Tallow from this scene"
see in region "NPCs" text "Only this session"
click button ="Undo"
see in region "NPCs" button "Remove Tallow from this scene"
settle
reload
see in region "NPCs" button "Remove Tallow from this scene"
shot scene-npcs
graphql { myCampaigns { id name articles { articleId name } } }
keep gcellar myCampaigns "The Dimming Lamps" articles "The cellar door" articleId
graphql { node(id: "<gcellar>") { ... on Article { name assignedNpcs { name } } } }
answer /"The cellar door",\s+"assignedNpcs": \[\s+\{\s+"name": "Tallow"/
```

- **The NPCs beside the scene.** `Tallow` has the stat block of the seed. The card shows its values, a click opens the stat block and below it
  the text without leaving the page, and an improvised note that is not saved yet stays.

```steps gm
fill textbox "Improvised…" "The bell rings"
click tab "NPCs"
see h2 "NPCs in The cellar door"
text listitem "Tallow" /Hit Points\s*13\s*Armor Class/
click in listitem "Tallow" link "Tallow"
see in complementary "Tool: Details" h2 "Tallow"
see in complementary "Tool: Details" in region ="Stat block" text "Game masters only"
fits in complementary "Tool: Details" progressbar "Hit points of Tallow"
fits in complementary "Tool: Details" button "Add a condition"
above in complementary "Tool: Details" region ="Stat block" in complementary "Tool: Details" text "Buys candle ends"
above in complementary "Tool: Details" region ="Stat block" in complementary "Tool: Details" region "Behind the screen"
unscrolled complementary "Tool: Details"
axe in complementary "Tool: Details" region ="Stat block"
see h2 "NPCs in The cellar door"
shot run-npcs
click tab "Scene"
see in complementary "Tool: Details" h2 "Tallow"
value textbox "Improvised…" "The bell rings"
click in complementary "Tool: Details" button "Close"
```

- **The columns beside the scene.** Three columns, with the lists of the scene on top. With `Tallow` open the scene stays left and all lists stand
  right of it. On a phone they follow the scene. What is typed stays, and closing the panel gives the keyboard back to the link.

```steps gm
gone complementary "Tool: Details"
beside region "NPCs" region "The cellar door" 40
beside region "The cellar door" region ="Encounters" 40
above region "NPCs" region "Where from"
above region ="Encounters" region "Where to"
click in region "NPCs" link "Tallow"
see in complementary "Tool: Details" h2 "Tallow"
beside region "The cellar door" region "NPCs" 40
flush region "NPCs" region ="Encounters"
above region "NPCs" region ="Encounters"
above region "Where to" region "Where from"
value textbox "Improvised…" "The bell rings"
unscrolled main
axe main
shot scene-columns-open
click in complementary "Tool: Details" button "Close"
focused in region "NPCs" link "Tallow"
size 688 900
beside region "The cellar door" region "NPCs" 40
click in region "NPCs" button "Add an NPC"
unscrolled main
shot scene-columns-narrow
size 390 844
above region "The cellar door" region "NPCs"
above region "NPCs" region ="Encounters"
above region ="Encounters" region "Where to"
above region "Where to" region "Where from"
unscrolled region "NPCs"
unscrolled region ="Encounters"
shot scene-columns-phone
size 1440 900
fill textbox "Improvised…" ""
```

- **Hit points and conditions in the panel** are there again after a reload, and a reset takes them away.

```steps gm
click in region "NPCs" link "Tallow"
see in complementary "Tool: Details" h2 "Tallow"
fill spinbutton "Damage or healing for Tallow" "4"
click button "Damage Tallow"
text in complementary "Tool: Details" region ="Stat block" /9\s*\/\s*13/
click in complementary "Tool: Details" button "Add a condition"
click button ="Prone"
press "Escape"
settle
reload
text in complementary "Tool: Details" region ="Stat block" /9\s*\/\s*13/
see in list "Conditions of Tallow" button "Details of Prone"
shot run-npc-harmed
click in complementary "Tool: Details" button "Reset hit points and conditions"
text in complementary "Tool: Details" region ="Stat block" /13\s*\/\s*13/
gone list "Conditions of Tallow"
settle
click in complementary "Tool: Details" button "Close"
```

- **Start the fight.**

```steps gm
click button "Run initiative: Encounter 1"
click button "Start the fight"
click button "Roll initiative"
value spinbutton "Initiative of Wax Guard" /^-?\d+$/
click button "Start round 1"
see text /^Round 1/
```

- **Deal damage.** The first guard drops from 13 to 9, the second stays at 13.

```steps gm
fill spinbutton "Damage or healing for Wax Guard 1" "4"
click button "Damage Wax Guard 1"
text listitem "Wax Guard 1" /9\s*\/\s*13/
text listitem "Wax Guard 2" /13\s*\/\s*13/
click button "Next turn"
see text /^Round 2/
```

- **The live notes during the fight** are the same, and the fight stays beside them.

```steps gm
press "ControlOrMeta+j"
text in complementary "Tool: Live notes" textbox "Notes of this session" "The miller lied about the keys. Ask twice."
see text /^Round 2/
unscrolled main
shot fight-live-notes
click in complementary "Tool: Live notes" button "Close"
```

- **Conditions of a monster.** Several in one opening, a level up and down, and what one does. They are there again after a reload, and the
  second guard has none.

```steps gm
click in listitem "Wax Guard 1" button "Add a condition"
see dialog "Conditions of Wax Guard 1"
click button ="Prone"
click button "Raise Exhaustion"
click button "Raise Exhaustion"
pressed button ="Prone"
pressed button ="Exhaustion"
see text "Exhaustion: level 2 of 6"
click button "Lower Exhaustion"
see text "Exhaustion: level 1 of 6"
press "Escape"
gone dialog "Conditions of Wax Guard 1"
focused in listitem "Wax Guard 1" button "Change conditions"
click in list "Conditions of Wax Guard 1" button "Details of Prone"
see complementary "Tool: Details"
see in complementary "Tool: Details" h2 "Prone"
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
settle
reload
see in list "Conditions of Wax Guard 1" button "Details of Prone"
see in list "Conditions of Wax Guard 1" button "Details of Exhaustion 1"
see in listitem "Wax Guard 2" button "Add a condition"
gone in listitem "Wax Guard 2" button "Change conditions"
shot fight-conditions
```

- **Proof.** The fight survives a reload.

```steps gm
reload
see text /^Round 2/
text listitem "Wax Guard 1" /9\s*\/\s*13/
shot fight
```

- **Temporary hit points of a monster.** A lower value asks first. Damage uses the temporary points up before it counts,
  healing gives none back. The first guard ends at 9 again.

```steps gm
fill spinbutton "Damage or healing for Wax Guard 1" "5"
click button "Set temporary hit points of Wax Guard 1"
text listitem "Wax Guard 1" "+5 temporary"
fill spinbutton "Damage or healing for Wax Guard 1" "3"
click button "Set temporary hit points of Wax Guard 1"
see group "Temporary hit points of Wax Guard 1"
focused button "Use 5 for Wax Guard 1"
shot fight-temporary-choice
click button "Use 3 for Wax Guard 1"
gone group "Temporary hit points of Wax Guard 1"
focused spinbutton "Damage or healing for Wax Guard 1"
text listitem "Wax Guard 1" "+3 temporary"
settle
reload
text listitem "Wax Guard 1" "+3 temporary"
axe listitem "Wax Guard 1"
shot fight-temporary
size 390 844
unscrolled list "Order of initiative"
shot fight-temporary-phone
size 1440 900
fill spinbutton "Damage or healing for Wax Guard 1" "4"
click button "Damage Wax Guard 1"
text listitem "Wax Guard 1" /8\s*\/\s*13/
gone button "Remove the temporary hit points of Wax Guard 1"
fill spinbutton "Damage or healing for Wax Guard 1" "2"
click button "Set temporary hit points of Wax Guard 1"
fill spinbutton "Damage or healing for Wax Guard 1" "1"
click button "Heal Wax Guard 1"
text listitem "Wax Guard 1" /9\s*\/\s*13/
text listitem "Wax Guard 1" "+2 temporary"
click button "Remove the temporary hit points of Wax Guard 1"
gone button "Remove the temporary hit points of Wax Guard 1"
focused spinbutton "Damage or healing for Wax Guard 1"
settle
reload
text listitem "Wax Guard 1" /9\s*\/\s*13/
gone button "Remove the temporary hit points of Wax Guard 1"
```

- **A character in the fight.** A character created after the fight started joins it. What changes in the tracker is on its sheet. It is deleted
  again, so that the campaign has no characters for the journeys after this one.

```steps gm
graphql { myCampaigns { id name } }
keep lamps myCampaigns "The Dimming Lamps" id
graphql mutation { startCampaignCharacter(input: { campaignId: "<lamps>" }) { character { id } errors { ... on Error { message } } } }
keep nils startCampaignCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<nils>", stepId: "details", state: $state, name: "Nils Tallow" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"dnd-2024\",\"level\":1,\"values\":{\"str\":10,\"dex\":10,\"con\":10,\"int\":10,\"wis\":10,\"cha\":10},\"choices\":{\"create#alignment\":{\"options\":[\"neutral\"]},\"dnd-2024:class:monk#skills\":{\"entries\":[\"dnd-2024:skill:acrobatics\",\"dnd-2024:skill:athletics\"]},\"dnd-2024:class:monk#tool\":{\"entries\":[\"dnd-2024:tool:alchemists-supplies\"]},\"create#languages\":{\"entries\":[\"dnd-2024:language:common-sign-language\",\"dnd-2024:language:draconic\"]},\"dnd-2024:feat:magic-initiate-cleric#cantrips\":{\"entries\":[\"dnd-2024:spell:guidance\",\"dnd-2024:spell:light\"]},\"dnd-2024:feat:magic-initiate-cleric#spellcasting-ability\":{\"options\":[\"int\"]},\"create#ability-method\":{\"options\":[\"roll\"]},\"create#rolled-scores\":{\"rolls\":[12,16,12,10,16,10],\"assign\":{\"str\":12,\"dex\":16,\"con\":12,\"int\":10,\"wis\":16,\"cha\":10}},\"dnd-2024:background:acolyte#ability-scores\":{\"assign\":{\"cha\":2,\"int\":1}},\"dnd-2024:feat:magic-initiate-cleric#level-1-spell\":{\"entries\":[\"dnd-2024:spell:guiding-bolt\"]},\"dnd-2024:class:monk#equipment\":{\"options\":[\"a\"]},\"dnd-2024:background:acolyte#equipment\":{\"options\":[\"b\"]}},\"entries\":[{\"id\":\"dnd-2024:class:monk\"},{\"id\":\"dnd-2024:background:acolyte\"},{\"id\":\"dnd-2024:species:dwarf\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<nils>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql { myCampaigns { name membership { members { userId displayName } } } }
keep greta myCampaigns "The Dimming Lamps" membership members 0 userId
graphql mutation { changeCharacterOwner(input: { id: "<nils>", ownerId: "<greta>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
reload
click button "Add combatants"
click in dialog "Add combatants" button /^Nils Tallow/
click button "Add to the fight"
gone dialog "Add combatants"
see list "Fighters of Nils Tallow"
click in list "Fighters of Nils Tallow" button "Add a condition"
see dialog "Conditions of Nils Tallow"
click button ="Prone"
click button "Raise Exhaustion"
pressed button ="Prone"
pressed button ="Exhaustion"
shot tracker-overview
press "Escape"
see in list "Conditions of Nils Tallow" button "Details of Prone"
see in list "Conditions of Nils Tallow" button "Details of Exhaustion 1"
see in listitem "Wax Guard 2" button "Add a condition"
fill spinbutton "Damage or healing for Nils Tallow" "5"
click button "Set temporary hit points of Nils Tallow"
text list "Fighters of Nils Tallow" "+5 temporary"
settle
goto /characters/<nils>
see h1 "Nils Tallow"
text region "Hit Points" ", 5 temporary"
fill spinbutton "Amount" "3"
click button "Set temporary"
click button ="Use 3"
text region "Hit Points" ", 3 temporary"
see button "Details of Prone"
see button "Details of Exhaustion 1"
click button "Change conditions"
click button ="Prone"
gone button "Details of Prone"
press "Escape"
settle
click in navigation "Areas" link "Campaigns"
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Sessions"
click first link /Session 1/
click link "Run session"
click tab "Encounter"
see in list "Conditions of Nils Tallow" button "Details of Exhaustion 1"
gone in list "Conditions of Nils Tallow" button "Details of Prone"
text list "Fighters of Nils Tallow" "+3 temporary"
shot fight-temporary-character
click button "Remove the temporary hit points of Nils Tallow"
gone button "Remove the temporary hit points of Nils Tallow"
click tab "Characters"
see h2 "Characters in this session"
see in listitem "Nils Tallow" progressbar "Hit Points"
text listitem "Nils Tallow" /Armor Class.*Passive Perception/
click in listitem "Nils Tallow" link "Nils Tallow"
see in complementary "Tool: Details" h2 "Nils Tallow"
see h2 "Characters in this session"
unscrolled complementary "Tool: Details"
shot run-characters
click in complementary "Tool: Details" button "Close"
click tab "Scene"
click in region ="Characters" link "Nils Tallow"
see in complementary "Tool: Details" h2 "Nils Tallow"
see h2 "The cellar door"
click in complementary "Tool: Details" button "Close"
click tab "Characters"
click in toolbar "Here in this session" button "Nils Tallow"
see text "Nobody is here in this session."
click tab "Scene"
see region "NPCs"
gone region ="Characters"
click tab "Characters"
settle
reload
see text "Nobody is here in this session."
click in toolbar "Here in this session" button "Nils Tallow"
see link ="Nils Tallow"
settle
click tab "Encounter"
click button "Take Nils Tallow out of the fight"
see button "Bring Nils Tallow back"
settle
graphql mutation { deleteCharacter(input: { id: "<nils>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
reload
see listitem "Wax Guard 1"
```

- **End the fight.** The encounter counts as played.

```steps gm
click button "End fight"
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Encounters"
see h1 "Encounters"
text in list "Encounters" link /Encounter 1/ "Played"
see in list "Encounters" link "Scene: Fog on the pier"
see in list "Encounters" link "Scene: The cellar door"
shot played
```

- **Stored.** The encounter has the time it was played.

```steps gm
graphql { myCampaigns { encounters { title playedAt scenes { name } } } }
answer /"Encounter 1",\s+"playedAt": "\d{4}-/
answer "Fog on the pier"
answer "The cellar door"
```

- **Write the log.** It starts with the scenes in the text and the live notes in the secret part.

```steps gm
click in navigation "Campaign modes" link "Sessions"
click first link /Session 1/
see h2 "Session 1"
click in region "Session log" link "Write log"
text in form "New game master log" textbox ="Text" "Fog on the pier"
text in form "New game master log" textbox ="Text" "The cellar door"
gone in form "New game master log" in textbox ="Text" text /miller lied/
text in form "New game master log" textbox "Secret part" "The miller lied about the keys."
click in form "New game master log" button "Create"
see in article "Game master log" in region "Secret part" text /miller lied/
shot log
graphql { mySessions { title logs { text secret } } }
answer /"text": "## Scenes\\n\\n- Fog on the pier\\n- The cellar door"/
answer /"secret": "## Live notes\\n\\nThe miller lied about the keys. Ask twice."/
```

- **The scenes of a played session are marked,** and a later session says where they were played. The second session is deleted again and the
  first one is planned again, so that the journeys after this one find what they expect.

```steps gm
click button "Mark as played"
see button "Status: Played"
graphql { myCampaigns { id name articles { articleId name } } }
keep gpier myCampaigns "The Dimming Lamps" articles "Fog on the pier" articleId
graphql { node(id: "<gpier>") { ... on Article { isPlayed } } }
answer /"isPlayed": true/
click link "New session"
click in form "New session" button "Create"
see h2 "Session 2"
click link "Run session"
see h2 "No scene yet"
click button "Other scene"
click option /^Fog on the pier/
see h2 "Fog on the pier"
see text ="Played in"
see link ="Session 1"
text in region "Where to" button /The cellar door/ "Played in Session 1"
shot played-before
click link "Back to the session"
see h2 "Session 2"
click button "Delete Session 2"
gone link /Session 2/
click first link /Session 1/
see h2 "Session 1"
click button "Not played yet"
see button /^Status: Scheduled/
graphql { node(id: "<gpier>") { ... on Article { isPlayed } } }
answer /"isPlayed": false/
```

- **Choose who fights.** A second encounter has a fixed choice of characters. Nils comes back into the campaign after that, so the choice leaves
  him out, and the start screen says so. He, a second guard and one more guard take part, `Tallow` was added and left out again. The encounter
  stays as it was.

```steps gm
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Encounters"
click link "New encounter"
click in form "New encounter" button "Create"
see h2 "Encounter 2"
click button "Add opponents and allies"
click option "Wax Guard"
see spinbutton "Number of Wax Guard"
settle
graphql { myCampaigns { name encounters { id title } } }
keep second myCampaigns "The Dimming Lamps" encounters "Encounter 2" id
graphql mutation { changeEncounterParticipants(input: { id: "<second>", participantIds: [] }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { restoreCharacter(input: { id: "<nils>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
click in navigation "Campaign modes" link "Sessions"
click first link /Session 1/
click link "Run session"
click tab "Encounter"
click button ="Encounter"
click option "Encounter 2"
see region "Encounter 2"
unpressed button /^Nils Tallow/
see text /fixed choice without Nils Tallow/
shot line-up-left-out
click button /^Nils Tallow/
pressed button /^Nils Tallow/
gone text /fixed choice without/
fill spinbutton "Number of Wax Guard" "2"
click button "Add opponents and allies"
click option "Wax Guard"
click option "Tallow"
click button "Add opponents and allies"
click checkbox "Tallow"
unchecked checkbox "Tallow"
axe region "Encounter 2"
shot line-up
size 390 844
unscrolled region "Encounter 2"
shot line-up-phone
size 1440 900
click button "Start the fight"
see listitem "Wax Guard 3"
see list "Fighters of Nils Tallow"
gone list ="Fighters of Tallow"
click button "Remove Nils Tallow from the fight"
see text "Not in this fight: Nils Tallow"
shot not-in-fight
click last button ="Undo"
gone text "Not in this fight: Nils Tallow"
settle
reload
see listitem "Wax Guard 3"
see list "Fighters of Nils Tallow"
gone list ="Fighters of Tallow"
graphql { encounter(id: "<second>") { usesActiveParty combatants { name quantity } party { name takesPart } } }
answer /"usesActiveParty": false/
answer /"combatants": \[\s+\{\s+"name": "Wax Guard",\s+"quantity": 1\s+\}\s+\]/
answer /"name": "Nils Tallow",\s+"takesPart": false/
```

- **Join late, leave early.** The fight is in round 1 when `Tallow` and a fourth guard join. The guard takes the initiative of its group, `Tallow`
  rolls one. A whole group leaves and comes back with `Undo`, then one guard leaves for good.

```steps gm
click switch "Roll for characters too"
click button "Roll initiative"
click button "Start round 1"
see text /^Round 1/
click button "Add combatants"
see dialog "Add combatants"
gone in dialog "Add combatants" button /^Nils Tallow/
click button "Add opponents and allies"
click option "Wax Guard"
click option "Tallow"
axe dialog "Add combatants"
shot add-combatants
see option "Aboleth"
size 320 700
fits dialog "Add combatants"
size 390 844
click button "Add opponents and allies"
unscrolled dialog "Add combatants"
shot add-combatants-phone
size 1440 900
click button "Add to the fight"
gone dialog "Add combatants"
focused button "Add combatants"
see listitem "Wax Guard 4"
see text "No initiative yet"
scroll button ="Roll for Tallow"
shot late
click button ="Roll for Tallow"
gone text "No initiative yet"
value spinbutton ="Initiative of Tallow" /^-?\d+$/
settle
reload
see listitem "Wax Guard 4"
value spinbutton ="Initiative of Tallow" /^-?\d+$/
click button "Remove all: Wax Guard"
gone listitem /^Wax Guard/
click button ="Undo"
see listitem "Wax Guard 1"
see listitem "Wax Guard 4"
settle
reload
see listitem "Wax Guard 1"
click button "Remove Wax Guard 4 from the fight"
gone listitem "Wax Guard 4"
size 390 844
unscrolled list "Order of initiative"
shot fight-phone
size 1440 900
settle
reload
see listitem "Wax Guard 3"
gone listitem "Wax Guard 4"
```

- **End and start again.** The second encounter is deleted again.

```steps gm
click button "End fight"
see text "This fight has ended"
click button "Start again"
see region "Encounter 2"
click button "Cancel"
focused button "Start again"
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Encounters"
click in list "Encounters" link /Encounter 2/
click button "Delete Encounter 2"
gone in list "Encounters" link /Encounter 2/
settle
```

- **Loot for each or only for one.** Every guard has gold to roll, one of the three has an amulet.

```steps gm
click link "New encounter"
click in form "New encounter" button "Create"
see h2 "Encounter 2"
click button "Add opponents and allies"
click option "Wax Guard"
fill spinbutton "Number of Wax Guard" "3"
click button "Loot: Wax Guard"
see dialog "Loot of Wax Guard"
fill in dialog "Loot of Wax Guard" combobox "Add loot" "2d6 gold pieces"
click option "as free text"
checked in radiogroup "Who has 2d6 gold pieces" radio "Each"
fill in dialog "Loot of Wax Guard" combobox "Add loot" "Amulet of Health"
click option /^Amulet of Health/
click in radiogroup "Who has Amulet of Health" radio "Only some"
value spinbutton "How many have Amulet of Health" "1"
axe dialog "Loot of Wax Guard"
style in dialog "Loot of Wax Guard" first text "srd-5-2-1" transition-property "color"
shot loot-editor
size 320 700
unscrolled dialog "Loot of Wax Guard"
size 1440 900
press "Escape"
click button "Loot: 2d6 gold pieces, Amulet of Health"
see in list "Loot" text "1 of 3"
settle
reload
gone list "Loot"
focus button "Loot: 2d6 gold pieces, Amulet of Health"
press "Enter"
see in list "Loot" text "1 of 3"
beside in list "Loot" text "Average 7" button "Roll 2d6 gold pieces" 16
click button "Roll 2d6 gold pieces"
text in list "Loot" status /\d/
graphql { myCampaigns { name encounters { id title } } }
keep looted myCampaigns "The Dimming Lamps" encounters "Encounter 2" id
```

- **One column.** The order is the same in every width, and the explanation of the difficulty stands behind the hint.

```steps gm
above region "Difficulty" region "Characters taking part"
above region "Characters taking part" region "Opponents and allies"
above region "Opponents and allies" region "Scenes and session"
flush region "Difficulty" region "Scenes and session"
focus button "How the difficulty is rated"
press "Enter"
see dialog "How the difficulty is rated"
press "Escape"
axe article "Encounter 2"
shot encounter-page
size 1920 1080
flush region "Difficulty" region "Scenes and session"
shot encounter-page-wide
size 375 800
touch on
unscrolled article "Encounter 2"
shot encounter-page-phone
click button ="Loot: Wax Guard"
tappable button "Loot: 2d6 gold pieces"
touch off
size 1440 900
```

- **Loot during the fight.** The first guard falls, so its loot stands first. The view is kept in the address.

```steps gm
click in navigation "Campaign modes" link "Sessions"
click first link /Session 1/
click link "Run session"
click tab "Encounter"
click button ="Encounter"
click option "Encounter 2"
click button "Start the fight"
see listitem "Wax Guard 3"
click button ="Loot"
url "loot=shown"
gone list "From defeated opponents"
see in list "Still carried" listitem "Amulet of Health"
fill spinbutton "Damage or healing for Wax Guard 1" "13"
click button "Damage Wax Guard 1"
text in list "From defeated opponents" listitem "2d6 gold pieces" "Wax Guard 1"
see in list "From defeated opponents" listitem "Amulet of Health"
text in list "Still carried" listitem "2d6 gold pieces" "Wax Guard 2, 3"
gone in list "Still carried" listitem "Amulet of Health"
above list "From defeated opponents" list "Still carried"
settle
reload
see in list "From defeated opponents" listitem "Amulet of Health"
axe region ="Loot"
shot loot-in-fight
size 320 700
unscrolled region ="Loot"
size 1440 900
```

- **Roll and hand out.** The whole loot after the fight. The dice are rolled for each guard and the sum is kept. The gold becomes one item of
  Nils, `Undo` takes the amulet out again, and what is given stays after a reload.

```steps gm
click button "End fight"
see h2 "This fight has ended"
text in list "Loot of this fight" listitem "2d6 gold pieces" "Wax Guard 1, 2, 3"
see region ="Loot"
see in region ="Loot" text "0 of 4 handed out"
click button "Roll 2d6 gold pieces: 3"
text in listitem "2d6 gold pieces" status /\d+ gold pieces/
settle
reload
text in listitem "2d6 gold pieces" status /\d+ gold pieces/
click button "Give 2d6 gold pieces"
click in dialog "Give 2d6 gold pieces to a character" button "Nils Tallow"
see in listitem "2d6 gold pieces" text /^Given to Nils Tallow: \d+ gold pieces$/
checked checkbox "2d6 gold pieces handed out"
focused checkbox "2d6 gold pieces handed out"
click button "Give Amulet of Health"
click in dialog "Give Amulet of Health to a character" button "Nils Tallow"
see text ="Nils Tallow received Amulet of Health"
click last button ="Undo"
unchecked checkbox "Amulet of Health handed out"
settle
graphql { character(id: "<nils>") { play } }
answer "gold pieces"
lacks "amulet-of-health"
click checkbox "Amulet of Health handed out"
see in listitem "Amulet of Health" text "Handed out: 1"
see in region ="Loot" text "4 of 4 handed out"
click checkbox "Amulet of Health handed out"
unchecked checkbox "Amulet of Health handed out"
click button "Give Amulet of Health"
click in dialog "Give Amulet of Health to a character" button "Nils Tallow"
see text ="Nils Tallow received Amulet of Health"
settle
reload
see in listitem "Amulet of Health" text "Given to Nils Tallow: 1"
see in region ="Loot" text "4 of 4 handed out"
axe region ="Loot"
shot loot-handed-out
size 320 700
unscrolled region ="Loot"
touch on
tappable checkbox "Amulet of Health handed out"
touch off
size 1440 900
```

- **Stored.** The items are on the sheet, and the encounter is as it was prepared.

```steps gm
goto /characters/<nils>
see h1 "Nils Tallow"
click tab "Inventory"
see button "Remove Amulet of Health"
see button /^Remove \d+ gold pieces$/
shot loot-on-sheet
graphql { character(id: "<nils>") { play } }
answer "amulet-of-health"
answer /\d+ gold pieces/
graphql { encounter(id: "<looted>") { combatants { name quantity loot { entryId text carriers } } } }
answer /"quantity": 3/
answer /"text": "2d6 gold pieces",\s+"carriers": null/
answer /amulet-of-health",\s+"text": null,\s+"carriers": 1/
```

- **Nobody else** gets the run or the loot. What a player of the campaign gets is in [Prepare a session](prepare-session.md).

```steps player
graphql { encounter(id: "<looted>") { combatants { loot { text } } } }
answer /"encounter": null/
graphql { mySessions { title run { fights { lootMarks { text rolls } } } } }
lacks "gold pieces"
```

- **Clean up.** The encounter and Nils are deleted again, for the journeys after this one.

```steps gm
goto /campaigns/<lamps>/encounters/<looted>
see h2 "Encounter 2"
click button "Delete Encounter 2"
gone in list "Encounters" link /Encounter 2/
settle
graphql mutation { deleteCharacter(input: { id: "<nils>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
```

## Gotchas

- Only a character with a player is on the tab `Characters`, so `gm` becomes the player of `Nils Tallow`.
- `Tallow` stays an NPC of `The cellar door` after this journey.
- Not driven: stepping back, an improvised note on the path and reopening a fight.
- The editors of the notes and of the log are no input fields: check them with `text`, not `value`.
- The difficulty says `Not rated` because no finished character belongs to the campaign. That is no error.
- All fighters of one group share an initiative, so with one group every `Next turn` starts a new round.
- The dice of the loot are random. Assert that there is a number, never which one.
- Initiative is random. Assert that there is a number, never which one.
- The tracker shows a change at once and stores the changes one after the other. A reload within that moment loses the last one, so `reload`
  waits for the requests first.
