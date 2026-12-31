# Gain levels in two callings and rest with both dice

In a rule system with levels in several callings, the player chooses at each level-up which one rises. What a calling gives follows its own
level, and a rest spends the dice of each calling on their own.

## Sub-features

- `levels-first` counts every level without a choice for the first calling.
- `levels-second` begins another calling at its first level, with less than the first one gives and with what the rule system gives instead.
- `levels-own` opens the path of a calling at its own third level, not at the third level of the character.
- `levels-switch` takes back the choices of a calling when another one rises in the same level-up.
- `levels-once` keeps a calling that rises again only once.
- `levels-full` gives folk and upbringing the level of the character.
- `levels-knack` offers the choices of a knack at the levels of the character, also when a calling gave the knack and another one rises.
- `rest-kinds` asks for the dice of each kind on its own, names each kind with its rolls and can be undone.

## How to get to it (user POV)

- The page of a finished character: `Level up`, and the button of the rest.
- Command bar on the page of a character: `Level up`, and every rest by its name.

## Driving it with verify.ts

Preconditions: none. The journey installs the invented rule system `twin-trades`, whose callings are trades.

- **A smith of level 1.** Both skills and the kit come with the first trade.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/twin-trades
answer /"status": "(imported|unchanged)"/
```

```steps player
signin
click in navigation "Areas" link "My characters"
click button "Create character"
click in dialog "New character" combobox /Rule system/
click option "Twin Trades (fixture)"
click in dialog "New character" button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Tarn Ember"
click button "Next"
see h2 "Folk"
click radio "Hillfolk"
see region "Hillfolk"
click button "Next"
see h2 "Upbringing"
click radio "Mill child"
see region "Mill child"
click button "Next"
see h2 "Trade"
click radio "Smith"
see region "Smith"
click button "Next"
see h2 "Choices"
click radio /^Roll of tongs/
click radio /^Hinges/
click button "Next"
see h2 "Review"
click button "Finish"
see h1 "Tarn Ember"
text region "Trades" /Hammering[\s\S]*Appraising/
graphql { myCharacters { id name } }
keep tarn myCharacters "Tarn Ember" id
```

- **A second trade at level 2.** It asks for a craft and a lesson, not for a kit, and gives one skill only.

```steps player
click button "Level up"
see h1 "Level up"
click radio /^Scout/
click button ="Next"
see h2 "New choices"
see radio /^Snares/
see radio /stars/
gone radio /^Coil of rope/
gone radio /^Hinges/
click radio /^Snares/
click radio /stars/
shot second-trade
click button "Next"
see h2 "Review"
click button "Finish"
see h1 "Tarn Ember"
text region "Who you are" "Smith 1 / Scout 1"
text region "Trades" "Tracking"
gone in region "Trades" text "Climbing"
```

- **Level 3 is level 2 of the smith,** so no path opens. The knack of the upbringing counts the level of the character.

```steps player
click button "Level up"
see h1 "Level up"
click radio /^Smith/
click button ="Next"
see h2 "Review"
gone button /^New choices/
click button "Finish"
see h1 "Tarn Ember"
text region "Who you are" "Smith 2 / Scout 1"
text region "Features" "Fine work"
```

- **The path opens at level 3 of the smith,** and goes when the scout rises instead.

```steps player
click button "Level up"
see h1 "Level up"
click radio /^Smith/
click button ="Next"
see h2 "New choices"
click radio /^Bladewright/
checked radio /^Bladewright/
gone radio /^Marsh eye/
click in list "Steps" button /Trade/
see h2 "Trade"
click radio /^Scout/
gone in list "Steps" button /New choices/
click radio /^Smith/
click button ="Next"
see h2 "New choices"
unchecked radio /^Bladewright/
click radio /^Bladewright/
axe main
shot path
click button "Next"
see h2 "Review"
click button "Finish"
see h1 "Tarn Ember"
text region "Who you are" "Smith 3 / Scout 1"
text region "Features" "Keen edge"
graphql query($id: ID!) { character(id: $id) { state } } variables {"id":"<tarn>"}
answer /"id\W+twin-trades:trade:smith/
lacks /"id\W[^\]]*trade:smith[^\]]*trade:smith/
shot sheet
```

- **A rest with both dice.** Each kind has a field of its own, on a phone below each other.

```steps player
fill in region "Vigor" spinbutton "Amount" "9"
click in region "Vigor" button "Damage"
click button ="Pause"
see dialog "Pause"
description spinbutton "Trade dice (d8) to spend" "3 left, d8 each"
description spinbutton "Trade dice (d10) to spend" "1 left, d10 each"
axe dialog "Pause"
shot rest
click button "Cancel"
touch on
size 390 844
click button ="Pause"
click button "More: Trade dice (d8)"
click button "More: Trade dice (d8)"
click button "More: Trade dice (d10)"
disabled button "More: Trade dice (d10)"
unscrolled dialog "Pause"
shot rest-phone
click button "Roll and rest"
see text /^Rolled d8: \d+, \d+ · d10: \d+, restored \d+\./
shot rest-rolled
click button /^Undo/
size 1440 900
touch off
settle
click button ="Pause"
description spinbutton "Trade dice (d8) to spend" "3 left, d8 each"
description spinbutton "Trade dice (d10) to spend" "1 left, d10 each"
click button "More: Trade dice (d10)"
click button "Roll and rest"
see text /^Rolled d10: \d+, restored \d+\./
click button ="Pause"
description spinbutton "Trade dice (d8) to spend" "3 left, d8 each"
description spinbutton "Trade dice (d10) to spend" "0 left, d10 each"
disabled spinbutton "Trade dice (d10) to spend"
click button "Cancel"
```

- **German and dark.**

```steps player
goto /settings/appearance
click radio "Dark"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /characters/<tarn>
text region "Wer du bist" "Schmiedekunst 3 / Spähdienst 1"
click button ="Rast"
see dialog "Rast"
see button "Mehr: Handwerkswürfel (W8)"
shot rest-german
click button "Abbrechen"
goto /settings/appearance
click radio "System"
click combobox "Sprache"
click option "English"
see h1 "Settings"
```

- **A knack of the scout follows the character.** At level 6 the scout reaches level 3 and gives the knack with two songs. The third song comes at
  level 7, though the smith rises.

```steps player
goto /characters/<tarn>
click button "Level up"
see h1 "Level up"
click radio /^Scout/
click button ="Next"
see h2 "Review"
click button "Finish"
see h1 "Tarn Ember"
text region "Who you are" "Smith 3 / Scout 2"
click button "Level up"
see h1 "Level up"
click radio /^Scout/
click button ="Next"
see h2 "New choices"
click radio /^Marsh eye/
click radio /^Marching songs/
click in group /^Song/ radio /^Long dust/
click in group /^Another song/ radio /^Two bridges/
gone group /^One more song/
shot knack
click button "Next"
see h2 "Review"
click button "Finish"
see h1 "Tarn Ember"
text region "Who you are" "Smith 3 / Scout 3"
click button "Level up"
see h1 "Level up"
click radio /^Smith/
click button ="Next"
see h2 "New choices"
gone group /^Another song/
click in group /^One more song/ radio /^Lamp oil/
shot knack-third-song
click button "Next"
see h2 "Review"
click button "Finish"
see h1 "Tarn Ember"
text region "Who you are" "Smith 4 / Scout 3"
text region "Features" /Long dust[\s\S]*Two bridges[\s\S]*Lamp oil/
shot songs
```

## Gotchas

- `Finish` waits until the draft is saved. A choice of the level-up is offered only once the trade is chosen.
- Not driven: which entries a rule system lets the player take, because this one has no requirement.
