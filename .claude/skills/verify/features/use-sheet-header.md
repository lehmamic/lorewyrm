# Play from the header of the character sheet

A rule system composes one head of the sheet: avatar, name, status, "Level up" and the menu, who the character is, the way to the next level,
a compact hit point card with its dice, what takes its place at 0, the rests and the most important values. A player plays from there without
scrolling. Nothing of it stands a second time above the sheet.

## Sub-features

- `header-overview` shows name, status, identity, level bar, card, rests, values, defenses and conditions in one window of 1280 x 800.
- `header-layout` places the blocks as the rule system says. Kinds of defenses without an entry are missing.
- `header-frames` puts neighbouring sections with conditions or a list of values into one frame with a line between them, and puts the rests at the
  right edge when their column ends there.
- `header-actions` starts "Level up" and the menu directly right of the name in every width. A long name wraps.
- `header-signed` shows a number with its sign where the rule system asks for it, also after a change by hand.
- `header-remove-condition` removes a condition right in the card, with undo.
- `header-die` names the size of the dice of a rest, in German with `W`.
- `header-other-system` shows a rule system with another layout: three attributes and hit points, no level, no rests, no defenses.
- `header-names` links the entries of the rule system in the line that says who the character is, also when it has no compendium.
- `header-hit-points` takes damage, temporary points first, heals and changes the maximum.
- `header-at-zero` replaces the card at 0, and a switch changes between the two by hand.
- `header-rests` takes each rest of the rule system, with undo.
- `header-edit` changes dice, marks, experience, a core value and a toggle.
- `header-conditions` switches several conditions in one overview, raises and lowers a level, and shows what a condition does.
- `header-value-cards` keeps the edit button inside its card and the values of a row in one line, also with a long title. The button never
  covers value or hint, also while it is hovered, focused or open. A number of four digits stays in one line on the phone.
- `header-toggle-card` shows a toggle beside values as a card of their size, with name and state: six cards stand in one row or in two of three.
- `header-level` shows the bar to the next level, and at the highest level only the points.
- `header-read-only` shows the same header without anything to change.
- `header-phone` puts everything in one column, in the order of the rule system for small screens, with targets for a finger.
- All of it in German and English, dark and light.

## How to get to it (user POV)

- `My characters`, then the name of a character whose rule system has a header. In a campaign: `Characters`, then the name.
- The side panel `Details` shows the same card, rests and values. Name, avatar and status stand above them, without `Level up` and the menu.
- Command bar: `Open character`, and on the sheet the rests of the rule system.

## Driving it with verify.ts

Preconditions: none. It installs the test plugins `tidewardens` and `mausritter`, two invented rule systems with different heads, and creates a
character of the player in each.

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
see h2 ="Name"
fill textbox "What is your character called?" "Ivo Reedbank"
click button "Next"
click radio "Reedfolk"
click button ="Next"
click radio "Lamplighter"
click button ="Next"
click radio "Salt Road"
click button ="Next"
see h2 "Review"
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
see in region "Who you are" button ="Reedfolk"
click in region "Who you are" button ="Lamplighter"
see in complementary "Tool: Details" h2 "Lamplighter"
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
see in region "Who you are" button ="Salt Road"
click button "Add a condition"
see dialog "Conditions"
unpressed button ="Soaked"
place soaked button ="Soaked"
click button ="Soaked"
click button ="Chilled"
pressed button ="Soaked"
pressed button ="Chilled"
unpressed button ="Hushed"
click button "Raise Chilled"
see text "Chilled: level 2 of 2"
text region "State" "Chilled 2"
click button "Lower Chilled"
see text "Chilled: level 1 of 2"
click button "Lower Chilled"
unpressed button ="Chilled"
unmoved soaked button ="Soaked"
shot overview
axe dialog "Conditions"
press "Escape"
gone dialog "Conditions"
focused button "Change conditions"
text region "State" "Soaked 1"
gone button "Details of Chilled"
click button "Details of Soaked 1"
text complementary "Tool: Details" "Every step is heavy."
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
click button "Remove Soaked 1"
gone button "Details of Soaked 1"
focused button "Add a condition"
click button "Undo"
see button "Details of Soaked 1"
gone button "Undo"
framed in region "State" h2 "State"
text region "Defenses" /Braced against\s*Deep chill\s*Pull of the undertow/
text region "Defenses" /Frail against\s*Open flame/
gone in region "Defenses" text "Proof against"
above region "Defenses" region "State"
flush region "Defenses" region "State"
style region "Defenses" border-top-width "0px"
style region "State" border-top-width "1px"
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
fits region "Defenses"
fits region "State"
framed button "Change Ward"
beside h1 "Ivo Reedbank" button "Level up" 20
beside button "Level up" button "Actions for Ivo Reedbank" 12
text region "Measures" /Tide sense\s*\+2/
aligned in region "Measures" text ="3" in region "Measures" text ="13"
aligned in region "Measures" text ="3" in region "Measures" text ="6"
above h1 "Ivo Reedbank" region "Who you are"
above region "Who you are" text ="Active"
above text ="Active" region "Growth"
above region "Vigor" region "Measures"
above region "Growth" region "Measures"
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
settle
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
see group /^Reserve dice: d8 · 0 of 1 left/
click checkbox "Reserve dice: use 1"
see group /^Reserve dice: d8 · 1 of 1 left/
click button "Breather"
click in dialog "Breather" button "More"
click in dialog "Breather" button "Roll and rest"
see group /^Reserve dice: d8 · 0 of 1 left/
text region "Vigor" /Current\s*(7|8|9|10)/
click button "Undo"
see group /^Reserve dice: d8 · 1 of 1 left/
text region "Vigor" /Current\s*4/
gone button "Undo"
```

- **A rest that brings everything back,** also the marks and one level of a condition, and taking it back.

```steps player
click button "Change conditions"
click button "Raise Soaked"
press "Escape"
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

- **Values.** The maximum and a core value can be overridden and calculated again. Experience, a toggle and, in one opening, several conditions.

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
text in region "Measures" button "Lantern lit" "Off"
click in region "Measures" button "Lantern lit"
pressed button "Lantern lit"
text in region "Measures" button "Lantern lit" "On"
press " "
unpressed button "Lantern lit"
press "Enter"
pressed button "Lantern lit"
focused button "Lantern lit"
click button "Change conditions"
click button ="Lost"
see button "Details of Lost"
click button ="Lost"
gone button "Details of Lost"
click button "Lower Soaked"
text region "State" "Soaked 1"
click button "Raise Soaked"
text region "State" "Soaked 2"
press "Escape"
click checkbox "Reserve dice: use 1"
settle
```

- **A number with a sign** keeps it after a change by hand, and without the change the calculated value is back.

```steps player
click button "Change Tide sense"
value spinbutton "Tide sense" "2"
fill spinbutton "Tide sense" "4"
click button ="Save"
text region "Measures" /Tide sense\s*\+4/
text region "Measures" /Stride\s*6/
settle
reload
text region "Measures" /Tide sense\s*\+4/
click button "Change Tide sense"
click button "Use the calculated value"
text region "Measures" /Tide sense\s*\+2/
settle
```

- **The buttons follow the name** in a wide window and with a long name, which wraps on the phone too.

```steps player
size 1920 1080
beside h1 "Ivo Reedbank" button "Level up" 20
beside button "Level up" button "Actions for Ivo Reedbank" 12
shot header-1920
click button "Actions for Ivo Reedbank"
click menuitem "Name, avatar and cover…"
fill in dialog "Name, avatar and cover" textbox "Name" "Ivo Reedbank of the Seventh Lantern beyond the Sunken Causeway at Low Water"
click in dialog "Name, avatar and cover" button "Save"
gone dialog "Name, avatar and cover"
see h1 "Sunken Causeway"
size 1280 800
beside h1 "Sunken Causeway" button "Level up" 20
unscrolled main
shot long-name
size 390 844
touch on
unscrolled main
tappable button "Level up"
shot long-name-phone
touch off
size 1280 800
click button "Actions for Ivo Reedbank"
click menuitem "Name, avatar and cover…"
fill in dialog "Name, avatar and cover" textbox "Name" "Ivo Reedbank"
click in dialog "Name, avatar and cover" button "Save"
gone dialog "Name, avatar and cover"
see h1 ="Ivo Reedbank"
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
see group /^Reserve dice: d8 · 0 of 1 left/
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
see group /^Reservewürfel: W8 · /
see button "Durchnässt 2 entfernen"
text region "Abwehr" /Gewappnet gegen\s*Tiefenkälte\s*Sog der Unterströmung/
fits region "Abwehr"
fits region "Zustand"
see text "Widerstandsfähigkeit gegen Unterströmungen"
framed button "Widerstandsfähigkeit gegen Unterströmungen ändern"
aligned in region "Werte" text ="3" in region "Werte" text ="15"
aligned in region "Werte" text ="3" in region "Werte" text ="6"
shot header-german-dark
axe main
click button "Zustände ändern"
see dialog "Zustände"
pressed button ="Durchnässt"
unpressed button ="Verstummt"
shot overview-german-dark
axe dialog "Zustände"
press "Escape"
size 390 844
framed button "Widerstandsfähigkeit gegen Unterströmungen ändern"
aligned in region "Werte" text ="15" in region "Werte" text ="6"
above in region "Werte" text ="3" in region "Werte" text ="6"
aligned in region "Werte" text ="Schritte" in region "Werte" first text ="Laterne brennt"
above in region "Werte" text ="6" text ="An"
text button "Laterne brennt" "An"
framed first text ="Laterne brennt"
framed text ="An"
scroll region "Werte"
shot phone-german
size 1280 800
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

- **Phone.** One column, in the order of the rule system, nothing scrolls sideways, and a finger hits every control.

```steps player
goto /characters
click link "Ivo Reedbank"
size 390 844
touch on
above button "Level up" region "Who you are"
above region "Who you are" region "Growth"
above region "Growth" button "Breather"
above button "Breather" region "Vigor"
above region "Vigor" region "Defenses"
above region "Defenses" region "State"
unscrolled main
above region "State" region "Measures"
style button "Breather" flex-grow "1"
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
aligned in region "Measures" text ="Stride" in region "Measures" first text ="Lantern lit"
above in region "Measures" text ="6" text ="On"
tappable button "Change conditions"
tappable button "Details of Soaked 2"
tappable button "Remove Soaked 2"
framed button "Change Ward"
aligned in region "Measures" first text ="2" in region "Measures" text ="3"
aligned in region "Measures" text ="15" in region "Measures" text ="6"
above in region "Measures" text ="3" in region "Measures" text ="6"
text region "Measures" "Changed by hand"
click button "Change Ward"
fill spinbutton "Ward" "1200"
click button ="Save"
unbroken in region "Measures" text ="1200"
framed button "Change Ward"
settle
shot phone-long-value
click button "Change Ward"
fill spinbutton "Ward" "15"
click button ="Save"
see in region "Measures" text ="15"
click button "Change Ward"
see spinbutton "Ward"
settle
style button "Change Ward" background-color "rgba(0, 0, 0, 0)"
shot phone-value-open
press "Escape"
gone spinbutton "Ward"
focused button "Change Ward"
hover button "Change Ward"
settle
style button "Change Ward" background-color "rgba(0, 0, 0, 0)"
framed button "Change Ward"
shot phone-value-focused
click button "Change conditions"
see dialog "Conditions"
tappable button ="Soaked"
tappable button ="Hushed"
tappable button "Lower Soaked"
tappable button "Raise Soaked"
shot phone-overview
press "Escape"
gone dialog "Conditions"
scroll h1 "Ivo Reedbank"
shot phone
scroll region "State"
shot phone-core
axe main
page /characters/<ivo>
fill spinbutton "Amount" "20"
click button ="Damage"
see region "Last light"
above region "Who you are" region "Last light"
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
gone button "Lantern lit"
text region "Measures" /Lantern lit\s*On/
gone button "Add a condition"
gone button "Change conditions"
gone button /^Remove /
click button "Details of Soaked 2"
text complementary "Tool: Details" "Every step is heavy."
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
see group /^Lanterns ashore: 1 of 3/
gone checkbox "Lanterns ashore: mark 1"
click button "Show Vigor"
see region "Vigor"
text region "State" "Soaked 2"
gone button "Change Maximum of Vigor"
shot read-only
axe main
```

- **Another rule system, another head.** No level, no rests and no defenses, and it is complete with only that.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/mausritter
answer /"status": "(imported|updated|unchanged)"/
```

```steps player
graphql mutation { startOwnCharacter(input: { ruleSystemId: "mausritter" }) { character { id } errors { ... on Error { message } } } }
keep nib startOwnCharacter character id
graphql mutation($draft: SaveCharacterDraftInput!, $complete: CompleteCharacterWorkflowInput!) { saveCharacterDraft(input: $draft) { errors { ... on Error { message } } } completeCharacterWorkflow(input: $complete) { errors { ... on Error { message } } } } variables {"draft":{"id":"<nib>","stepId":"review","name":"Nib Thimble","state":"{\"systemId\":\"mausritter\",\"level\":1,\"values\":{\"str\":9,\"dex\":11,\"wil\":8,\"hp\":3,\"pips\":4},\"choices\":{\"mausritter:body:mouse#attributes\":{\"rolls\":[9,11,8]},\"mausritter:body:mouse#hit-protection\":{\"rolls\":[3]},\"mausritter:body:mouse#pips\":{\"rolls\":[4]},\"mausritter:body:mouse#background\":{\"rolls\":[1,2],\"options\":[\"kitchen-forager\"]}},\"entries\":[{\"id\":\"mausritter:body:mouse\"}]}"},"complete":{"id":"<nib>"}}
size 1280 800
goto /characters/<nib>
see h1 "Nib Thimble"
see region "Attributes"
text region "Hit protection" /Current\s*3/
above h1 "Nib Thimble" region "Attributes"
gone progressbar "Experience"
gone button "Level up"
gone region "State"
fill spinbutton "Amount" "2"
click button ="Damage"
text region "Hit protection" /Current\s*1/
settle
shot mouse
axe main
size 390 844
above region "Attributes" region "Hit protection"
fits region "Hit protection"
shot mouse-phone
size 1280 800
```

## Gotchas

- The card stays where it was chosen only until hit points cross 0. The journey reads the region by the name of the section that is shown.
- The number of a die is random. The journey accepts every result of one `d8` and the value `grit` added.
- `touch on` lasts until `touch off` or the end of the drive.
- Not driven: the side panel, the tracker of a running fight, which changes the same hit points, and a rule system whose head leaves the name or places out.
- The sheet of a rule system without a header is driven by `play-character`.
