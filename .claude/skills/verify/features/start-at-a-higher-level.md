# Start a character at a higher level

A game master sets the start level of a campaign, a player without a campaign chooses it. The creation goes from the first level through every
level-up to that level, in one flow.

## Sub-features

- `start-choose` offers the start level in the dialog `New character`, only with a rule system that guides through the levels.
- `start-hint` says at the start level of a campaign what it means for a new character.
- `start-goods` gives more starting money and another choice in the equipment step. The line `Starting money` counts that gold too and
  names it as a share, `starting at level 3`.
- `start-ascend` goes from one level into the next without leaving the flow, and shows `Level 2 of 3`.
- `start-back` leads back to the level below. What was chosen above returns.
- `start-later` continues on the level where the player stopped.
- `start-same` ends with the character that single level-ups would make.
- `start-dnd` takes a D&D fighter to level 3 with a magic item to start with, class, hit points and subclass of each level.

## How to get to it (user POV)

- `My characters`, `Create character`, field `Start level`. Command bar: `New character`.
- `Campaign settings` and the wizard of a new campaign, field `Start level`. Every new character of the campaign starts there.
- An agent over MCP: `create_character` with `startLevel`.

## Driving it with verify.ts

Preconditions: none. The journey installs the invented rule system `moss-courier`, which guides up to level 5. D&D guides up to level 20.

- **Choose the start level** of the invented rule system.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/moss-courier
answer /"status": "(imported|unchanged)"/
```

```steps player
signin
click in navigation "Areas" link "My characters"
click button "Create character"
see dialog "New character"
click in dialog "New character" combobox /Rule system/
click option "Moss Courier (fixture)"
description spinbutton "Start level" "At most level 5."
click button "Higher level"
click button "Higher level"
description spinbutton "Start level" "The creation of a character goes through every level-up to this level."
axe dialog "New character"
shot start-dialog
click in dialog "New character" button "Create character"
see h2 ="Name"
see text "Level 1 of 3"
fill textbox "What is your character called?" "Odd Fenn"
click button "Next"
```

- **The first level.** 40 instead of 10 tokens, and an heirloom.

```steps player
see h2 "Guild"
click radio "Peat Runners"
see region "Peat Runners"
click button "Next"
see h2 "Gear"
text in region "Shopping" status "40 tk of 40 tk left"
click radio /^Wax seal/
axe main
shot start-gear
click button "Next"
see h2 "Review"
gone button "Finish"
click button "Continue to level 2"
```

- **The second level,** in the same flow. It can be left and continued.

```steps player
see h2 "Training"
see text "Level 2 of 3"
see h1 "Odd Fenn"
axe main
shot start-level-two
touch on
size 390 844
unscrolled main
tappable button "Back to level 1"
shot start-level-two-phone
size 1440 900
touch off
click radio /^Call signs/
click button "Next"
see h2 "New choices"
click radio /^Two short/
click button "Save and close"
see text ="The draft of Odd Fenn is saved."
click link /^Continue Odd Fenn/
see h2 "New choices"
see text "Level 2 of 3"
click in group "Features and choices" button "Call signs"
checked radio /^Two short/
```

- **Back to the first level.** The guild changes, the trick of the second level is still there.

```steps player
click in list "Steps" button /Training/
see h2 "Training"
click button "Back to level 1"
see text "Level 1 of 3"
see h2 "Review"
click in list "Steps" button /Guild/
click button "Change Peat Runners"
click radio "Bell Carriers"
see region "Bell Carriers"
click in list "Steps" button /Review/
click button "Continue to level 2"
see h2 "Training"
checked radio /^Call signs/
click in list "Steps" button /Review/
see h2 "Review"
click button "Continue to level 3"
see text "Level 3 of 3"
```

- **The start level.** Here the flow finishes.

```steps player
see h2 "Training"
click radio /^Fog map/
click button "Next"
see h2 "Review"
shot start-last-level
click button "Finish"
see h1 "Odd Fenn"
text region "Learned" "Call signs"
text region "Learned" "Fog map"
text region "Learned" "Wax seal"
text region "Learned" "Clear voice"
graphql { myCharacters { id name draft { stepId } } }
answer /"Odd Fenn",\s+"draft": null/
keep odd myCharacters "Odd Fenn" id
graphql query($id: ID!) { character(id: $id) { state } } variables {"id":"<odd>"}
answer /level\W+3\b/
answer /startLevel\W+3\b/
answer /level-up@2#training/
shot start-sheet
```

- **A D&D fighter from level 1 to 3.** Above level 1 the equipment step gives a magic item.

```steps player
goto /characters?new=1
see dialog "New character"
click in dialog "New character" combobox /Rule system/
click option /^D&D/
description spinbutton "Start level" "At most level 20."
fill spinbutton "Start level" "3"
press "Tab"
click in dialog "New character" button "Create character"
see h2 ="Name"
see text "Level 1 of 3"
fill textbox "What is your character called?" "Maren Holt"
click button "Next"
see h2 "Class"
click radio "Fighter"
see region "Fighter"
click checkbox /^Perception/
click checkbox /^Survival/
click checkbox /^Flail/
click checkbox /^Greatsword/
click checkbox /^Longbow/
click radio "Defense"
click button "Next"
see h2 "Origin: Background"
click radio "Soldier"
see region "Soldier"
click radio "Dice"
click button "Next"
see h2 "Origin: Species"
click radio "Dwarf"
see region "Dwarf"
click checkbox /^Dwarvish/
click checkbox /^Giant/
click button "Next"
see h2 "Ability Scores"
click radio "Standard array"
click in group "Standard array" combobox "Strength"
click option ="15"
click in group "Standard array" combobox "Dexterity"
click option ="13"
click in group "Standard array" combobox "Constitution"
click option ="14"
click in group "Standard array" combobox "Intelligence"
click option ="8"
click in group "Standard array" combobox "Wisdom"
click option ="12"
click in group "Standard array" combobox "Charisma"
click option ="10"
click button "+2 Strength from Soldier"
click button "+1 Constitution from Soldier"
click button "Next"
see h2 "Equipment"
click first radio "Package A"
click radio "50 GP"
click in group "Common magic items" radio "Potion of Climbing"
shot start-dnd-equipment
click button "Next"
see h2 "Details"
click radio ="Neutral Good"
click button "Next"
see h2 "Review"
see text "Everything is chosen"
gone button "Finish"
click button "Continue to level 2"
```

- **Its level-ups.** Each begins with the class that rises. `Next` keeps the one the character has. Level 3 brings the subclass.

```steps player
see text "Level 2 of 3"
see h2 "Class"
click button ="Next"
see h2 ="Hit Points"
click radio /^Average/
click button ="Next"
see h2 ="Features"
text group "Features and choices" "Action Surge"
click button ="Next"
see h2 "Review"
see text "Everything is chosen"
gone button "Finish"
click button "Continue to level 3"
see text "Level 3 of 3"
see h2 "Class"
click button ="Next"
see h2 ="Hit Points"
click radio /^Average/
click button ="Next"
see h2 ="Features"
click radio "Champion"
shot start-dnd-subclass
click button ="Next"
see h2 "Review"
see text "Everything is chosen"
click button "Finish"
```

- **Its finished sheet** has 13 + 9 + 9 hit points, and is stored.

```steps player
see h1 "Maren Holt"
settle
reload
see h1 "Maren Holt"
see text ="Level 3"
text region "Hit Points" "Hit Points: 31 of 31"
text region "Overview" /Armor Class\s*17/
shot start-dnd-sheet
click tab "Inventory"
see button "Remove Potion of Climbing"
click tab "Features"
text region ="Features & Traits" "Action Surge"
text region ="Features & Traits" "Improved Critical"
graphql { myCharacters { id name draft { stepId } } }
answer /"Maren Holt",\s+"draft": null/
keep maren myCharacters "Maren Holt" id
graphql query($id: ID!) { character(id: $id) { state } } variables {"id":"<maren>"}
answer /level\W+3\b/
answer /startLevel\W+3\b/
```

- **A campaign sets it.** Above what the rule system guides to, the hint says so.

```steps gm
mcp create_world {"kind":"Own","name":"Low Fen"}
keep fen id
mcp create_campaign {"worldId":"<fen>","name":"Letters in the Fog","ruleSystemId":"moss-courier","startLevel":2}
keep letters id
signin
click in region "I lead" link /^Letters in the Fog/
click link "Campaign settings"
see h1 "Settings of Letters in the Fog"
description spinbutton /^Start level/ "The creation of a character goes through every level-up to this level."
fill spinbutton /^Start level/ "7"
press "Tab"
description spinbutton /^Start level/ "The creation of a character goes up to level 5. The level-ups after it start on the character page."
shot start-campaign
mcp create_campaign_character {"campaignId":"<letters>"}
keep courier characterId
mcp get_character_workflow_step {"characterId":"<courier>"}
answer /"startLevel": 2/
```

- **German and dark.**

```steps player
goto /settings/appearance
click radio "Dark"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /characters?new=1
click in dialog "Neuer Charakter" combobox /Regelsystem/
click option /Moss Courier/
click button "Höhere Stufe"
click in dialog "Neuer Charakter" button "Charakter erstellen"
see text "Stufe 1 von 2"
shot start-german
goto /settings/appearance
click radio "System"
click combobox "Sprache"
click option "English"
see h1 "Settings"
```

## Gotchas

- `Continue to level N` checks the level like `Finish`. While something is open the button is `Save draft`.
- Not driven: a level-up that changes its steps because of what changed on a level below, see the tests of the server.
