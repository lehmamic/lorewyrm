# Create a spellcaster

A player builds a cleric with the free rules only, chooses cantrips and spells, prints the sheet and the spell cards and gains a level.

## Sub-features

- `spells-open-points` names a choice that is left open at the class.
- `spells-choose` chooses cantrips and spells of the class and of a feat.
- `spells-blocks` shows one block per source with its origin. Only the first block with an open choice opens, the next one once it is answered,
  and a closed block says what is missing. Choices of one `list` are one field that explains its sum (`Choose 3: 2 from …`), and fixed spells
  stand below the blocks under `You also get`, when the rule system names `list` and `feature`.
- `spells-details` shows a spell beside the page while it is chosen.
- `spells-linked-word` opens the details from a linked word inside an option without choosing it, while a click on the name chooses.
- `spells-values` calculates scores, saving throws and skills.
- `spells-print` prints the sheet and the spell cards in English and German, on A4 and Letter.
- `spells-level-up` gains level 2 with `Channel Divinity` and a new spell.

## How to get to it (user POV)

- The same ways as `create-character`, then a class that says `Spells`.
- The step `Spells` of the flow and of `Level up`. A finished character lists them in the tab `Spells`.
- `Actions for <name>`, then `Print character sheet` or `Print spell cards`. Both are commands in the command bar too.

## Driving it with verify.ts

Preconditions: a fresh launch. No book is needed, the free rules are open to everybody.

- **Class, with a choice left open.** The step `Class` says what is missing.

```steps player
signin
click in navigation "Areas" link "My characters"
click button "Create character"
click in dialog "New character" button "Create character"
see h2 ="Name"
click button "Next"
see h2 "Class"
click radio "Cleric"
see region "Cleric"
click button "Next"
see h2 "Origin: Background"
click radio "Acolyte"
see region "Acolyte"
click button "Next"
see h2 "Origin: Species"
click radio "Dwarf"
see region "Dwarf"
click checkbox /^Dwarvish/
click checkbox /^Giant/
see in list "Steps" button /^Class \d+ open$/
click in list "Steps" button /Class/
see h2 "Class"
see in group "Divine Order" text "Divine Order: make your choice."
shot open-points
click radio "Protector"
text first list "Already yours" /Insight.*Origin: Background Acolyte/
gone in first list "Already yours" checkbox
gone checkbox /^Insight/
click checkbox /^History/
click checkbox /^Medicine/
```

- **Ability scores and equipment.**

```steps player
click in list "Steps" button /Species/
see h2 "Origin: Species"
click button "Next"
see h2 "Ability Scores"
click radio "Standard array"
click in group "Standard array" combobox "Strength"
click option ="14"
click in group "Standard array" combobox "Dexterity"
click option ="10"
click in group "Standard array" combobox "Constitution"
click option ="13"
click in group "Standard array" combobox "Intelligence"
click option ="8"
click in group "Standard array" combobox "Wisdom"
click option ="15"
click in group "Standard array" combobox "Charisma"
click option ="12"
click button "+2 Wisdom from Acolyte"
click button "+1 Charisma from Acolyte"
text group "Standard array" "+ 2 Acolyte"
click button "Next"
see h2 "Equipment"
click first radio "Package A"
click radio "50 GP"
click button "Next"
```

- **Spells.** One is read beside the page first. The class and the feat `Magic Initiate` both offer cantrips, each in a block of its own. The
  block of the feat opens when the one of the class is answered.

```steps player
see h2 "Spells"
click first button ="More about it: Bless"
click first button ="Details of Bless"
see in complementary "Tool: Details" h2 "Bless"
text complementary "Tool: Details" "bless up to three creatures"
shot spell-details
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
click first button ="Concentration"
see in complementary "Tool: Details" h2 "Concentration"
unchecked first checkbox /^Guidance/
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
click first checkbox /^Light/
click first checkbox /^Sacred Flame/
click first checkbox /^Thaumaturgy/
click checkbox /^Bless/
click first text ="Cure Wounds"
checked checkbox /^Cure Wounds/
click checkbox /^Guiding Bolt/
click checkbox /^Healing Word/
see radio "Shield of Faith"
settle
click last checkbox /^Guidance/
click last checkbox /^Spare the Dying/
click radio "Shield of Faith"
shot spell-blocks
click in group "Spellcasting Ability" radio "Wisdom"
click button "Next"
see h2 "Details"
see in list "Steps" button "Spells done"
click radio ="Lawful Good"
```

- **Finish.** A missing name is named, and the sheet has the calculated values: Wisdom 15 + 2, saving throw and `Insight` 3 + 2.

```steps player
click button "Next"
see h2 "Review"
see button "Save draft"
gone button ="Finish"
click button /Give the character a name to finish/
see h2 ="Name"
fill textbox "What is your character called?" "Brother Tam"
click in list "Steps" button /Review/
see h2 "Review"
click button ="Finish"
see h1 "Brother Tam"
see text ="Level 1"
reload
see h1 "Brother Tam"
text group ="Wisdom" /Score 17/
text group ="Wisdom" /proficient\s*Saving throw\s*\+5/
text group ="Wisdom" /proficient\s*Insight\s*\+5/
text group ="Strength" /not proficient\s*Saving throw\s*\+2/
see first text /System Reference Document 5\.2\.1/
shot sheet
```

- **Print the sheet,** two pages in both languages and on both papers.

```steps player
click button "Actions for Brother Tam"
click menuitem "Print character sheet"
see h1 "Print view"
text region "Page 1" "Brother Tam"
text region "Page 1" "Saving throw"
text region "Page 2" "Shield of Faith"
see first text /System Reference Document 5\.2\.1/
paper 2 A4
shot sheet-en
click radio "Letter"
url "paper=letter"
paper 2 Letter
shot sheet-en-letter
click radio "Deutsch"
text region "Seite 1" "Rettungswurf"
text region "Seite 1" /9 Meter/
text region "Seite 2" "Schild des Glaubens"
paper 2 Letter
shot sheet-de-letter
click radio "A4"
text region "Seite 1" "Rettungswurf"
paper 2 A4
shot sheet-de
click link "Back"
see h1 "Brother Tam"
```

- **Print the spell cards.**

```steps player
settle
click button "Actions for Brother Tam"
click menuitem "Print spell cards"
see h1 "Print view"
see article "Bless"
paper 2 A4
shot cards-en
click radio "Letter"
url "paper=letter"
reload
checked radio "Letter"
paper 2 Letter
shot cards-en-letter
click radio "Deutsch"
see article "Segnen"
paper 2 Letter
click radio "A4"
paper 2 A4
shot cards-de
click radio "English"
see article "Bless"
click link "Back"
see h1 "Brother Tam"
```

- **Gain a level.** `Channel Divinity` comes with it, and one more prepared spell.

```steps player
click button "Level up"
see h1 "Level up"
click radio /^Average/
click button ="Next"
see h2 ="Features"
see first button /^Channel Divinity/
click button ="Next"
see h2 "Spells"
click radio "Sanctuary"
click button ="Next"
see h2 "Review"
text region "At a glance" /Hit Dice\s*2d8/
text region ="Hit Points" "Average"
text region ="Features" "Channel Divinity"
text region ="Spells" "Sanctuary"
click button "Finish"
see h1 "Brother Tam"
see text ="Level 2"
reload
see text ="Level 2"
click tab "Spells"
text table "Level 1" "Sanctuary"
text table "Level 1" "Shield of Faith"
text table "Cantrips" "Sacred Flame"
shot level-2
```

- **Stored.** The character is no draft, and has the level, the calculated Wisdom and the chosen spells.

```steps player
graphql { myCharacters { name draft { stepId } } }
answer /"Brother Tam",\s+"draft": null/
mcp list_my_characters
keep tam "Brother Tam" id
mcp get_character {"characterId":"<tam>"}
answer /"level":\s*2/
answer /wis\\":\s*17/
answer "dnd-2024:spell:sacred-flame"
answer "dnd-2024:spell:shield-of-faith"
answer "dnd-2024:spell:sanctuary"
```

## Gotchas

- The cantrips of the class and of `Magic Initiate` have the same names: `first` is the class, `last` the feat.
- The pages of the PDF are counted in the web app only, `paper` still looks for cut-off content in the Studio.
- Never click `Print`: it opens the dialog of the system.
- Not driven here: the other casters, `swap-at-a-level-up` drives a warlock. Not driven at all: preparing other spells on the sheet and using a spell slot.
