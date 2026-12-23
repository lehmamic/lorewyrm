# Play a character and level up

A player plays from the sheet: hit points, resources, conditions and items are kept, and the character gains a level.

## Sub-features

- `play-hit-points` takes damage and heals.
- `play-resources` uses up a feature such as `Second Wind`.
- `play-conditions` adds a condition.
- `play-inventory` equips and adds items. Armor changes the armor class.
- `play-rest` restores everything and can be undone.
- `level-up` walks through hit points and new features.
- `character-status` retires a character, with undo.
- `play-private` keeps the sheet from other people.

## How to get to it (user POV)

- `My characters`, then the name. In a campaign: `Characters`, then the name.
- Command bar: `Open character`, and on the sheet `Level up`, `Short rest` and `Long rest`.
- The tracker of a running fight changes the same hit points and conditions.
- Status: `Actions for <name>`, then `Status`.

## Driving it with verify.ts

Preconditions: `create-character` has passed on this launch. `Bruna Wick` is level 1 and unhurt.

- **Play.** Damage, a used resource, a condition, armor off and on, and a new item survive a reload.

```steps player
signin
click in navigation "Areas" link "My characters"
click link ="Bruna Wick"
see h1 "Bruna Wick"
fill spinbutton "Amount" "4"
click button ="Damage"
text region "Hit Points" /9\s*\/\s*13/
click checkbox "Second Wind: use 1"
see group /^Second Wind: 1 of 2 left/
click button "Add a condition"
click option "Poisoned"
text region "Conditions" "Poisoned"
click tab "Inventory"
click switch "Equip Chain Mail"
text region "Overview" /Armor Class\s*11/
click switch "Equip Chain Mail"
text region "Overview" /Armor Class\s*17/
click button "Add an item"
type "Wax Seal"
click option /Wax Seal/
see button "Remove Wax Seal"
settle
reload
see h1 "Bruna Wick"
text region "Hit Points" /9\s*\/\s*13/
text region "Conditions" "Poisoned"
see button "Remove Wax Seal"
shot played
```

- **Gain a level.** 13 hit points become 22: 6 on average, 2 for constitution and 1 for the dwarf. The damage stays. The API has the same.

```steps player
click button "Level up"
see h1 "Level up"
click radio /^Average/
click button ="Next"
see h2 ="Features"
text region "What you gain" "Action Surge"
click button ="Next"
see h2 "Review"
click button "Finish"
see h1 "Bruna Wick"
see text ="Level 2"
text region "Hit Points" /18\s*\/\s*22/
click button "Long rest"
text region "Hit Points" /22\s*\/\s*22/
click button "Undo"
text region "Hit Points" /18\s*\/\s*22/
gone button "Undo"
click button "Actions for Bruna Wick"
press "ArrowDown"
press "ArrowRight"
see menuitemradio "Retired"
settle
press "End"
press "Enter"
gone menuitem "Status"
gone button "Level up"
click button "Undo"
see button "Level up"
settle
reload
see text ="Level 2"
text region "Hit Points" /18\s*\/\s*22/
shot level-2
graphql { myCharacters { id name status play } }
answer "Wax Seal"
answer "\"status\": \"ACTIVE\""
answer /hitPoints\\":\s*4/
keep bruna myCharacters "Bruna Wick" id
mcp list_my_characters
answer /"level":\s*2/
keep brunaPlain "Bruna Wick" id
```

- **Not visible to others.** The admin is no owner and shares no campaign with the character.

```steps admin
signin
goto /characters/<bruna>
see h1 "Not found"
refused /[Nn]ot found/ mcp get_character {"characterId":"<brunaPlain>"}
```

## Gotchas

- GraphQL has no level of a character, only MCP. `play` is JSON inside a string, so its quotes are escaped in the answer.
- The menu `Status` closes when the pointer jumps to it. The journey chooses with the keyboard. While a menu is open, the page behind it has no roles, so `gone` proves nothing.
- `Damage` with an empty `Amount` only moves the focus.
- The sheet changes before it is saved: `settle` before `reload`.
- `Short rest` and rolling hit points in the level up use dice. The journey takes the average.
