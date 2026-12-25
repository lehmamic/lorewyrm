# Play from the header of the character sheet

A rule system can place sections of its sheet in one header above all others: who the character is, the way to the next level, a compact hit
point card with its dice, what takes its place at 0, the rests and the most important values. A player plays from there without scrolling.

## Sub-features

- `header-overview` shows name, identity, level bar, card, rests, core values and conditions in one window of 1280 x 800.
- `header-hit-points` takes damage, temporary points first, heals and changes the maximum.
- `header-at-zero` replaces the card at 0, and a switch changes between the two by hand.
- `header-rests` takes each rest of the rule system, with undo.
- `header-edit` changes dice, marks, experience, a core value, a toggle and conditions.
- `header-level` shows the bar to the next level, and at the highest level only the points.
- `header-read-only` shows the same header without anything to change.
- `header-phone` puts everything in one column, the card first, with targets for a finger.
- All of it in German and English, dark and light.

## How to get to it (user POV)

- `My characters`, then the name of a character whose rule system has a header. In a campaign: `Characters`, then the name.
- The side panel of a fighter and the side tools show the same header without anything to change.
- Command bar: `Open character`, and on the sheet the rests of the rule system.

## Driving it with verify.ts

Preconditions: none. It installs the test plugin `tidewardens`, an invented rule system with a header, and creates a character of the player.

- **A rule system with a header.**

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/tidewardens
answer /"status": "(imported|updated|unchanged)"/
```

- **A character of it.**

```steps player
signin
size 1280 800
click in navigation "Areas" link "My characters"
click button "Create character"
click combobox "Rule system"
click option "Tidewardens (fixture)"
click in dialog "New character" button "Create character"
click radio "Reedfolk"
click button ="Next"
click radio "Lamplighter"
click button ="Next"
click radio "Salt Road"
click button ="Next"
see h2 "Review"
fill textbox "Character name" "Ivo Reedbank"
settle
click button "Finish"
see h1 "Ivo Reedbank"
settle
```

- **One window.** With a condition active, everything a player needs is there without scrolling.

```steps player
goto /characters
click link "Ivo Reedbank"
text region "Who you are" "Reedfolk · Lamplighter of the Salt Road · Level 1"
text region "Growth" "0 of 10 XP"
click button "Add a condition"
click option "Soaked"
text region "State" "Soaked 1"
settle
reload
text region "State" "Soaked 1"
fits h1 "Ivo Reedbank"
fits region "Who you are"
fits region "Growth"
fits region "Vigor"
fits button "Breather"
fits button "Night ashore"
fits region "Measures"
fits region "State"
above h1 "Ivo Reedbank" region "Who you are"
above text ="Active" region "Who you are"
above region "Who you are" region "Growth"
above region "Vigor" region "Measures"
shot header
axe main
```

- **Damage uses up temporary points first.** Healing stops at the maximum.

```steps player
fill spinbutton "Amount" "3"
click button "Set temporary"
text region "Vigor" /Temporary\s*3/
fill spinbutton "Amount" "5"
click button ="Damage"
text region "Vigor" /Current\s*8/
text region "Vigor" /Temporary\s*—/
fill spinbutton "Amount" "20"
click button ="Heal"
text region "Vigor" /Current\s*10/
```

- **At 0 the other section takes the place of the card,** and nothing below moves. The marks are kept.

```steps player
place core h2 "Measures"
fill spinbutton "Amount" "10"
click button ="Damage"
see region "Last light"
gone region "Vigor"
see text "Vigor: 0 of 10. Last light"
unmoved core h2 "Measures"
click checkbox "Lanterns ashore: mark 1"
see group /^Lanterns ashore: 1 of 3/
click checkbox "Calls from below: mark 1"
click checkbox "Calls from below: mark 2"
see group /^Calls from below: 2 of 3/
fits region "Last light"
fits region "State"
shot at-zero
axe main
click button "Show Vigor"
text region "Vigor" /Current\s*0/
unmoved core h2 "Measures"
click button "Show Last light"
see region "Last light"
```

- **Back above 0 the card is back,** also after a choice by hand, and the marks stay. Above 0 the switch works too.

```steps player
goto /characters
click link "Ivo Reedbank"
see region "Last light"
click button "Show Vigor"
fill spinbutton "Amount" "4"
click button ="Heal"
text region "Vigor" /Current\s*4/
gone region "Last light"
click button "Show Last light"
see group /^Lanterns ashore: 1 of 3/
see group /^Calls from below: 2 of 3/
click button "Show Vigor"
text region "Vigor" /Current\s*4/
```

- **A rest that spends dice,** and taking it back.

```steps player
click checkbox "Reserve dice: use 1"
see group /^Reserve dice: 0 of 1 left/
click checkbox "Reserve dice: use 1"
see group /^Reserve dice: 1 of 1 left/
click button "Breather"
click in dialog "Breather" button "More"
click in dialog "Breather" button "Roll and rest"
see group /^Reserve dice: 0 of 1 left/
text region "Vigor" /Current\s*(7|8|9|10)/
click button "Undo"
see group /^Reserve dice: 1 of 1 left/
text region "Vigor" /Current\s*4/
gone button "Undo"
```

- **A rest that brings everything back,** also the marks and one level of a condition, and taking it back.

```steps player
click button "Raise Soaked"
text region "State" "Soaked 2"
click button "Night ashore"
text region "Vigor" /Current\s*10/
text region "State" "Soaked 1"
click button "Show Last light"
see group /^Lanterns ashore: 0 of 3/
see group /^Calls from below: 0 of 3/
click button "Show Vigor"
click button "Undo"
text region "Vigor" /Current\s*4/
text region "State" "Soaked 2"
click button "Show Last light"
see group /^Lanterns ashore: 1 of 3/
click button "Show Vigor"
gone button "Undo"
```

- **Values.** The maximum and a core value can be overridden and calculated again. Experience, a toggle and conditions.

```steps player
click button "Change Maximum of Vigor"
fill spinbutton "Maximum of Vigor" "14"
click button ="Save"
text region "Vigor" /Maximum\s*14/
click button "Change Maximum of Vigor"
click button "Use the calculated value"
text region "Vigor" /Maximum\s*10/
click button "Change Maximum of Vigor"
fill spinbutton "Maximum of Vigor" "12"
click button ="Save"
click button "Change Ward"
fill spinbutton "Ward" "17"
click button ="Save"
text region "Measures" /Ward\s*17/
click button "Change Ward"
click button "Use the calculated value"
text region "Measures" /Ward\s*13/
click button "Change Ward"
fill spinbutton "Ward" "15"
click button ="Save"
click button "Add experience"
fill spinbutton "Experience" "4"
click button ="Add"
text region "Growth" "4 of 10 XP"
click button "Lantern lit"
see button "Lantern lit"
click button "Add a condition"
click option "Lost"
text region "State" "Lost"
click button "Remove Lost"
gone text ="Lost"
click button "Lower Soaked"
text region "State" "Soaked 1"
click button "Raise Soaked"
text region "State" "Soaked 2"
click checkbox "Reserve dice: use 1"
settle
```

- **Proof.** All of it is stored.

```steps player
reload
see h1 "Ivo Reedbank"
text region "Vigor" /Current\s*6/
text region "Vigor" /Maximum\s*12/
text region "Measures" /Ward\s*15/
text region "Growth" "4 of 10 XP"
text region "State" "Soaked 2"
see group /^Reserve dice: 0 of 1 left/
click button "Show Last light"
see group /^Lanterns ashore: 1 of 3/
see group /^Calls from below: 2 of 3/
click button "Show Vigor"
graphql { myCharacters { id name play } }
keep ivo myCharacters "Ivo Reedbank" id
answer /vigor\.max\\":\s*12/
answer /ward\\":\s*15/
answer /experience\\":\s*4/
answer /lanternLit\\":\s*1/
answer /condition:soaked\\":\s*2/
answer /omens\.lanterns\\":\s*1/
answer /omens\.depths\\":\s*2/
answer /reserves\\":\s*1/
lacks "condition:lost"
```

- **German and dark.**

```steps player
goto /settings/appearance
click radio "Dark"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
goto /characters
click link "Ivo Reedbank"
text region "Wer du bist" "Schilfvolk · Laternenwärter vom Salzweg · Stufe 1"
text region "Lebenskraft" /Aktuell\s*6/
text region "Lebenskraft" /Maximum\s*12/
see button "Heilen"
see button "Schaden"
see button "Verschnaufpause"
see button "Nacht an Land"
fits region "Zustand"
shot header-german-dark
axe main
click button "Letztes Licht anzeigen"
see region "Letztes Licht"
shot at-zero-german-dark
axe main
goto /settings/appearance
click radio "Hell"
click combobox "Sprache"
click option "English"
see h1 "Settings"
```

- **Phone.** One column, the card first, nothing scrolls sideways, and a finger hits every control.

```steps player
goto /characters
click link "Ivo Reedbank"
size 390 844
touch on
above button "Level up" region "Vigor"
above region "Vigor" region "Who you are"
above region "Who you are" region "Growth"
above region "Growth" button "Breather"
above button "Breather" region "Measures"
above region "Measures" region "State"
tappable button "Show Last light"
tappable button "Change Maximum of Vigor"
tappable button ="Heal"
tappable button ="Damage"
tappable button "Set temporary"
tappable button "Less"
tappable button "More"
tappable checkbox "Reserve dice: use 1"
tappable button "Add experience"
tappable button "Breather"
tappable button "Change Ward"
tappable button "Lantern lit"
tappable button "Lower Soaked"
tappable button "Raise Soaked"
tappable button "Remove Soaked"
scroll h1 "Ivo Reedbank"
shot phone
scroll region "State"
shot phone-core
axe main
page /characters/<ivo>
fill spinbutton "Amount" "20"
click button ="Damage"
see region "Last light"
above region "Last light" region "Who you are"
tappable checkbox "Lanterns ashore: mark 2"
tappable checkbox "Calls from below: mark 3"
scroll h1 "Ivo Reedbank"
shot phone-at-zero
page /characters/<ivo>
see region "Last light"
touch off
size 1280 800
```

- **The highest level** has no bar, only the points.

```steps player
goto /characters
click link "Ivo Reedbank"
see progressbar "Experience"
click button "Level up"
click button "Finish"
text region "Who you are" "Level 2"
click button "Level up"
click button "Finish"
text region "Who you are" "Level 3"
click button "Level up"
click button "Finish"
text region "Who you are" "Level 4"
click button "Level up"
click button "Finish"
text region "Who you are" "Level 5"
gone progressbar "Experience"
text region "Growth" "4 XP"
gone button "Level up"
shot highest-level
```

- **Read only.** A retired character has the same header with nothing to change, and the switch still works.

```steps player
click button "Actions for Ivo Reedbank"
press "ArrowDown"
press "ArrowRight"
see menuitemradio "Retired"
settle
press "End"
press "Enter"
gone menuitem "Status"
see region "Last light"
gone spinbutton "Amount"
gone button ="Heal"
gone button ="Damage"
gone button "Set temporary"
gone button "Breather"
gone button "Night ashore"
gone button "Change Ward"
gone button "Add experience"
gone button "Add a condition"
gone button "Remove Soaked"
see group /^Lanterns ashore: 1 of 3/
gone checkbox "Lanterns ashore: mark 1"
click button "Show Vigor"
see region "Vigor"
text region "State" "Soaked 2"
gone button "Change Maximum of Vigor"
shot read-only
axe main
```

## Gotchas

- The card stays where it was chosen only until hit points cross 0. The journey reads the region by the name of the section that is shown.
- The number of a die is random. The journey accepts every result of one `d8` and the value `grit` added.
- `touch on` lasts until `touch off` or the end of the drive.
- Not driven: the side panel, the tracker of a running fight, which changes the same hit points, and a rule system whose header leaves places out.
- The sheet of a rule system without a header is driven by `play-character`.
