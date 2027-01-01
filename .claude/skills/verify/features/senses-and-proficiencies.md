# Read the senses and the training of a character

A player sees under the abilities what the character perceives, one value per row with its unit directly after the name, reads the rule of a value where the rule system
has one, also on a switch, on the hit points and on the uses of a resource, and finds the training grouped by kind.

## Sub-features

- `senses-place` shows the sections of the rule system for this place directly below the abilities.
- `senses-rows` shows one value per row, directly after its name in every width, with the unit at the value, in the units of the person.
- `value-rule` explains a value with a rule on hover, focus, click, Enter and Space, in a row and on a card. A value without a rule is plain text.
- `value-name-places` opens the rule from the name of a switch, of the card of the hit points and of a resource. The switch
  and its name never do the work of each other.
- `value-name-entered` opens the rule of a value that only the player enters, before the character has it: a switch that is off and the
  experience, whose name on the sheet is the short `XP`. Both rules come from the compendium, not from the plugin.
- `value-card-edit` changes a value by hand on a card whose name is a link.
- `value-elsewhere` leaves out of the list what a card shows.
- `training-groups` shows one group per kind, leaves out an empty group and what belongs to no group.
- `senses-phone` puts it above the rest with targets for a finger, nothing scrolls sideways.
- `senses-read-only` shows the same on a retired character, with nothing to change.
- All of it in German and English, dark and light.

## How to get to it (user POV)

- `My characters`, then the name of a character whose rule system has such sections. In a campaign: `Characters`, then the name.
- The side panel `Details` shows the same sheet: from a linked name in a text, or from a fighter or a character in a running session.

## Driving it with verify.ts

Preconditions: none. It installs the invented rule system `lantern-guild` and creates two characters of the player.

- **Install the rule system.**

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/lantern-guild
answer /"status": "(imported|unchanged)"/
```

- **Two characters,** one of each path, because their training differs.

```steps player
signin
graphql mutation { startOwnCharacter(input: { ruleSystemId: "lantern-guild" }) { character { id } errors { ... on Error { message } } } }
keep nessa startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<nessa>", stepId: "review", state: $state, name: "Nessa Wick" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"lantern-guild\",\"level\":1,\"values\":{\"nerve\":1,\"wit\":1,\"voice\":1},\"choices\":{},\"entries\":[{\"id\":\"lantern-guild:path:warden\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<nessa>", locale: "en" }) { errors { ... on Error { message } } } }
answer /"errors":\s*null/
graphql mutation { startOwnCharacter(input: { ruleSystemId: "lantern-guild" }) { character { id } errors { ... on Error { message } } } }
keep odo startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<odo>", stepId: "review", state: $state, name: "Odo Pick" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"lantern-guild\",\"level\":1,\"values\":{\"nerve\":1,\"wit\":1,\"voice\":1},\"choices\":{},\"entries\":[{\"id\":\"lantern-guild:path:tinker\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<odo>", locale: "en" }) { errors { ... on Error { message } } } }
answer /"errors":\s*null/
```

- **One value per row, under the abilities.** The unit stands at the value, and what the card shows is not in the list.

```steps player
goto /characters/<nessa>
see h1 "Nessa Wick"
text region "Senses" /Dusk sight\s*60 ft\./
text region "Senses" /Stone sense\s*30 ft\./
text region "Senses" /Passive hearing\s*11/
text region "Senses" /Passive nose\s*10/
gone in region "Senses" text /watchfulness/
above region "Drill" region "Senses"
above region "Senses" region "Training"
aligned in region "Senses" text ="Dusk sight" in region "Senses" text ="60 ft."
aligned in region "Senses" text ="Passive hearing" in region "Senses" text ="11"
beside in region "Senses" button ="Dusk sight" in region "Senses" text ="60 ft." 12
beside in region "Senses" text ="Passive hearing" in region "Senses" text ="11" 12
above in region "Senses" text ="Stone sense" in region "Senses" text ="Passive hearing"
settle
shot wide
axe main
```

- **Groups.** The warden has no tools, so there is no such group, and the oath belongs to none.

```steps player
text list "Arms" /Boathook\s*Lantern staff/
text list "Armour" "Oilcloth coat"
text list "Tongues" "Harbour speech"
gone list "Tools"
gone in region "Training" text "Night oath"
goto /characters/<odo>
see h1 "Odo Pick"
text list "Arms" "Boathook"
text list "Tools" "Pick set"
gone list "Armour"
gone list "Tongues"
gone in region "Senses" text "Dusk sight"
text region "Senses" /Passive hearing\s*11/
shot tinker
```

- **The rule of a value,** with the mouse and the keyboard. A value without a rule is plain text.

```steps player
goto /characters/<nessa>
gone in region "Senses" button ="Stone sense"
gone in region "Senses" button ="Passive hearing"
hover in region "Senses" button ="Dusk sight"
see text /You see in dim light as if it were day/
shot hover
hover h1 "Nessa Wick"
gone text /You see in dim light as if it were day/
focus in region "Senses" button ="Dusk sight"
press "Shift+Tab"
press "Tab"
focused in region "Senses" button ="Dusk sight"
see text /You see in dim light as if it were day/
shot focus
press "Enter"
see in complementary "Tool: Details" h2 "Dusk sight"
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
focus in region "Senses" button ="Dusk sight"
press " "
see in complementary "Tool: Details" h2 "Dusk sight"
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
click in region "Senses" button ="Dusk sight"
text complementary "Tool: Details" "You see in dim light as if it were day"
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
```

- **On a card** the name opens the rule and the rest of the card still changes the value.

```steps player
hover button ="Passive watchfulness"
see text "What you notice without looking for it."
click button ="Passive watchfulness"
see in complementary "Tool: Details" h2 "Watchfulness"
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
click button "Change Passive watchfulness"
fill spinbutton "Passive watchfulness" "17"
click button ="Save"
text region "Gifts" /Passive watchfulness\s*17/
reload
text region "Gifts" /Passive watchfulness\s*17/
gone in region "Senses" text /watchfulness/
```

- **The experience.** Nobody has entered any yet, and its rule opens all the same. Adding some opens nothing.

```steps player
goto /characters/<nessa>
text region "Progress" "0 XP"
click in region "Progress" button ="XP"
see in complementary "Tool: Details" h2 "Watch experience"
text complementary "Tool: Details" "Every quiet night on the walls teaches you something."
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
text region "Progress" "0 XP"
click button "Add experience"
fill spinbutton "Watch experience" "4"
click button ="Add"
text region "Progress" "4 XP"
gone complementary "Tool: Details"
focus in region "Progress" button ="XP"
press "Enter"
see in complementary "Tool: Details" h2 "Watch experience"
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
shot experience
```

- **A switch, the hit points and a resource.** The name of the switch opens the rule and does not toggle, the rest of the card
  toggles and opens nothing. The first button of that name is the name, the last one the switch.

```steps player
goto /characters/<nessa>
click in region "Gifts" first button ="Guiding beacon"
see in complementary "Tool: Details" h2 "Guiding beacon"
unpressed in region "Gifts" last button ="Guiding beacon"
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
click in region "Gifts" last button ="Guiding beacon"
pressed in region "Gifts" last button ="Guiding beacon"
gone complementary "Tool: Details"
focus in region "Gifts" first button ="Guiding beacon"
press "Enter"
see in complementary "Tool: Details" h2 "Guiding beacon"
pressed in region "Gifts" last button ="Guiding beacon"
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
focus in region "Gifts" first button ="Guiding beacon"
press "Tab"
focused in region "Gifts" last button ="Guiding beacon"
press " "
unpressed in region "Gifts" last button ="Guiding beacon"
gone complementary "Tool: Details"
shot switch
click in region "Health" button ="Health"
see in complementary "Tool: Details" h2 "Breath"
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
click in region "Supplies" button ="Lamp oil"
see in complementary "Tool: Details" h2 "Lamp oil"
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
click in region "Supplies" first button ="Storm shutter closed"
pressed in region "Supplies" first button ="Storm shutter closed"
gone complementary "Tool: Details"
click in region "Supplies" last button ="Storm shutter closed"
see in complementary "Tool: Details" h2 "Storm shutter"
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
pressed in region "Supplies" first button ="Storm shutter closed"
shot switch-in-a-list
axe main
```

- **Medium width.**

```steps player
size 900 900
above region "Drill" region "Senses"
aligned in region "Senses" text ="Dusk sight" in region "Senses" text ="60 ft."
beside in region "Senses" button ="Dusk sight" in region "Senses" text ="60 ft." 12
page /characters/<nessa>
shot medium
size 1440 900
```

- **Phone.** The senses stand above the gifts, and a finger hits every name.

```steps player
size 390 844
touch on
page /characters/<nessa>
above region "Drill" region "Senses"
above region "Senses" region "Gifts"
above region "Gifts" region "Training"
tappable in region "Senses" button ="Dusk sight"
beside in region "Senses" button ="Dusk sight" in region "Senses" text ="60 ft." 12
beside in region "Senses" text ="Passive hearing" in region "Senses" text ="11" 12
tappable button ="Passive watchfulness"
tappable in region "Gifts" button ="Wit"
tappable button ="Boathook"
tappable button ="Oilcloth coat"
force-click in region "Gifts" text ="17"
see spinbutton "Passive watchfulness"
press "Escape"
gone spinbutton "Passive watchfulness"
click-top in region "Gifts" text ="17"
see spinbutton "Passive watchfulness"
press "Escape"
gone spinbutton "Passive watchfulness"
scroll region "Senses"
shot phone
scroll region "Training"
shot phone-training
axe main
click in region "Senses" button ="Dusk sight"
see text "You see in dim light as if it were day, up to the range of your sense."
shot phone-rule
press "Escape"
tappable in region "Progress" button ="XP"
tappable in region "Gifts" first button ="Guiding beacon"
tappable in region "Gifts" last button ="Guiding beacon"
tappable in region "Health" button ="Health"
tappable in region "Supplies" button ="Lamp oil"
tappable in region "Supplies" checkbox "Lamp oil: use 1"
click-top in region "Supplies" checkbox "Lamp oil: use 1"
see in region "Supplies" group /^Lamp oil: 2 of 3 left/
gone dialog "Details"
tappable in region "Supplies" first button ="Storm shutter closed"
tappable in region "Supplies" last button ="Storm shutter closed"
click in region "Gifts" first button ="Guiding beacon"
see in dialog "Details" h2 "Guiding beacon"
press "Escape"
gone dialog "Details"
unpressed in region "Gifts" last button ="Guiding beacon"
click in region "Gifts" last button ="Guiding beacon"
pressed in region "Gifts" last button ="Guiding beacon"
gone dialog "Details"
shot phone-switch
click in region "Gifts" last button ="Guiding beacon"
unpressed in region "Gifts" last button ="Guiding beacon"
click in region "Health" button ="Health"
see in dialog "Details" h2 "Breath"
press "Escape"
gone dialog "Details"
touch off
size 1440 900
```

- **German and dark,** with the metric units that come with the language, then English with metric and imperial units.

```steps player
goto /settings/appearance
click radio "Dark"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /characters/<nessa>
text region "Sinne" /Dämmersicht\s*18 m/
text region "Sinne" /Steingespür\s*9 m/
text region "Sinne" /Passives Gehör\s*11/
text list "Waffen" /Bootshaken\s*Laternenstab/
text region "Fortschritt" "4 EP"
click in region "Fortschritt" button ="EP"
see in complementary "Werkzeug: Details" h2 "Wacherfahrung"
click in complementary "Werkzeug: Details" button "Schließen"
gone complementary "Werkzeug: Details"
click in region "Gaben" first button ="Leitfeuer"
see in complementary "Werkzeug: Details" h2 "Leitfeuer"
click in complementary "Werkzeug: Details" button "Schließen"
gone complementary "Werkzeug: Details"
unpressed in region "Gaben" last button ="Leitfeuer"
hover in region "Sinne" button ="Dämmersicht"
see text /Du siehst im Zwielicht wie am Tag/
shot german-dark
hover h1 "Nessa Wick"
axe main
size 900 900
goto /characters/<nessa>
see region "Sinne"
settle
shot german-dark-medium
size 390 844
goto /characters/<nessa>
scroll region "Sinne"
shot german-dark-phone
size 1440 900
goto /settings/appearance
click radio "Hell"
click combobox "Sprache"
click option "English"
see h1 "Settings"
click radio "Metric"
settle
goto /characters/<nessa>
text region "Senses" /Dusk sight\s*18 m/
goto /settings/appearance
click radio "Imperial"
settle
goto /characters/<nessa>
text region "Senses" /Dusk sight\s*60 ft\./
```

- **Read only.** A retired character shows the same, the rule still opens, and nothing changes a value.

```steps player
click button "Actions for Nessa Wick"
press "ArrowDown"
press "ArrowRight"
see menuitemradio "Retired"
settle
press "End"
press "Enter"
gone menuitem "Status"
gone button "Change Passive watchfulness"
text region "Senses" /Dusk sight\s*60 ft\./
click in region "Senses" button ="Dusk sight"
see in complementary "Tool: Details" h2 "Dusk sight"
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
shot read-only
axe main
```

## Gotchas

- The hover card stays while the mouse is over it, so a step moves the mouse to the heading before it expects the card to be gone.
- `page` looks for the English navigation, so it runs only before the switch to German.
- On a card the whole card changes the value, only the name opens the rule.
- The switch and the experience are not among the calculated values, and their rules are only in the compendium. A rule in the plugin itself
  would be found without loading it, so leave these two there.
- The card of the hit points shows the name only in its heading, so the heading `Health` opens the rule of `Breath`.
- A section without number cards shows a switch as a chip with `On` or `Off`, and its name with the rule beside it.
- An entry of a closed book comes without tags, so it is in no group by tag. A group by type keeps it.
- Not driven: a rule of a closed book, which needs a book, the side panel of a fighter, and the Studio.
- The printed sheet of this rule system is not driven. `print-character` prints a sheet with a layout of its own.
