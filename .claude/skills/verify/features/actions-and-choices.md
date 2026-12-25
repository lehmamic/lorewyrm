# Use actions and change choices at a rest

The sheet of a character lists what it can do, with rolls, a short explanation and limited uses to tick off, and filters the list. A rule system can
mark a choice as changeable at a rest: after that rest the sheet offers to change it, and at any time the same dialog opens. The print has the same
actions.

## Sub-features

- `action-list` shows name, rolls, damage, properties and explanation of every action, grouped as the rule system declares.
- `action-filter` offers only the filters that have an entry and keeps the choice in the address.
- `action-uses` ticks off a limited use at the action, the same value as in the list of resources, and a rest gives it back.
- `choice-offer` offers the marked choices after the rest that the mark names, and takes the offer back with the rest.
- `choice-change` changes a choice in a dialog as creation shows it, from the offer, the button and the command bar, with undo.
- `choice-check` refuses what creation refuses, also a closed book, and keeps what was chosen before a rule option was switched off.
- `action-print` prints the actions with empty uses, continued on another page, also for a rule system without a print layout.
- `action-read-only` shows actions, filters and uses without anything to change.

## How to get to it (user POV)

- The page of a character: the section of the actions, and `Change choices` beside the rests.
- After a rest, the notice below the rests: `Change` or `Keep`.
- Command bar on the page of a character: `Change <name of the choice>`.
- The side panel of a character during a running session, without anything to change.
- `Actions for <name>`, then `Print character sheet`.

## Driving it with verify.ts

Preconditions: none. It installs the invented rule systems `cinder-watch`, with the book `The Watch Armory`, and `watch-slate`, which has no print
layout, and `reed-ferry`, which has no actions. It creates a world and a campaign of its own.

- **Install** the rule systems and the book.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/cinder-watch
answer /"status": "(imported|updated|unchanged)"/
http POST /admin/packages @tooling/verify/fixtures/content-packs/cinder-watch-armory
answer /"status": "(imported|updated|unchanged)"/
http POST /admin/packages @tooling/verify/fixtures/plugins/watch-slate
answer /"status": "(imported|updated|unchanged)"/
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/reed-ferry
answer /"status": "(imported|updated|unchanged)"/
```

```steps gm
mcp create_world {"kind":"Own","name":"Cinderhold"}
keep hold id
mcp create_campaign {"worldId":"<hold>","name":"The Night Watch","ruleSystemId":"cinder-watch"}
keep watch id
mcp invite_to_campaign {"campaignId":"<watch>","email":"player@verify.example","locale":"en"}
graphql { myCampaigns { id name } }
keep night myCampaigns "The Night Watch" id
```

- **A character** of the player.

```steps player
signin
goto /
click button "Accept the invitation to The Night Watch"
see h1 "The Night Watch"
goto /campaigns/<night>/characters
click button "Create character"
see h2 "Calling"
click radio /^Tower warden/
click button "Next"
see h2 "Drills"
click checkbox /^Fire hook/
click checkbox /^Ember sling/
click button "Next"
see h2 "Habits"
click radio /^Steady/
click radio /^Bell tower/
click button "Next"
see h2 "Review"
fill textbox "Character name" "Wren Tallow"
settle
click button "Finish"
see h1 "Wren Tallow"
settle
graphql { myCharacters { id name } }
keep wren myCharacters "Wren Tallow" id
```

- **Actions.** Name, rolls, damage, properties and explanation. What the rule system does not give leaves no gap.

```steps player
text in region "Actions" listitem "Fire hook" /Attack\s*\+4\s*Damage\s*1d8\+3\s*Reach 10 ft\., two hands\s*A long pole with an iron claw[\s\S]*drag the target/
text in region "Actions" listitem "Smoke pot" /Saving throw\s*DC 12 Quickness\s*Damage\s*2d4\+1/
text in region "Actions" listitem "Keep low" /^Keep low\s*You move under the smoke\. Nobody sees you until you stand up\.$/
see in listitem "Ember sling" button "Disadvantage: The smoke hides your mark."
see in listitem "Riposte" button "Impossible: Nobody has attacked you this round."
text listitem "Riposte" /Attack\s*—/
text list "Bonus action" "Rally"
text list "Other" /Read the smoke[\s\S]*Old bell song/
shot actions
axe main
```

- **Filters.** All of them in this order, each with its entries, also after a reload. An unknown filter in the address shows all.

```steps player
text radiogroup "Filter actions" /^All\s*Attack\s*Action\s*Bonus action\s*Reaction\s*Other\s*Limited use$/
checked radio "All"
click radio "Attack"
url "actions=attack"
see listitem "Fire hook"
see listitem "Smoke pot"
see listitem "Riposte"
gone listitem "Keep low"
gone listitem "Read the smoke"
click radio "Other"
see listitem "Read the smoke"
see listitem "Old bell song"
gone listitem "Riposte"
click radio "Limited use"
see listitem "Kindle"
see listitem "Rally"
gone listitem "Fire hook"
click radio "Reaction"
url "actions=group-reaction"
reload
checked radio "Reaction"
see listitem "Riposte"
gone listitem "Fire hook"
goto /campaigns/<night>/characters/<wren>?actions=group-song
checked radio "All"
see listitem "Fire hook"
goto /campaigns/<night>/characters/<wren>?actions=
checked radio "All"
see listitem "Fire hook"
```

- **Uses.** Ticked off at the action, the same value everywhere, also after a reload.

```steps player
click in listitem "Rally" checkbox "Breath: use 1"
see in listitem "Whistle code" group "Breath: 2 of 3 left · Breather"
see in region "Stores" group "Breath: 2 of 3 left · Breather"
click in listitem "Kindle" button "Use one"
text listitem "Kindle" "11 of 12 left · Night's rest"
settle
reload
checked in listitem "Rally" checkbox "Breath: use 1"
see in region "Stores" group "Breath: 2 of 3 left · Breather"
text listitem "Kindle" "11 of 12 left"
graphql { character(id: "<wren>") { play } }
answer /breath\\":\s*1/
answer /sparks\\":\s*1/
```

- **A rest and its offer.** A breather brings the breath back and offers only the watchword. Undo takes both back.

```steps player
click button "Breather"
unchecked in listitem "Rally" checkbox "Breath: use 1"
see text "You can change these choices after: Breather"
see button "Change Watchword"
gone button "Change Drilled tools"
gone button "Change Motto"
gone button "Change Home post"
shot offer
click button "Undo"
gone text "You can change these choices after: Breather"
checked in listitem "Rally" checkbox "Breath: use 1"
click button "Night's rest"
see text "You can change these choices after: Night's rest"
see button "Change Drilled tools"
gone button "Change Watchword"
click button "Undo"
gone button "Change Drilled tools"
click button "Night's rest"
click button "Keep Drilled tools"
gone text "You can change these choices after: Night's rest"
click button "Undo"
```

- **Change after a rest.** The dialog shows the choice as creation does, and the check of the rule system stands at the choice. Saving changes the
  sheet, undo takes it back.

```steps player
click button "Night's rest"
click button "Change Drilled tools"
see dialog "Change Drilled tools"
text dialog "Change Drilled tools" "Your new choice applies as soon as you save it."
checked in dialog "Change Drilled tools" checkbox "Fire hook"
checked in dialog "Change Drilled tools" checkbox "Ember sling"
gone in dialog "Change Drilled tools" checkbox "Bell mace"
description in dialog "Change Drilled tools" checkbox "Roof hatchet" "Sling and hatchet share a belt loop: drill only one of them."
description in dialog "Change Drilled tools" checkbox "Ash lance" "Heirlooms need the permission of the game master."
axe dialog "Change Drilled tools"
shot dialog
click in dialog "Change Drilled tools" checkbox "Fire hook"
click in dialog "Change Drilled tools" button "Save"
text dialog "Change Drilled tools" "Drill exactly two tools."
checked in dialog "Change Drilled tools" checkbox "Ember sling"
click in dialog "Change Drilled tools" checkbox "Long saw"
click in dialog "Change Drilled tools" button "Save"
gone dialog "Change Drilled tools"
see listitem "Long saw"
text listitem "Fire hook" /Attack\s*\+3/
text region "Abilities" /Guard\s*11/
gone text "You can change these choices after: Night's rest"
click last button "Undo"
text listitem "Fire hook" /Attack\s*\+4/
gone listitem "Long saw"
text region "Abilities" /Guard\s*12/
click button "Change choices"
click menuitem "Drilled tools"
click in dialog "Change Drilled tools" checkbox "Fire hook"
click in dialog "Change Drilled tools" checkbox "Long saw"
click in dialog "Change Drilled tools" button "Save"
gone dialog "Change Drilled tools"
text region "Abilities" /Guard\s*11/
settle
reload
text region "Abilities" /Guard\s*11/
see listitem "Long saw"
graphql { character(id: "<wren>") { state calculation { stats } } }
answer "cinder-watch:tool:long-saw"
answer /guard\\":11/
```

- **Outside a rest,** from the button and the command bar, with a hint.

```steps player
click button "Change choices"
see menuitem "Drilled tools"
gone menuitem "Motto"
gone menuitem "Home post"
press "Escape"
gone menuitem "Watchword"
press "ControlOrMeta+Shift+p"
see dialog "Command bar"
type "Change Watchword"
see option "Change Watchword"
press "Enter"
text dialog "Change Watchword" "This choice normally changes after: Breather. You can change it now as well."
click in dialog "Change Watchword" radio /^Keen/
click in dialog "Change Watchword" button "Save"
gone dialog "Change Watchword"
text listitem "Rally" "You steady one ally with a calm word."
text listitem "Read the smoke" /Check\s*\+3/
settle
reload
text listitem "Rally" "You steady one ally with a calm word."
text listitem "Read the smoke" /Check\s*\+3/
```

- **The server refuses** what creation refuses, with the same message, and stores nothing. It refuses every other key.

```steps player
refused "Drill exactly two tools." graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "cinder-watch:calling:warden#drills", selection: "{\"entries\":[\"cinder-watch:tool:sling\"]}" }) { errors { ... on Error { message } } } }
refused "Sling and hatchet share a belt loop" graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "cinder-watch:calling:warden#drills", selection: "{\"entries\":[\"cinder-watch:tool:sling\",\"cinder-watch:tool:hatchet\"]}" }) { errors { ... on Error { message } } } }
refused "Heirlooms need the permission of the game master." graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "cinder-watch:calling:warden#drills", selection: "{\"entries\":[\"cinder-watch:tool:sling\",\"cinder-watch:tool:ash-lance\"]}" }) { errors { ... on Error { message } } } }
refused "These options are not available to this character: Bell mace." graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "cinder-watch:calling:warden#drills", selection: "{\"entries\":[\"cinder-watch:tool:sling\",\"cinder-watch:tool:bell-mace\"]}" }) { errors { ... on Error { message } } } }
graphql mutation { startCharacter(input: { campaignId: "<night>", workflowId: "create" }) { character { id } errors { ... on Error { message } } } }
keep cheat startCharacter character id
refused "These options are not available to this character: Bell mace." graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<cheat>", stepId: "review", state: $state, name: "Cal Sly" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"cinder-watch\",\"level\":1,\"values\":{},\"choices\":{\"cinder-watch:calling:warden#drills\":{\"entries\":[\"cinder-watch:tool:bell-mace\",\"cinder-watch:tool:sling\"]}},\"entries\":[{\"id\":\"cinder-watch:calling:warden\"}]}"}
refused "cannot be changed after the character was created" graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "create#home", selection: "{\"options\":[\"ditch\"]}" }) { errors { ... on Error { message } } } }
refused "has not made the choice 'create#motto'" graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "create#motto", selection: "{\"options\":[\"last-out\"]}" }) { errors { ... on Error { message } } } }
refused "has not made the choice 'create#colour'" graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "create#colour", selection: "{\"options\":[\"red\"]}" }) { errors { ... on Error { message } } } }
graphql { character(id: "<wren>") { state } }
answer /entries\\":\s*\[\\"cinder-watch:tool:sling\\",\s*\\"cinder-watch:tool:long-saw\\"\]/
answer /options\\":\s*\[\\"tower\\"\]/
lacks "ash-lance"
lacks "bell-mace"
```

- **A kept heirloom** stays after the game master switched heirlooms off, and cannot be taken again.

```steps gm
signin
goto /campaigns/<night>/settings
click switch "Hand out heirlooms"
click button "Save rule options"
disabled button "Save rule options"
```

```steps player
reload
click button "Change choices"
click menuitem "Drilled tools"
click in dialog "Change Drilled tools" checkbox "Long saw"
click in dialog "Change Drilled tools" checkbox "Ash lance"
click in dialog "Change Drilled tools" button "Save"
gone dialog "Change Drilled tools"
see listitem "Ash lance"
```

```steps gm
click switch "Hand out heirlooms"
click button "Save rule options"
disabled button "Save rule options"
```

```steps player
reload
click button "Change choices"
click menuitem "Drilled tools"
checked in dialog "Change Drilled tools" checkbox "Ash lance"
click in dialog "Change Drilled tools" checkbox "Ember sling"
click in dialog "Change Drilled tools" checkbox "Fire hook"
click in dialog "Change Drilled tools" button "Save"
gone dialog "Change Drilled tools"
see listitem "Ash lance"
see listitem "Fire hook"
click button "Change choices"
click menuitem "Drilled tools"
click in dialog "Change Drilled tools" checkbox "Ash lance"
click in dialog "Change Drilled tools" checkbox "Ember sling"
click in dialog "Change Drilled tools" button "Save"
gone dialog "Change Drilled tools"
gone listitem "Ash lance"
click button "Change choices"
click menuitem "Drilled tools"
description in dialog "Change Drilled tools" checkbox "Ash lance" "Heirlooms need the permission of the game master."
press "Escape"
refused "Heirlooms need the permission of the game master." graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "cinder-watch:calling:warden#drills", selection: "{\"entries\":[\"cinder-watch:tool:fire-hook\",\"cinder-watch:tool:ash-lance\"]}" }) { errors { ... on Error { message } } } }
```

- **Level up.** While it is open nothing can be changed, also from a dialog that was open before, which keeps its input. Level 2 has one more flask
  of oil.

```steps player
click button "Change choices"
click menuitem "Watchword"
click in dialog "Change Watchword" radio /^Steady/
graphql mutation { startCharacterWorkflow(input: { id: "<wren>", workflowId: "level-up" }) { errors { ... on Error { message } } } }
click in dialog "Change Watchword" button "Save"
text dialog "Change Watchword" "Finish the open workflow of this character first."
checked in dialog "Change Watchword" radio /^Steady/
press "Escape"
goto /campaigns/<night>/characters/<wren>
see h1 "Wren Tallow"
see button "Discard"
gone button "Change choices"
refused "Finish the open workflow of this character first." graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "create#watchword", selection: "{\"options\":[\"steady\"]}" }) { errors { ... on Error { message } } } }
graphql mutation { completeCharacterWorkflow(input: { id: "<wren>" }) { errors { ... on Error { message } } } }
reload
see in region "Stores" group /^Flasks of oil: 3 of 3 left/
text listitem "Rally" "You steady one ally with a calm word."
```

- **By keyboard** alone: filters, a use, the dialog, and the focus comes back.

```steps player
focus radio "All"
press "ArrowRight"
focused radio "Attack"
press " "
checked radio "Attack"
click radio "All"
focus in listitem "Whistle code" checkbox "Breath: use 1"
press " "
checked in listitem "Whistle code" checkbox "Breath: use 1"
press " "
unchecked in listitem "Whistle code" checkbox "Breath: use 1"
focus button "Change choices"
press "Enter"
see menuitem "Drilled tools"
press "Enter"
see dialog "Change Drilled tools"
press "Escape"
gone dialog "Change Drilled tools"
focused button "Change choices"
click button "Breather"
focus button "Change Watchword"
press "Enter"
see dialog "Change Watchword"
press "Escape"
gone dialog "Change Watchword"
focused button "Change Watchword"
press "Enter"
focus in dialog "Change Watchword" radio /^Keen/
press "ArrowUp"
press " "
checked in dialog "Change Watchword" radio /^Steady/
focus in dialog "Change Watchword" button "Save"
press "Enter"
gone dialog "Change Watchword"
focused button "Change choices"
text listitem "Rally" "You steady two allies with a calm word."
```

- **Print.** Every action, whatever the filter of the sheet, continued on another page, with empty boxes and the rest.

```steps player
goto /campaigns/<night>/characters/<wren>/print?actions=group-reaction
see h1 "Print view"
text region "Actions" /Fire hook[\s\S]*Attack[\s\S]*Damage[\s\S]*Reach 10 ft\., two hands[\s\S]*A long pole/
text region "Actions" "Continued on page 2"
text region "Continuation" /Old bell song\s*Nobody remembers what it was for\./
text region "Continuation" /Kindle[\s\S]*Sparks\s*12\s*· Night's rest/
text region "Page 1" /Flasks of oil\s*· Night's rest/
see first img "3"
shot print
paper
click radio "Deutsch"
text region "Fortsetzung" "Altes Glockenlied"
see first text "· Nachtruhe"
shot print-german
paper
```

- **A rule system without a print layout** prints them in the sections of its sheet.

```steps player
graphql mutation { startOwnCharacter(input: { ruleSystemId: "watch-slate" }) { character { id } errors { ... on Error { message } } } }
keep slate startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<slate>", stepId: "review", state: $state, name: "Sella Chalk" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"watch-slate\",\"level\":1,\"values\":{},\"choices\":{},\"entries\":[]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<slate>" }) { errors { ... on Error { message } } } }
goto /characters/<slate>
see h1 "Sella Chalk"
see listitem "Chalk the door"
gone radio "Action"
gone button "Change choices"
goto /characters/<slate>/print
see h1 "Print view"
text region "Character sheet" /Chalk the door[\s\S]*A cross tells the next watch[\s\S]*Chalk[\s\S]*· Dusk[\s\S]*Throw the slate[\s\S]*Attack\s*\+2[\s\S]*Thrown once/
shot print-without-layout
paper
```

- **A rule system without actions** looks as before.

```steps player
graphql mutation { startOwnCharacter(input: { ruleSystemId: "reed-ferry" }) { character { id } errors { ... on Error { message } } } }
keep reed startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<reed>", stepId: "review", state: $state, name: "Ebb Still" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"reed-ferry\",\"level\":1,\"values\":{},\"choices\":{\"reed-ferry:crew:pole#tongues\":{\"entries\":[\"reed-ferry:tongue:marsh-cant\"]},\"reed-ferry:crew:pole#river-lore\":{\"options\":[\"fords\"]}},\"entries\":[{\"id\":\"reed-ferry:crew:pole\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<reed>" }) { errors { ... on Error { message } } } }
goto /characters/<reed>
see h1 "Ebb Still"
see region "Tongues"
gone region "Actions"
gone radiogroup "Filter actions"
```

- **The game master** changes a choice and ticks a use of the player's character.

```steps gm
goto /campaigns/<night>/characters/<wren>
see h1 "Wren Tallow"
click in listitem "Whistle code" checkbox "Breath: use 1"
see in region "Stores" group "Breath: 2 of 3 left · Breather"
click button "Change choices"
click menuitem "Watchword"
click in dialog "Change Watchword" radio /^Keen/
click in dialog "Change Watchword" button "Save"
gone dialog "Change Watchword"
text listitem "Rally" "You steady one ally with a calm word."
```

```steps player
goto /campaigns/<night>/characters/<wren>
text listitem "Rally" "You steady one ally with a calm word."
checked in listitem "Rally" checkbox "Breath: use 1"
```

- **A stranger** finds nothing, and as another player of the campaign gets no button and is refused.

```steps admin
signin
goto /campaigns/<night>/characters/<wren>
see h1 "Not found"
refused "not found" graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "create#watchword", selection: "{\"options\":[\"steady\"]}" }) { errors { ... on Error { message } } } }
```

```steps gm
mcp invite_to_campaign {"campaignId":"<watch>","email":"admin@verify.example","locale":"en"}
```

```steps admin
goto /
click button "Accept the invitation to The Night Watch"
see h1 "The Night Watch"
goto /campaigns/<night>/characters/<wren>
settle
gone button "Change choices"
gone checkbox /^Breath: use/
refused "not found" graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "create#watchword", selection: "{\"options\":[\"steady\"]}" }) { errors { ... on Error { message } } } }
```

- **In the side panel** of a running session the actions and filters are there, without anything to change.

```steps gm
mcp create_session {"campaignId":"<watch>","title":"Smoke over the moat"}
keep smoke id
mcp create_encounter {"campaignId":"<watch>","title":"Fire in the granary","sessionId":"<smoke>"}
goto /campaigns/<night>/sessions
click first link /Smoke over the moat/
click link "Run session"
click button "Run initiative: Fire in the granary"
click button "Start the fight"
click in list "Fighters of Wren Tallow" link "Wren Tallow"
see complementary "Tool: Details"
see in complementary "Tool: Details" listitem "Fire hook"
click in complementary "Tool: Details" radio "Reaction"
see in complementary "Tool: Details" listitem "Riposte"
gone in complementary "Tool: Details" listitem "Fire hook"
click in complementary "Tool: Details" radio "Limited use"
see in complementary "Tool: Details" first group "Breath: 2 of 3 left · Breather"
gone in complementary "Tool: Details" checkbox /^Breath: use/
gone in complementary "Tool: Details" button "Use one"
gone button "Change choices"
shot side-panel
click in complementary "Tool: Details" button ="Close"
```

- **In German,** dark, and at the width of a phone with targets for a finger.

```steps player
goto /settings/appearance
click radio "Dark"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<night>/characters/<wren>
text radiogroup "Aktionen filtern" /^Alle\s*Angriff\s*Aktion\s*Bonusaktion\s*Reaktion\s*Andere\s*Begrenzt nutzbar$/
text listitem "Feuerhaken" /Angriff\s*\+5\s*Schaden/
see in region "Vorräte" group "Puste: 2 von 3 übrig · Verschnaufpause"
click button "Nachtruhe"
see text "Nach dieser Rast kannst du ändern: Nachtruhe"
click button "Eingeübtes Werkzeug ändern"
see dialog "Eingeübtes Werkzeug ändern"
axe dialog "Eingeübtes Werkzeug ändern"
click in dialog "Eingeübtes Werkzeug ändern" button "Abbrechen"
axe main
shot german-dark
size 390 844
touch on
tappable radio "Alle"
tappable radio "Begrenzt nutzbar"
tappable in listitem "Pfeifzeichen" checkbox "Puste: Anwendung 1"
tappable button "Wahl ändern"
tappable button "Eingeübtes Werkzeug ändern"
tappable button "Eingeübtes Werkzeug behalten"
scroll button "Wahl ändern"
shot phone-offer
scroll radiogroup "Aktionen filtern"
shot phone-actions
click button "Eingeübtes Werkzeug ändern"
see in dialog "Eingeübtes Werkzeug ändern" checkbox "Zugsäge"
shot phone-dialog
press "Escape"
touch off
size 1440 900
goto /settings/appearance
click radio "Hell"
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
page /campaigns/<night>/characters/<wren>
```

- **A retired character** shows everything and changes nothing.

```steps player
goto /campaigns/<night>/characters/<wren>
click button "Actions for Wren Tallow"
press "ArrowDown"
press "ArrowRight"
see menuitemradio "Retired"
settle
press "End"
press "Enter"
gone menuitem "Status"
see listitem "Fire hook"
gone button "Change choices"
gone checkbox /^Breath: use/
gone button "Use one"
click radio "Limited use"
see listitem "Kindle"
gone listitem "Fire hook"
refused "Set this character to active first." graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "create#watchword", selection: "{\"options\":[\"steady\"]}" }) { errors { ... on Error { message } } } }
shot retired
```

## Gotchas

- A locked checkbox is named by its label alone, an open one by label and text.
- The toast of a rest and the one of a change both say `Undo`. When both are there, the change is the later one.
- The side panel shows the sheet without the values of play, so its uses are always all left.
- `ft.` on the sheet comes from the units of the person, the fixture writes metres.
- Not driven: a dead character and a character whose migration is on hold (server tests), and the Studio.
