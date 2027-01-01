# Use actions and change choices at a rest

The sheet of a character lists what it can do, with attacks in a table, general actions in one line, rolls to click, a short explanation and limited
uses to tick off, and filters the list. A rule system can
mark a choice as changeable at a rest: after that rest the sheet offers to change it, and at any time the same dialog opens. The print has the same
actions.

## Sub-features

- `entry-order` lists the choice and the compendium under the groups of the rule system, in its order, with the facts of each entry.
- `action-list` shows name, rolls, damage, properties and explanation of every action, grouped as the rule system declares.
- `attack-table` shows the attacks in a table, stacked in a narrow area such as the side panel or a phone, without sideways scroll.
- `action-roll` rolls a hit or damage on the device with every die, also with disadvantage and by keyboard, and asks the server nothing.
- `action-general` puts the actions everybody has into one line with their text in a popover. One with a use stays a row of its own.
- `action-marks` explains every mark among the properties, with the card of its entry or the text of the rule system. A mark with an entry on an
  attack is also a star at the name.
- `action-terms` links a rule term among the properties, also one that only counts in a list, such as `two hands`.
- `action-filter` offers only the filters that have an entry and keeps the choice in the address.
- `use-note` names what the character chose beneath the name of a use, at the action, in the list of resources and in a feature row, with links that
  open the entry, in English and German: `Chosen: …` or `Nothing chosen yet.` at `Sparks` and `Signal flares`.
- `feature-note` shows the same note in the row of `Second wind` (level 2), also in the preview of a workflow. A row without a note looks as before,
  and the note of an entry from a closed book is not shown.
- `note-print` writes the note as plain text in the rest dialog, in the print with its layout and in the print of the sections.
- `action-marks-many` draws all six marks of `Kindle` as links to their entries.
- `action-uses` ticks off a limited use at the action, the same value as in the list of resources, and a rest gives it back.
- `choice-offer` offers the marked choices after the rest that the mark names, and takes the offer back with the rest.
- `feature-list` shows every feature in its group with origin, text, uses and what was chosen, with a filter in the address.
  A chosen entry shows the text of the rule system for that choice, never one of a closed book.
- `choice-change` changes a choice in a dialog as creation shows it, from the offer, the pencil and the command bar, with undo. The pencil
  opens all changeable choices of its feature with their follow-ups.
- `choice-check` refuses what creation refuses, also a closed book, and keeps what was chosen before a rule option was switched off.
- `action-print` prints the actions with empty uses on the pages of the layout, on A4 and Letter, also for a rule system without
  a print layout.
- `action-print-full` keeps that number of pages with a full Kit tab, and a block says how much is only in the digital sheet.
- `action-read-only` shows actions, filters and uses without anything to change.
- `entry-names` explains the entries of a character in a campaign by their name and opens the details, also above the change dialog, where the unsaved
  choice stays.
- `entry-closed` shows the name of an entry from a book that the viewer may not open, and nothing else of it.
- `rest-return` names at a use what each rest gives back. A rest that gives back only a part shows the list first, gives exactly that back, and can be
  cancelled and undone. Marks that the rest removes stand in a list of their own, "Marks removed".

## How to get to it (user POV)

- The page of a character: the section of the actions, and the tab `Features` with a pencil on every choice that can change.
- After a rest, the notice below the rests: `Change` or `Keep`.
- Command bar on the page of a character: `Change <name of the choice>`, and every rest by its name.
- The side panel `Details` of a character: from a linked name in a text, or in a running session.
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
see h2 ="Name"
fill textbox "What is your character called?" "Wren Tallow"
click button "Next"
see h2 "Calling"
click radio /^Tower warden/
click button "Next"
see h2 "Drills"
see text "Pulls down burning beams from a safe distance."
see h3 ="Throwing tools"
above checkbox /^Ember sling/ h3 ="Hand tools"
above h3 ="Hand tools" checkbox /^Roof hatchet/
above h3 ="Hand tools" h3 ="Other"
above h3 ="Other" checkbox /^Smoke pot/
description checkbox /^Fire hook/ "Heft: 5"
click checkbox /^Fire hook/
click checkbox /^Ember sling/
click in group "Bell calls, Spare call" checkbox /^Fire call/
click in group "Bell calls, Spare call" checkbox /^Water call/
click in group "Bell calls, Spare call" checkbox /^Roof call/
click in group "Oath" radio /^Teaching/
click in group "Lesson" radio /^Knots/
click button "Next"
see h2 "Habits"
click radio /^Steady/
click radio /^Bell tower/
click button "Next"
see h2 "Review"
settle
click button "Finish"
see h1 "Wren Tallow"
settle
graphql { myCharacters { id name } }
keep wren myCharacters "Wren Tallow" id
```

- **Features.** One group for each of the rule system with a filter that stays in the address. A feature shows origin, text, uses and what was
  chosen for it, and the uses are those of the actions.

```steps player
click tab "Features"
see h3 "At your post"
see h3 "Craft"
see h3 "Other choices"
gone h3 "Honours"
text listitem "Roof sense" /Tower warden · Level 1/
click in listitem "Roof sense" button "Show more"
see in listitem "Roof sense" button "Show less"
click in listitem "Roof sense" button "Show less"
text listitem "Bell calls" /Fire call[\s\S]*Flames in sight\.[\s\S]*Roof call/
gone in listitem "Bell calls" text "One long note: flames in sight."
click in listitem "Bell calls" button "Show more"
see in listitem "Bell calls" text "One long note: flames in sight."
click in listitem "Bell calls" button "Show less"
text listitem "Sworn oath" /Teaching[\s\S]*Lesson[\s\S]*Knots/
text listitem "Practised hands" /Fire hook[\s\S]*drag the target[\s\S]*Ember sling[\s\S]*marks the target/
see in listitem "Bell calls" button ="Change Bell calls"
gone button ="Change Lesson"
gone in listitem "Second trade" button /^Change/
see button ="Change Watchword"
click in listitem "Whistle code" checkbox "Breath: use 1"
click tab "Deeds"
checked in listitem "Rally" checkbox "Breath: use 1"
click in listitem "Rally" checkbox "Breath: use 1"
click tab "Features"
unchecked in listitem "Whistle code" checkbox "Breath: use 1"
click radio "Craft"
url "features=craft"
see h3 "Craft"
gone h3 "At your post"
gone h3 "Other choices"
reload
checked radio "Craft"
click radio "All"
see h3 "Other choices"
unscrolled main
axe main
shot features
```

- **The pencil** opens all choices of its feature that can change and saves them together, with undo. Picking another option removes the
  follow-up of the former one, and undo brings it back.

```steps player
click button ="Change Bell calls"
see dialog "Change Bell calls"
text dialog "Change Bell calls" /This choice normally changes after: Breather \(up to 1 new pick, Bell calls\) or Night's rest/
click in dialog "Change Bell calls" checkbox /^Roof call/
click in dialog "Change Bell calls" checkbox /^Child call/
axe dialog "Change Bell calls"
shot features-dialog
click in dialog "Change Bell calls" button "Save"
gone dialog "Change Bell calls"
text listitem "Bell calls" /Child call/
focused button ="Change Bell calls"
click button "Undo"
text listitem "Bell calls" /Roof call/
reload
text listitem "Bell calls" /Roof call/
click button ="Change Oath"
click in dialog "Change Oath" radio /^Silence/
click in dialog "Change Oath" button "Save"
gone dialog "Change Oath"
text listitem "Sworn oath" /Silence/
gone in listitem "Sworn oath" text ="Knots"
click button "Undo"
text listitem "Sworn oath" /Knots/
reload
text listitem "Sworn oath" /Teaching[\s\S]*Knots/
```

- **The features in every width,** in English and in German, without sideways scrolling and with targets for a finger.

```steps player
size 768 900
settle
unscrolled main
shot features-768
size 360 800
touch on
settle
unscrolled main
tappable radio "All"
tappable button ="Change Bell calls"
tappable in listitem "Whistle code" checkbox "Breath: use 1"
tappable in listitem "Roof sense" button "Show more"
shot features-360
touch off
size 1440 900
goto /settings/appearance
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<night>/characters/<wren>?tab=gifts
see h3 "Auf dem Posten"
see button ="Glockenrufe ändern"
unscrolled main
shot features-german
size 768 900
settle
unscrolled main
shot features-german-768
size 360 800
settle
unscrolled main
shot features-german-360
size 1440 900
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
goto /campaigns/<night>/characters/<wren>
see h1 "Wren Tallow"
```

- **Actions.** Attacks stand in a table, name and rolls side by side, the text below. What the rule system does not give leaves no gap.

```steps player
see in table ="Action" columnheader "Range"
see in table ="Action" columnheader "Hit"
see in table ="Action" columnheader "Properties"
text row /^Fire hook/ /\+4[\s\S]*1d8\+3[\s\S]*Reach 10 ft\., two hands,\s*Hooked/
text table ="Action" /A long pole with an iron claw[\s\S]*drag the target/
text row /^Ember sling/ /60\/180 ft\.[\s\S]*\+3[\s\S]*1d4\+2[\s\S]*One hand/
text row /^Roof hatchet/ /20\/60 ft\.[\s\S]*1d6\+2\s*or[\s\S]*1d8\+2[\s\S]*Two hands[\s\S]*Splitting/
text row /^Smoke pot/ /DC 12 Quickness[\s\S]*2d4\+1/
gone button /^Roll Smoke pot, Attack/
see in row /^Ember sling/ button "Disadvantage: The smoke hides your mark."
see in row /^Riposte/ button "Impossible: Nobody has attacked you this round."
text row /^Riposte/ /—/
gone button /^Roll Riposte/
aligned in row /^Fire hook/ button ="Fire hook" button /^Roll Fire hook, Attack/
unbroken rowheader "Roof hatchet"
text list "Bonus action" "Rally"
text list "Other" /Read the smoke[\s\S]*Old bell song/
shot actions
axe main
hover in row /^Fire hook/ button ="Fire hook"
see text "Pulls down burning beams from a safe distance."
click in row /^Fire hook/ button ="Fire hook"
see in complementary "Tool: Details" h2 "Fire hook"
click in complementary "Tool: Details" button ="Close"
gone complementary "Tool: Details"
```

- **Every width.** The table never scrolls sideways or cuts anything off, stacked or with columns. Properties wrap before damage rolls do.

```steps player
size 768 900
settle
unscrolled main
shot actions-768
size 840 900
settle
unscrolled main
unbroken rowheader "Roof hatchet"
unbroken in row /^Roof hatchet/ cell /Two hands/
shot actions-840
size 960 900
settle
unscrolled main
size 1440 900
```

- **Two checks** of one action are a line each below its name, with added damage beside the first.

```steps player
text row /^Ash sweep/ /Ash sweep\s*Reach \d+ ft\., two hands/
text row /^Attack/ /\+3[\s\S]*1d6\+2\s*\+[\s\S]*1d4/
text row /^Saving throw/ /DC 10 Quickness/
gone button /^Roll Ash sweep, Saving throw/
above rowheader "Ash sweep" rowheader ="Attack"
above rowheader ="Attack" rowheader ="Saving throw"
aligned button "Roll Ash sweep, Attack: 1d20+3" button "Roll Ash sweep, Attack, Damage: 1d6+2"
aligned button "Roll Ash sweep, Attack, Damage: 1d6+2" button "Roll Ash sweep, Attack, Added damage: 1d4"
scroll rowheader "Ash sweep"
shot two-checks
click in row /^Ash sweep/ link "two hands"
see in complementary "Tool: Details" h2 "Two-handed"
click in complementary "Tool: Details" button ="Close"
```

- **General actions** stand in one line with their text in a popover, and a way to the details. One with a use is a row of its own.

```steps player
see in list "Always available:" button "Keep low"
see in list "Always available:" button "Raise the alarm"
gone in list "Always available:" text "Catch your breath"
see in listitem "Catch your breath" checkbox "Breath: use 1"
click button "Keep low"
text dialog "Keep low" "Nobody sees you until you stand up."
press "Escape"
gone dialog "Keep low"
click button "Raise the alarm"
text dialog "Raise the alarm" "You call the watch to you."
shot general-action
click in dialog "Raise the alarm" button "Details of Raise the alarm"
see in complementary "Tool: Details" h2 "Alarm call"
click in complementary "Tool: Details" button ="Close"
gone complementary "Tool: Details"
```

- **Marks** are a word among the properties: the card of the entry, or the text of the rule system. A mark with an entry on an attack is also a
  star behind the name.

```steps player
hover button "Mark of Fire hook: Hooked"
see text "A claw that catches holds on until you let go."
shot mark-entry
press "Escape"
gone text "A claw that catches holds on until you let go."
click button ="Splitting"
text dialog "Splitting" "A hit on wood or shingle counts twice."
shot mark-text
press "Escape"
gone dialog "Splitting"
gone button "Mark of Roof hatchet: Splitting"
focus button ="Splitting"
press "Enter"
see dialog "Splitting"
press "Escape"
gone dialog "Splitting"
focused button ="Splitting"
```

- **What was chosen** stands beneath the name of a use, at the action and in the list of resources, with links that open the entry, and every mark of
  an action is a link too.

```steps player
text listitem "Kindle" /Sparks[\s\S]*12 of 12 left[\s\S]*Chosen: Fire hook, Ember sling\./
text region "Stores" /Sparks[\s\S]*Chosen: Fire hook, Ember sling\.[\s\S]*Signal flares[\s\S]*Chosen: Fire hook, Ember sling\./
gone in listitem "Rally" text /Chosen:/
see in listitem "Kindle" button ="Hooked"
see in listitem "Kindle" button ="Two-handed"
see in listitem "Kindle" button ="Alarm call"
see in listitem "Kindle" button ="Roof hatchet"
scroll listitem "Kindle"
shot notes
click in listitem "Kindle" button ="Roof hatchet"
see in complementary "Tool: Details" h2 "Roof hatchet"
click in complementary "Tool: Details" button ="Close"
click in region "Stores" first button ="Ember sling"
see in complementary "Tool: Details" h2 "Ember sling"
shot note-details
click in complementary "Tool: Details" button ="Close"
gone complementary "Tool: Details"
size 360 800
settle
unscrolled main
scroll listitem "Kindle"
shot notes-360
size 1440 900
settle
```

- **Rolls** on the device: every die, with disadvantage the one that does not count, a new roll replaces the last, by keyboard too. Nothing is asked
  of the server.

```steps player
settle
network
click button "Roll Ember sling, Attack: 2d20kl1+3"
see first text /Ember sling, Attack 2d20kl1\+3: \d+ · \d+ \(\d+\), \d+, does not count/
shot roll-disadvantage
click button "Roll Fire hook, Attack: 1d20+4"
see first text /Fire hook, Attack 1d20\+4: \d+/
gone text /Ember sling, Attack 2d20kl1/
click button "Roll Roof hatchet, Alternative damage Two hands: 1d8+2"
see first text /Roof hatchet, Alternative damage Two hands 1d8\+2: \d+/
focus button "Roll Fire hook, Damage: 1d8+3"
press "Enter"
see first text /Fire hook, Damage 1d8\+3: \d+/
focus button "Roll Smoke pot, Damage: 2d4+1"
press " "
see first text /Smoke pot, Damage 2d4\+1: \d+/
network none
```

- **Filters.** All of them in this order, each with its entries, also after a reload. An unknown filter in the address shows all.

```steps player
text radiogroup "Filter actions" /^All\s*Attack\s*Action\s*Bonus action\s*Reaction\s*Other\s*Limited use$/
checked radio "All"
click radio "Attack"
url "actions=attack"
see rowheader "Fire hook"
see rowheader "Smoke pot"
see rowheader "Riposte"
gone button "Keep low"
gone listitem "Read the smoke"
click radio "Other"
see listitem "Read the smoke"
see listitem "Old bell song"
gone rowheader "Riposte"
click radio "Limited use"
see listitem "Kindle"
see listitem "Rally"
see listitem "Catch your breath"
gone rowheader "Fire hook"
click radio "Reaction"
url "actions=group-reaction"
reload
checked radio "Reaction"
see rowheader "Riposte"
gone rowheader "Fire hook"
goto /campaigns/<night>/characters/<wren>?actions=group-song
checked radio "All"
see rowheader "Fire hook"
goto /campaigns/<night>/characters/<wren>?actions=
checked radio "All"
see rowheader "Fire hook"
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
gone button "Change Drilled tools"
click button "Keep Bell calls"
click button "Keep Oath"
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
click in dialog "Change Drilled tools" button /^Not available/
description in dialog "Change Drilled tools" checkbox "Ash lance" "Heirlooms need the permission of the game master."
axe dialog "Change Drilled tools"
shot dialog
click in dialog "Change Drilled tools" checkbox "Fire hook"
unchecked in dialog "Change Drilled tools" checkbox "Fire hook"
click in dialog "Change Drilled tools" button "More about it: Roof hatchet"
click in dialog "Change Drilled tools" button "Details of Roof hatchet"
see in dialog "Details" h2 "Roof hatchet"
shot dialog-details
press "Escape"
gone dialog "Details"
unchecked in dialog "Change Drilled tools" checkbox "Fire hook"
click in dialog "Change Drilled tools" checkbox "Fire hook"
click in dialog "Change Drilled tools" checkbox "Fire hook"
click in dialog "Change Drilled tools" button "Save"
text dialog "Change Drilled tools" "Drill exactly two tools."
checked in dialog "Change Drilled tools" checkbox "Ember sling"
click in dialog "Change Drilled tools" checkbox "Long saw"
click in dialog "Change Drilled tools" button "Save"
gone dialog "Change Drilled tools"
see rowheader "Long saw"
see button "Roll Fire hook, Attack: 1d20+3"
text region "Abilities" /Guard\s*11/
gone button "Change Drilled tools"
click button "Keep Bell calls"
click button "Keep Oath"
gone text "You can change these choices after: Night's rest"
click last button "Undo"
see button "Roll Fire hook, Attack: 1d20+4"
gone rowheader "Long saw"
text region "Abilities" /Guard\s*12/
click tab "Features"
click button ="Change Drilled tools"
click in dialog "Change Drilled tools" checkbox "Fire hook"
click in dialog "Change Drilled tools" checkbox "Long saw"
click in dialog "Change Drilled tools" button "Save"
gone dialog "Change Drilled tools"
text region "Abilities" /Guard\s*11/
settle
reload
text region "Abilities" /Guard\s*11/
click tab "Deeds"
see rowheader "Long saw"
graphql { character(id: "<wren>") { state calculation { stats } } }
answer "cinder-watch:tool:long-saw"
answer /guard\\":11/
```

- **A resting pointer** opens no card. The dialog opens under the pointer of the menu item and shows no card. `Ash lance` lies in the closed
  section: its short text shows there, only the card names the type "Tool".

```steps player
size 1280 800
click tab "Features"
click button ="Change Drilled tools"
see dialog "Change Drilled tools"
settle
settle
gone text ="Tool"
click in dialog "Change Drilled tools" button /^Not available/
see in dialog "Change Drilled tools" text /A relic of the first watch/
gone text ="Tool"
press "Escape"
gone dialog "Change Drilled tools"
click button ="Change Drilled tools"
click in dialog "Change Drilled tools" button /^Not available/
hover in dialog "Change Drilled tools" text ="Ash lance"
see text ="Tool"
press "Escape"
gone text ="Tool"
press "Escape"
gone dialog "Change Drilled tools"
size 1440 900
click tab "Deeds"
```

- **Outside a rest,** from the pencil and the command bar, with a hint.

```steps player
click tab "Features"
see button ="Change Drilled tools"
gone button ="Change Motto"
gone button ="Change Home post"
click tab "Deeds"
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
click tab "Features"
click button ="Change Drilled tools"
click in dialog "Change Drilled tools" checkbox "Long saw"
click in dialog "Change Drilled tools" checkbox "Ash lance"
click in dialog "Change Drilled tools" button "Save"
gone dialog "Change Drilled tools"
click tab "Deeds"
see rowheader "Ash lance"
```

```steps gm
click switch "Hand out heirlooms"
click button "Save rule options"
disabled button "Save rule options"
```

```steps player
reload
click tab "Features"
click button ="Change Drilled tools"
checked in dialog "Change Drilled tools" checkbox "Ash lance"
click in dialog "Change Drilled tools" checkbox "Ember sling"
click in dialog "Change Drilled tools" checkbox "Fire hook"
click in dialog "Change Drilled tools" button "Save"
gone dialog "Change Drilled tools"
click tab "Deeds"
see rowheader "Ash lance"
see rowheader "Fire hook"
click tab "Features"
click button ="Change Drilled tools"
click in dialog "Change Drilled tools" checkbox "Ash lance"
click in dialog "Change Drilled tools" checkbox "Ember sling"
click in dialog "Change Drilled tools" button "Save"
gone dialog "Change Drilled tools"
click tab "Deeds"
gone rowheader "Ash lance"
click tab "Features"
click button ="Change Drilled tools"
click in dialog "Change Drilled tools" button /^Not available/
description in dialog "Change Drilled tools" checkbox "Ash lance" "Heirlooms need the permission of the game master."
press "Escape"
gone dialog "Change Drilled tools"
click tab "Deeds"
refused "Heirlooms need the permission of the game master." graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "cinder-watch:calling:warden#drills", selection: "{\"entries\":[\"cinder-watch:tool:fire-hook\",\"cinder-watch:tool:ash-lance\"]}" }) { errors { ... on Error { message } } } }
```

- **Level up.** While it is open nothing can be changed, also from a dialog that was open before, which keeps its input. Level 2 has one more flask
  of oil.

```steps player
click tab "Features"
click button ="Change Watchword"
click in dialog "Change Watchword" radio /^Steady/
graphql mutation { startCharacterWorkflow(input: { id: "<wren>", workflowId: "level-up" }) { errors { ... on Error { message } } } }
click in dialog "Change Watchword" button "Save"
text dialog "Change Watchword" "Finish the open workflow of this character first."
checked in dialog "Change Watchword" radio /^Steady/
press "Escape"
goto /campaigns/<night>/characters/<wren>
see h1 "Wren Tallow"
see button "Discard"
click tab "Features"
see listitem "Practised hands"
gone button ="Change Watchword"
gone button ="Change Drilled tools"
refused "Finish the open workflow of this character first." graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "create#watchword", selection: "{\"options\":[\"steady\"]}" }) { errors { ... on Error { message } } } }
graphql mutation { completeCharacterWorkflow(input: { id: "<wren>" }) { errors { ... on Error { message } } } }
reload
click tab "Deeds"
see in region "Stores" group /^Flasks of oil: 3 of 3 left/
text listitem "Rally" "You steady one ally with a calm word."
click tab "Features"
text listitem "Second wind" /Chosen: Fire hook, Ember sling\./
click in listitem "Second wind" button ="Ember sling"
see in complementary "Tool: Details" h2 "Ember sling"
click in complementary "Tool: Details" button ="Close"
scroll listitem "Second wind"
shot feature-note
click tab "Deeds"
see listitem "Rally"
settle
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
click tab "Features"
focus button ="Change Drilled tools"
press "Enter"
see dialog "Change Drilled tools"
press "Escape"
gone dialog "Change Drilled tools"
focused button ="Change Drilled tools"
click tab "Deeds"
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
focused button "Breather"
text listitem "Rally" "You steady two allies with a calm word."
```

- **Print.** Every action, whatever the filter of the sheet, on the one page of the layout with empty boxes and the rest, on
  both papers. Nothing is left over, so there is no note.

```steps player
goto /campaigns/<night>/characters/<wren>/print?actions=group-reaction
see h1 "Print view"
text region "Tools" /Fire hook[\s\S]*Pulls down burning beams from a safe distance\./
text region "Actions" /Fire hook[\s\S]*Attack[\s\S]*Damage[\s\S]*Reach 10 ft\., two hands, Hooked[\s\S]*A long pole/
text region "Actions" /20\/60 ft\., One hand, can be thrown, Splitting/
text region "Actions" /1d6\+2\s*\/ Two hands 1d8\+2/
text region "Actions" /Keep low[\s\S]*Raise the alarm[\s\S]*Catch your breath/
text region "Actions" /Kindle[\s\S]*Sparks\s*Chosen: [^.]*\.\s*12\s*· Night's rest[\s\S]*Old bell song\s*Nobody remembers what it was for\./
text region "Page 1" /Flasks of oil\s*· Night's rest/
see first img "3"
gone text /more in the digital sheet/
paper 1 A4
shot print
click radio "Letter"
paper 1 Letter
shot print-letter
click radio "Deutsch"
text region "Aktionen" "Altes Glockenlied"
see first text "· Nachtruhe"
gone text /im digitalen Bogen/
paper 1 Letter
click radio "A4"
paper 1 A4
shot print-german
```

- **A full Kit tab.** The page count stays, and the block of the belongings says how many are only in the digital sheet. The
  call packs more than anybody would type.

```steps player
goto /campaigns/<night>/characters/<wren>
click tab "Kit"
see region "Jottings"
see button "Add an item"
see button "Add notes"
graphql mutation($patch: String!) { changeCharacterPlay(input: { id: "<wren>", patch: $patch }) { errors { ... on Error { message } } } } variables {"patch": "{\"inventory\":{\"own-001\":{\"name\":\"Spare wick 001\",\"quantity\":1},\"own-002\":{\"name\":\"Spare wick 002\",\"quantity\":1},\"own-003\":{\"name\":\"Spare wick 003\",\"quantity\":1},\"own-004\":{\"name\":\"Spare wick 004\",\"quantity\":1},\"own-005\":{\"name\":\"Spare wick 005\",\"quantity\":1},\"own-006\":{\"name\":\"Spare wick 006\",\"quantity\":1},\"own-007\":{\"name\":\"Spare wick 007\",\"quantity\":1},\"own-008\":{\"name\":\"Spare wick 008\",\"quantity\":1},\"own-009\":{\"name\":\"Spare wick 009\",\"quantity\":1},\"own-010\":{\"name\":\"Spare wick 010\",\"quantity\":1},\"own-011\":{\"name\":\"Spare wick 011\",\"quantity\":1},\"own-012\":{\"name\":\"Spare wick 012\",\"quantity\":1},\"own-013\":{\"name\":\"Spare wick 013\",\"quantity\":1},\"own-014\":{\"name\":\"Spare wick 014\",\"quantity\":1},\"own-015\":{\"name\":\"Spare wick 015\",\"quantity\":1},\"own-016\":{\"name\":\"Spare wick 016\",\"quantity\":1},\"own-017\":{\"name\":\"Spare wick 017\",\"quantity\":1},\"own-018\":{\"name\":\"Spare wick 018\",\"quantity\":1},\"own-019\":{\"name\":\"Spare wick 019\",\"quantity\":1},\"own-020\":{\"name\":\"Spare wick 020\",\"quantity\":1},\"own-021\":{\"name\":\"Spare wick 021\",\"quantity\":1},\"own-022\":{\"name\":\"Spare wick 022\",\"quantity\":1},\"own-023\":{\"name\":\"Spare wick 023\",\"quantity\":1},\"own-024\":{\"name\":\"Spare wick 024\",\"quantity\":1},\"own-025\":{\"name\":\"Spare wick 025\",\"quantity\":1},\"own-026\":{\"name\":\"Spare wick 026\",\"quantity\":1},\"own-027\":{\"name\":\"Spare wick 027\",\"quantity\":1},\"own-028\":{\"name\":\"Spare wick 028\",\"quantity\":1},\"own-029\":{\"name\":\"Spare wick 029\",\"quantity\":1},\"own-030\":{\"name\":\"Spare wick 030\",\"quantity\":1},\"own-031\":{\"name\":\"Spare wick 031\",\"quantity\":1},\"own-032\":{\"name\":\"Spare wick 032\",\"quantity\":1},\"own-033\":{\"name\":\"Spare wick 033\",\"quantity\":1},\"own-034\":{\"name\":\"Spare wick 034\",\"quantity\":1},\"own-035\":{\"name\":\"Spare wick 035\",\"quantity\":1},\"own-036\":{\"name\":\"Spare wick 036\",\"quantity\":1},\"own-037\":{\"name\":\"Spare wick 037\",\"quantity\":1},\"own-038\":{\"name\":\"Spare wick 038\",\"quantity\":1},\"own-039\":{\"name\":\"Spare wick 039\",\"quantity\":1},\"own-040\":{\"name\":\"Spare wick 040\",\"quantity\":1},\"own-041\":{\"name\":\"Spare wick 041\",\"quantity\":1},\"own-042\":{\"name\":\"Spare wick 042\",\"quantity\":1},\"own-043\":{\"name\":\"Spare wick 043\",\"quantity\":1},\"own-044\":{\"name\":\"Spare wick 044\",\"quantity\":1},\"own-045\":{\"name\":\"Spare wick 045\",\"quantity\":1},\"own-046\":{\"name\":\"Spare wick 046\",\"quantity\":1},\"own-047\":{\"name\":\"Spare wick 047\",\"quantity\":1},\"own-048\":{\"name\":\"Spare wick 048\",\"quantity\":1},\"own-049\":{\"name\":\"Spare wick 049\",\"quantity\":1},\"own-050\":{\"name\":\"Spare wick 050\",\"quantity\":1},\"own-051\":{\"name\":\"Spare wick 051\",\"quantity\":1},\"own-052\":{\"name\":\"Spare wick 052\",\"quantity\":1},\"own-053\":{\"name\":\"Spare wick 053\",\"quantity\":1},\"own-054\":{\"name\":\"Spare wick 054\",\"quantity\":1},\"own-055\":{\"name\":\"Spare wick 055\",\"quantity\":1},\"own-056\":{\"name\":\"Spare wick 056\",\"quantity\":1},\"own-057\":{\"name\":\"Spare wick 057\",\"quantity\":1},\"own-058\":{\"name\":\"Spare wick 058\",\"quantity\":1},\"own-059\":{\"name\":\"Spare wick 059\",\"quantity\":1},\"own-060\":{\"name\":\"Spare wick 060\",\"quantity\":1},\"own-061\":{\"name\":\"Spare wick 061\",\"quantity\":1},\"own-062\":{\"name\":\"Spare wick 062\",\"quantity\":1},\"own-063\":{\"name\":\"Spare wick 063\",\"quantity\":1},\"own-064\":{\"name\":\"Spare wick 064\",\"quantity\":1},\"own-065\":{\"name\":\"Spare wick 065\",\"quantity\":1},\"own-066\":{\"name\":\"Spare wick 066\",\"quantity\":1},\"own-067\":{\"name\":\"Spare wick 067\",\"quantity\":1},\"own-068\":{\"name\":\"Spare wick 068\",\"quantity\":1},\"own-069\":{\"name\":\"Spare wick 069\",\"quantity\":1},\"own-070\":{\"name\":\"Spare wick 070\",\"quantity\":1},\"own-071\":{\"name\":\"Spare wick 071\",\"quantity\":1},\"own-072\":{\"name\":\"Spare wick 072\",\"quantity\":1},\"own-073\":{\"name\":\"Spare wick 073\",\"quantity\":1},\"own-074\":{\"name\":\"Spare wick 074\",\"quantity\":1},\"own-075\":{\"name\":\"Spare wick 075\",\"quantity\":1},\"own-076\":{\"name\":\"Spare wick 076\",\"quantity\":1},\"own-077\":{\"name\":\"Spare wick 077\",\"quantity\":1},\"own-078\":{\"name\":\"Spare wick 078\",\"quantity\":1},\"own-079\":{\"name\":\"Spare wick 079\",\"quantity\":1},\"own-080\":{\"name\":\"Spare wick 080\",\"quantity\":1},\"own-081\":{\"name\":\"Spare wick 081\",\"quantity\":1},\"own-082\":{\"name\":\"Spare wick 082\",\"quantity\":1},\"own-083\":{\"name\":\"Spare wick 083\",\"quantity\":1},\"own-084\":{\"name\":\"Spare wick 084\",\"quantity\":1},\"own-085\":{\"name\":\"Spare wick 085\",\"quantity\":1},\"own-086\":{\"name\":\"Spare wick 086\",\"quantity\":1},\"own-087\":{\"name\":\"Spare wick 087\",\"quantity\":1},\"own-088\":{\"name\":\"Spare wick 088\",\"quantity\":1},\"own-089\":{\"name\":\"Spare wick 089\",\"quantity\":1},\"own-090\":{\"name\":\"Spare wick 090\",\"quantity\":1},\"own-091\":{\"name\":\"Spare wick 091\",\"quantity\":1},\"own-092\":{\"name\":\"Spare wick 092\",\"quantity\":1},\"own-093\":{\"name\":\"Spare wick 093\",\"quantity\":1},\"own-094\":{\"name\":\"Spare wick 094\",\"quantity\":1},\"own-095\":{\"name\":\"Spare wick 095\",\"quantity\":1},\"own-096\":{\"name\":\"Spare wick 096\",\"quantity\":1},\"own-097\":{\"name\":\"Spare wick 097\",\"quantity\":1},\"own-098\":{\"name\":\"Spare wick 098\",\"quantity\":1},\"own-099\":{\"name\":\"Spare wick 099\",\"quantity\":1},\"own-100\":{\"name\":\"Spare wick 100\",\"quantity\":1},\"own-101\":{\"name\":\"Spare wick 101\",\"quantity\":1},\"own-102\":{\"name\":\"Spare wick 102\",\"quantity\":1},\"own-103\":{\"name\":\"Spare wick 103\",\"quantity\":1},\"own-104\":{\"name\":\"Spare wick 104\",\"quantity\":1},\"own-105\":{\"name\":\"Spare wick 105\",\"quantity\":1},\"own-106\":{\"name\":\"Spare wick 106\",\"quantity\":1},\"own-107\":{\"name\":\"Spare wick 107\",\"quantity\":1},\"own-108\":{\"name\":\"Spare wick 108\",\"quantity\":1},\"own-109\":{\"name\":\"Spare wick 109\",\"quantity\":1},\"own-110\":{\"name\":\"Spare wick 110\",\"quantity\":1},\"own-111\":{\"name\":\"Spare wick 111\",\"quantity\":1},\"own-112\":{\"name\":\"Spare wick 112\",\"quantity\":1},\"own-113\":{\"name\":\"Spare wick 113\",\"quantity\":1},\"own-114\":{\"name\":\"Spare wick 114\",\"quantity\":1},\"own-115\":{\"name\":\"Spare wick 115\",\"quantity\":1},\"own-116\":{\"name\":\"Spare wick 116\",\"quantity\":1},\"own-117\":{\"name\":\"Spare wick 117\",\"quantity\":1},\"own-118\":{\"name\":\"Spare wick 118\",\"quantity\":1},\"own-119\":{\"name\":\"Spare wick 119\",\"quantity\":1},\"own-120\":{\"name\":\"Spare wick 120\",\"quantity\":1}},\"notes\":\"The bell in the north tower is cracked.\"}"}
answer "\"errors\": null"
reload
see text "The bell in the north tower is cracked."
goto /campaigns/<night>/characters/<wren>/print
see h1 "Print view"
text region "Belongings" /Spare wick 001[\s\S]*\d+ more in the digital sheet/
text region "Notes" "The bell in the north tower is cracked."
paper 1 A4
shot print-full
click radio "Letter"
text region "Belongings" /\d+ more in the digital sheet/
paper 1 Letter
shot print-full-letter
click radio "Deutsch"
text region "Gepäck" /\d+ weitere im digitalen Bogen/
paper 1 Letter
click radio "A4"
paper 1 A4
shot print-full-german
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
gone button /^Change (Drilled tools|Watchword)$/
goto /characters/<slate>/print
see h1 "Print view"
checked radio "A4"
text region "Character sheet" /Chalk the door[\s\S]*A cross tells the next watch[\s\S]*Chalk[\s\S]*· Dusk[\s\S]*Throw the slate[\s\S]*Attack\s*\+2[\s\S]*Thrown once/
shot print-without-layout
paper 1 A4
click radio "Letter"
paper 1 Letter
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
click tab "Features"
click button ="Change Watchword"
click in dialog "Change Watchword" radio /^Keen/
click in dialog "Change Watchword" button "Save"
gone dialog "Change Watchword"
click tab "Deeds"
text listitem "Rally" "You steady one ally with a calm word."
```

```steps player
goto /campaigns/<night>/characters/<wren>
text listitem "Rally" "You steady one ally with a calm word."
checked in listitem "Rally" checkbox "Breath: use 1"
```

- **A stranger** finds nothing, and as another player of the campaign reads the sheet, gets no button and is refused.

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
text listitem "Rally" "You steady one ally with a calm word."
gone checkbox /^Breath: use/
gone button /^Change (Drilled tools|Bell calls|Oath|Watchword)$/
refused "Only the player and the game masters" graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "create#watchword", selection: "{\"options\":[\"steady\"]}" }) { errors { ... on Error { message } } } }
```

- **In the side panel** of a running session the actions, filters and uses work like on the page.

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
see in complementary "Tool: Details" rowheader "Fire hook"
above in complementary "Tool: Details" rowheader "Fire hook" in complementary "Tool: Details" button "Roll Fire hook, Attack: 1d20+5"
aligned in complementary "Tool: Details" button "Roll Fire hook, Attack: 1d20+5" in complementary "Tool: Details" button "Roll Fire hook, Damage: 1d8+3"
unscrolled main
unscrolled complementary "Tool: Details"
settle
network
click in complementary "Tool: Details" button "Roll Fire hook, Damage: 1d8+3"
see first text /Fire hook, Damage 1d8\+3: \d+/
network none
shot side-panel-attacks
above in complementary "Tool: Details" rowheader "Ash sweep" in complementary "Tool: Details" rowheader ="Attack"
above in complementary "Tool: Details" rowheader ="Saving throw" in complementary "Tool: Details" cell /^Reach .*two hands$/
above in complementary "Tool: Details" cell /^Reach .*two hands$/ in complementary "Tool: Details" text /^A burning broom/
scroll in complementary "Tool: Details" rowheader "Ash sweep"
shot side-panel-two-checks
click in complementary "Tool: Details" radio "Reaction"
see in complementary "Tool: Details" rowheader "Riposte"
gone in complementary "Tool: Details" rowheader "Fire hook"
click in complementary "Tool: Details" radio "Limited use"
see in complementary "Tool: Details" first group "Breath: 2 of 3 left · Breather"
click in complementary "Tool: Details" first checkbox "Breath: use 1"
see in complementary "Tool: Details" first group "Breath: 3 of 3 left · Breather"
click in complementary "Tool: Details" first checkbox "Breath: use 1"
see in complementary "Tool: Details" first group "Breath: 2 of 3 left · Breather"
settle
click in complementary "Tool: Details" tab "Features"
see in complementary "Tool: Details" listitem "Practised hands"
shot side-panel
click in complementary "Tool: Details" button ="Close"
```

- **In German,** dark, and at the width of a phone and of 320 px with targets for a finger, the name on top and hit and damage below it.

```steps player
goto /settings/appearance
click radio "Dark"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<night>/characters/<wren>
text radiogroup "Aktionen filtern" /^Alle\s*Angriff\s*Aktion\s*Bonusaktion\s*Reaktion\s*Andere\s*Begrenzt nutzbar$/
see first columnheader "Treffer"
see first columnheader "Eigenschaften"
click button "Feuerhaken, Angriff würfeln: 1W20+5"
see first text /Feuerhaken, Angriff 1W20\+5: \d+/
see text "Immer möglich:"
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
tappable button "Eingeübtes Werkzeug ändern"
tappable button "Eingeübtes Werkzeug behalten"
scroll button "Eingeübtes Werkzeug behalten"
shot phone-offer
scroll radiogroup "Aktionen filtern"
shot phone-actions
tappable button "Feuerhaken, Angriff würfeln: 1W20+5"
tappable button "Markierung von Feuerhaken: Widerhaken"
tappable in table "Aktion" button ="Widerhaken"
text region "Vorräte" /Gewählt: Feuerhaken, Glutschleuder\./
unscrolled main
size 320 800
settle
above rowheader "Feuerhaken" button "Feuerhaken, Angriff würfeln: 1W20+5"
aligned button "Feuerhaken, Angriff würfeln: 1W20+5" button "Feuerhaken, Schaden würfeln: 1W8+3"
tappable button "Feuerhaken, Schaden würfeln: 1W8+3"
unscrolled main
scroll rowheader "Feuerhaken"
shot narrow-320
above rowheader "Aschenschwung" rowheader ="Angriff"
aligned rowheader ="Angriff" button /^Aschenschwung, Angriff würfeln/
aligned button /^Aschenschwung, Angriff würfeln/ button /^Aschenschwung, Angriff, Schaden würfeln/
above button "Aschenschwung, Angriff, Zusätzlicher Schaden würfeln: 1W4" rowheader ="Rettungswurf"
above rowheader ="Rettungswurf" cell ="Reichweite 2 m, beidhändig"
above cell ="Reichweite 2 m, beidhändig" text /^Ein brennender Besen/
scroll rowheader "Aschenschwung"
shot two-checks-320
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
focused menuitemradio "Active"
settle
press "End"
focused menuitemradio "Retired"
press "Enter"
gone menuitem "Status"
click tab "Features"
see listitem "Practised hands"
gone button /^Change (Drilled tools|Bell calls|Oath|Watchword)$/
click tab "Deeds"
see rowheader "Fire hook"
gone checkbox /^Breath: use/
gone button "Use one"
click radio "Limited use"
see listitem "Kindle"
gone rowheader "Fire hook"
refused "Set this character to active first." graphql mutation { changeCharacterChoice(input: { id: "<wren>", key: "create#watchword", selection: "{\"options\":[\"steady\"]}" }) { errors { ... on Error { message } } } }
shot retired
```

- **A closed entry.** The administrator assigns the book to the player, whose character takes an entry from it. The player reads it. The game
  master, whose campaign has not unlocked the book, sees its name, and card and details say that it is not available.

```steps admin
goto /admin/books
click link "The Watch Armory"
click button "Show everyone"
click in group "Paul Player" switch "The Watch Armory"
settle
```

```steps player
goto /campaigns/<night>/characters
click button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Orla Peal"
click button "Next"
see h2 "Calling"
click radio /^Tower warden/
click button "Next"
see h2 "Drills"
click checkbox /^Bell mace/
click checkbox /^Ember sling/
click button "Next"
see h2 "Habits"
click radio /^Steady/
click radio /^Bell tower/
click button "Next"
see h2 "Review"
settle
click button "Finish"
see h1 "Orla Peal"
settle
graphql { myCharacters { id name } }
keep orla myCharacters "Orla Peal" id
click first button ="Bell mace"
see in complementary "Tool: Details" text /The clapper of a fallen bell/
click in complementary "Tool: Details" button ="Close"
hover button "Mark of Bell mace: Tolling"
see text "The target hears the bell again at the start of its next turn."
press "Escape"
click tab "Features"
text listitem "Practised hands" /Bell mace[\s\S]*a hit rings in the ears[\s\S]*Ember sling/
```

```steps gm
goto /campaigns/<night>/characters/<orla>
see h1 "Orla Peal"
hover first button ="Bell mace"
see text "This entry is not available."
click first button ="Bell mace"
see in complementary "Tool: Details" text "This entry is not available."
gone in complementary "Tool: Details" text /The clapper of a fallen bell/
shot closed-entry
click in complementary "Tool: Details" button ="Close"
gone complementary "Tool: Details"
hover button "Mark of Bell mace: Tolling"
see text "This entry is not available."
gone text /hears the bell again/
shot closed-mark
press "Escape"
click tab "Features"
text listitem "Practised hands" /Bell mace\s*Book not available\s*Ember sling[\s\S]*marks the target/
gone text /a hit rings in the ears/
shot closed-choice
```

- **A rest that gives back a part.** The flares get one back at a breather and all at the night's rest. The breather shows the list first, the
  night's rest is one click.

```steps player
goto /campaigns/<night>/characters/<orla>
see h1 "Orla Peal"
click tab "Deeds"
text listitem "Signal flare" "3 of 3 left · Breather: 1 · Night's rest: all"
click in listitem "Signal flare" checkbox "Signal flares: use 1"
click in listitem "Signal flare" checkbox "Signal flares: use 2"
click in listitem "Signal flare" checkbox "Signal flares: use 3"
text listitem "Signal flare" "0 of 3 left"
click button "Breather"
see dialog "Breather"
text region "You get back" /Signal flares\s*Chosen: [^.]*\.\s*1/
axe dialog "Breather"
shot rest-return
click in dialog "Breather" button "Cancel"
gone dialog "Breather"
text listitem "Signal flare" "0 of 3 left"
click button "Breather"
click in dialog "Breather" button "Rest"
text listitem "Signal flare" "1 of 3 left"
see text "You can change these choices after: Breather"
see button "Change Watchword"
click button "Breather"
text region "You get back" /Signal flares\s*Chosen: [^.]*\.\s*1/
click in dialog "Breather" button "Rest"
text listitem "Signal flare" "2 of 3 left"
settle
click last button "Undo"
text listitem "Signal flare" "1 of 3 left"
settle
reload
text listitem "Signal flare" "1 of 3 left"
graphql { character(id: "<orla>") { play } }
answer /flares\\":\s*2/
click button "Night's rest"
text listitem "Signal flare" "3 of 3 left"
gone dialog "Night's rest"
```

- **The list by keyboard,** at the width of 320 px and in German.

```steps player
click in listitem "Signal flare" checkbox "Signal flares: use 1"
click in listitem "Signal flare" checkbox "Signal flares: use 2"
click in listitem "Signal flare" checkbox "Signal flares: use 3"
focus button "Breather"
press "Enter"
see dialog "Breather"
press "Escape"
gone dialog "Breather"
focused button "Breather"
press "Enter"
focus in dialog "Breather" button "Rest"
press "Enter"
text listitem "Signal flare" "1 of 3 left"
size 320 800
touch on
settle
unscrolled main
click button "Breather"
see dialog "Breather"
settle
unscrolled dialog "Breather"
shot rest-return-320
click in dialog "Breather" button "Cancel"
touch off
size 1440 900
goto /settings/appearance
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<night>/characters/<orla>
text listitem "Leuchtzeichen" "1 von 3 übrig · Verschnaufpause: 1 · Nachtruhe: alles"
size 320 800
settle
click button "Verschnaufpause"
text region "Du bekommst zurück" /Leuchtkugeln\s*Gewählt: [^.]*\.\s*1/
unscrolled dialog "Verschnaufpause"
shot rest-return-german-320
click in dialog "Verschnaufpause" button "Abbrechen"
unscrolled main
size 1440 900
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
```

- **The compendium lists the tools of a content pack** under the groups of the rule system and by its numbers, with the facts of each tool. A tool
  without the number is the last of its group, one of no group stands at the end. German has the same order.

```steps admin
http POST /admin/packages @tooling/verify/fixtures/content-packs/cinder-watch-yard
answer /"status": "(imported|updated|unchanged)"/
```

```steps player
goto /campaigns/<night>/compendium?type=tool
see rowheader ="Throwing tools"
above rowheader ="Throwing tools" link "Reed dart"
above link "Reed dart" link "Net weight"
above link "Net weight" rowheader ="Hand tools"
above rowheader ="Hand tools" link "Yard rake"
above link "Yard rake" link "Brace beam"
above link "Brace beam" link "Adze"
above link "Adze" rowheader ="Other"
above rowheader ="Other" link "Chalk line"
text row /Yard rake/ "Heft: 3"
axe main
shot compendium-groups-wide
size 820 1100
settle
unscrolled main
shot compendium-groups-medium
size 390 844
settle
unscrolled main
shot compendium-groups-phone
fill searchbox "Search the compendium" "beam"
gone link "Reed dart"
see rowheader ="Hand tools"
gone rowheader ="Throwing tools"
goto /settings/appearance
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<night>/compendium?type=tool
see rowheader ="Wurfgerät"
above link "Rohrpfeil" link "Netzgewicht"
above link "Hofrechen" link "Balkenstrebe"
above link "Balkenstrebe" link "Dechsel"
above rowheader ="Sonstiges" link "Schlagschnur"
text row /Hofrechen/ "Wucht: 3"
unscrolled main
shot compendium-groups-german-phone
size 1440 900
shot compendium-groups-german-wide
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
```

## Gotchas

- A checkbox is named by its label alone, its text and the reason of a lock are its description.
- An attack is a `rowheader` and its rows, not a list item. The row of its checks is found by `row /^<name>/`, its text and uses in the row below.
- The rows of the action list are what the rule system calculates for the character, also for an entry of a book that the viewer may not open.
- The toast of a rest and the one of a change both say `Undo`. When both are there, the change is the later one.
- `ft.` on the sheet comes from the units of the person, the fixture writes metres.
- Not driven: a dead character and a character whose migration is on hold (server tests).
- Not driven: the list "Marks removed", because `cinder-watch` has no field with marks (component tests).
