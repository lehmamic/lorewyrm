# Create a character

A player builds a D&D character step by step with the free rules. The rule plugin calculates the values in the browser and the server checks them when the character is finished.

## Sub-features

- `character-start` opens the flow at the step `Name`, which asks for the name and offers a picture that may wait.
- `character-head` shows the name and what is chosen in every step, `Change name and picture` leads back.
- `character-save-close` saves the draft in any step and closes, `Continue <name>` opens it where it stopped.
- `character-values` calculates hit points and armor class from the choices.
- `character-open-points` counts in the step bar how many choices each step still has open and names them.
- `character-choice-rows` shows each choice in the row of what grants it, open while something is to choose.
- `character-change-entry` shows the selected class, species or background as a card. `Change <name>` brings the cards back, and a choice made before returns with its entry.
- `character-packages` shows the starting packages of class and background as cards with their contents, and adds up the coins. A choice
  of a package that another choice answers says that it is made elsewhere.
- `character-overview` names every step with open choices and leads there, shows what is received from where, and finishes. For a
  finished character it lists only what is new. While something is open its button is `Save draft`. Until the checks of the last change are
  through it is `Finish`, which checks again.
- `character-finish` turns the draft into a sheet that is kept.
- `character-entry-card` explains the name of an entry with a hover card, in the flow and on the sheet of a character without a campaign.
- `character-entry-details` opens the details with a click on the name, and the flow keeps its input.
- A choice of entries stands under the groups of the rule system, in its order, with the facts of each entry. The journey is
  `actions-and-choices`.

## How to get to it (user POV)

- `My characters` in the navigation `Areas`, then `Create character`.
- `Characters` in a campaign, which can also assign a finished character.
- An unfinished draft continues with `Continue <name>` in the list of characters, `Continue` on its page, or its name on the NPC.
- `Create character sheet` on an NPC.
- Command bar: `New character`.
- With a start level above 1 the flow goes on with the level-ups, the journey is `start-at-a-higher-level`.
- An agent over MCP creates and finishes a character, the journey is `work-with-an-agent`.

## Driving it with verify.ts

Preconditions: a fresh launch. The person has no character. No book is needed, the rules come with the plugin.

- **Name first.** The head says what the draft is, and `Save and close` leaves it in the list.

```steps player
signin
click in navigation "Areas" link "My characters"
click button "Create character"
click in dialog "New character" button "Create character"
see h2 ="Name"
see h1 "Unnamed character"
see text "Optional. You can add it later."
fill textbox "What is your character called?" "Bruna Wick"
see h1 "Bruna Wick"
text region "Character" "Level 1"
axe main
shot name-step
touch on
size 390 844
unscrolled main
tappable button "Save and close"
tappable button "Choose avatar and cover"
shot name-step-phone
size 1440 900
touch off
click button "Save and close"
see text ="The draft of Bruna Wick is saved."
click link /^Continue Bruna Wick/
see h2 ="Name"
value textbox "What is your character called?" "Bruna Wick"
click button "Next"
```

- **Class.** A fighter with two skills, a fighting style and three mastered weapons.

```steps player
see h2 "Class"
hover text ="Fighter"
see first text /^Martial class built on Strength or Dexterity/
unchecked radio "Fighter"
click radio "Fighter"
see region "Fighter"
click checkbox /^Perception/
click checkbox /^Survival/
click checkbox /^Flail/
click checkbox /^Greatsword/
click checkbox /^Longbow/
click radio "Defense"
text region "Character" "Fighter"
click button "Change name and picture"
see h2 ="Name"
click button "Next"
see h2 "Class"
```

- **Options with a finger.** On a phone `More about it` of an option has a target of 44 x 44 px.

```steps player
touch on
size 390 844
tappable first button ="Weapon Mastery"
click first button ="Weapon Mastery"
tappable button "More about it: Flail"
click first button ="Fighting Style"
tappable button "More about it: Defense"
click button "Change Fighter"
tappable button "More about it: Bard"
tappable button "Keep Fighter"
click button "Keep Fighter"
size 1440 900
touch off
```

- **Another class and back.** The choices of the fighter are there again.

```steps player
click button "Change Fighter"
gone group "Features and choices"
click radio "Bard"
see region "Bard"
click button "Change Bard"
settle
click radio "Fighter"
see region "Fighter"
see first button ="Fighting Style"
settle
click first button ="Weapon Mastery"
checked checkbox /^Flail/
shot choices-restored
```

- **Background.** Leaving a choice open marks the step. What the background brings counts among the skills of the class too.

```steps player
click button "Next"
see h2 "Origin: Background"
click radio "Soldier"
see region "Soldier"
axe main
shot chosen-option
click button "Next"
see h2 "Origin: Species"
see in list "Steps" button /^Origin: Background \d+ open$/
click in list "Steps" button /Background/
see h2 "Origin: Background"
see first text /: make your choice\.$/
shot open-points
click radio "Dice"
click in list "Steps" button /^Class/
see h2 "Class"
click button ="Skills"
touch on
size 390 844
tappable in list "Already yours" button ="Athletics"
tappable in list "Already yours" button ="Intimidation"
size 1440 900
touch off
click button "Next"
see h2 "Origin: Background"
click button "Next"
```

- **Species with its languages, and ability scores with the bonus of the background.**

```steps player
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
text in group "Standard array" group "Strength" "Score 17 = 15 + 2 Soldier"
text in group "Standard array" group "Constitution" "Score 15 = 14 + 1 Soldier"
click button "Next"
```

- **Equipment.** A tap on a name in the text of a package opens that entry, not its neighbour. Chain mail gives an armor class of 16, the fighting style `Defense` one more.

```steps player
see h2 "Equipment"
touch on
size 390 844
click first button ="Chain Mail"
see in dialog "Details" h2 "Chain Mail"
click in dialog "Details" button ="Close"
gone dialog "Details"
size 1440 900
touch off
see h3 "Fighter"
see h3 "Soldier"
description first radio "Package A" /Chain Mail.*4 GP/
click first radio "Package A"
click radio "50 GP"
see text /^Starting money: 54 GP \(Fighter 4 GP, Soldier 50 GP\)$/
text complementary "What you already have" /Armor Class\s*17/
axe main
shot packages
size 390 844
unscrolled main
shot packages-phone
size 1440 900
click button "Next"
```

- **Finish.** D&D asks for an alignment. The sheet opens with the calculated values: 10 + 2 (constitution 15) + 1 (dwarf) hit points.

```steps player
see h2 "Details"
click radio ="Neutral Good"
click button "Next"
see h2 "Review"
see text "Everything is chosen"
text region "What you receive" "Starting money: 54 GP"
text region "What you receive" /Chain Mail\s*from Fighter/
shot review
click first button ="Soldier"
see in complementary "Tool: Details" h2 "Soldier"
click in complementary "Tool: Details" button ="Close"
gone complementary "Tool: Details"
see h2 "Review"
text main "Bruna Wick"
click button "Finish"
see h1 "Bruna Wick"
see text ="Level 1"
```

- **Proof.** The sheet is kept.

```steps player
reload
see h1 "Bruna Wick"
text region "Hit Points" "Hit Points: 13 of 13"
text region "Overview" /Armor Class\s*17/
shot sheet
```

- **Names on the sheet.** The card of a weapon shows its damage and its short text, by pointer. A click or the keyboard opens its details with the whole text.

```steps player
click tab "Actions"
hover first button ="Greatsword"
see text /^2d6 Slashing damage; Heavy, Two-Handed\./
shot name-card
press "Escape"
gone text /^2d6 Slashing damage; Heavy, Two-Handed\./
focus first button ="Flail"
press "Enter"
see in complementary "Tool: Details" h2 "Flail"
see in complementary "Tool: Details" text /^Martial Melee weapon\. It deals 1d8 Bludgeoning damage/
click in complementary "Tool: Details" button ="Close"
gone complementary "Tool: Details"
```

- **Stored.** The character is no draft any more.

```steps player
graphql { myCharacters { name draft { stepId } } }
answer /"Bruna Wick",\s+"draft": null/
```

## Gotchas

- The card and the details of an entry without a description and without facets show the line of `describeOptions` of the rule system. Where the rule system has none, such as for armor and items of D&D, the card says `No short version yet.`.
- In a list of options the name is the label of the control: a click on it chooses. `More about it: <name>` shows the whole text in the card,
  with `Details of <name>` under it.
- A list of 13 options or more has a search, and once it is complete it shows only what is chosen until `Change selection`.
- On the steps `Class`, `Background` and `Species` the cards are gone once one is chosen, until `Change <name>`.
- A row is open when it was shown with something to choose. Else its button opens it.

- `Change choices` on a finished character is driven by `choose-values`, the step `Spells` by `create-spellcaster`.
- Not driven: `Continue` on the page of a draft and its name on the NPC.
- The step `Equipment` has two choices called `Package A`: the first is the class, the second the background.
- After `Next` wait for the `h2` of the step. The old step stays visible until the plugin has answered.
