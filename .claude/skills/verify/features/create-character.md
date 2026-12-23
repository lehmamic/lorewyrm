# Create a character

A player builds a D&D character step by step with the free rules. The rule plugin calculates the values in the browser and the server checks them when the character is finished.

## Sub-features

- `character-start` opens the flow at the step `Class`.
- `character-values` calculates hit points and armor class from the choices.
- `character-open-points` names a step that misses a choice.
- `character-finish` turns the draft into a sheet that is kept.

## How to get to it (user POV)

- `My characters` in the navigation `Areas`, then `Create character`.
- `Characters` in a campaign, which can also assign a finished character.
- An unfinished draft continues with `Continue <name>` in the list of characters.
- `Create character sheet` on an NPC.
- Command bar: `New character`.

## Driving it with verify.ts

Preconditions: a fresh launch. The person has no character. No book is needed, the rules come with the plugin.

- **Class.** A fighter with a fighting style and three mastered weapons.

```steps player
signin
click in navigation "Areas" link "My characters"
click button "Create character"
click in dialog "New character" button "Create character"
see h2 "Class"
click radio "Fighter"
see region "Fighter"
click checkbox /^Flail/
click checkbox /^Greatsword/
click checkbox /^Longbow/
click radio "Defense"
```

- **Background.** Leaving a choice open marks the step.

```steps player
click button "Next"
see h2 "Origin: Background"
click radio "Soldier"
see region "Soldier"
click button "Next"
see h2 "Origin: Species"
see in list "Steps" button "Origin: Background open points"
click in list "Steps" button /Background/
see h2 "Origin: Background"
see first text "Ability Scores: make your choice."
shot open-points
click in group "Ability Scores" combobox "Strength"
click first option "+2"
click in group "Ability Scores" combobox "Constitution"
click first option "+1"
click button "Next"
```

- **Species and ability scores.**

```steps player
see h2 "Origin: Species"
click radio "Dwarf"
see region "Dwarf"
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
click button "Next"
```

- **Skills and equipment.** Chain mail gives an armor class of 16, the fighting style `Defense` one more.

```steps player
see h2 "Skills"
click checkbox /^Perception/
click checkbox /^Survival/
click radio "Dice"
click checkbox /^Dwarvish/
click checkbox /^Giant/
click button "Next"
see h2 "Equipment"
click first radio "Package A"
click radio "50 GP"
text complementary "Your character" /Armor Class\s*17/
click button "Next"
```

- **Finish.** The sheet opens with the calculated values: 10 + 2 (constitution 15) + 1 (dwarf) hit points.

```steps player
see h2 "Details"
fill textbox "Character name" "Bruna Wick"
click button "Next"
see h2 "Review"
shot review
click button "Finish"
see h1 "Bruna Wick"
see text ="Level 1"
```

- **Proof.** The sheet is kept.

```steps player
reload
see h1 "Bruna Wick"
text region "Hit Points" /13\s*\/\s*13/
text region "Overview" /Armor Class\s*17/
shot sheet
```

- **Stored.** The character is no draft any more.

```steps player
graphql { myCharacters { name draft { stepId } } }
answer /"Bruna Wick",\s+"draft": null/
```

## Gotchas

- Not driven: continuing a draft and `Change choices` on a finished character. `create-spellcaster` drives the step `Spells`.
- The step `Equipment` has two choices called `Package A`: the first is the class, the second the background.
- After `Next` wait for the `h2` of the step. The old step stays visible until the plugin has answered.
