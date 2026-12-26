# Carry items on the character sheet

The inventory of the character sheet is a table. What can be equipped stands one by one, so that one of two equal coats can be worn, and everything
else keeps one row with a quantity. A search and a filter keep a long list usable.

## Sub-features

- `item-table` shows active, name with kind, weight, quantity, price and notes of the items, below the coins and the carried weight.
- `item-copies` gives every equippable copy a row with its own switch and remove button, and no row changes its place.
- `item-slot` takes the former item of a slot off, also a copy of the same entry. Items without a slot can be equipped as often as one likes.
- `item-shared` shows the copies that are not equipped in one row with a quantity, from five copies on.
- `item-adding` raises the quantity of what cannot be equipped and gives another row, not equipped, for what can.
- `item-search` searches name and kind and filters the two groups, both in the address.
- `item-undo` removes one row, or the shared row with its quantity, and brings exactly that back.
- `item-print` names every item with the right number.

## How to get to it (user POV)

- The page of a character, the section of the inventory. In the invented rule system `cinder-watch` it is the field `Belongings` in the tab `Kit`.
- `Actions for <name>`, then `Print character sheet`.

## Driving it with verify.ts

Preconditions: none. It installs the invented rule system `cinder-watch` and creates a character of its own.

- **Install** the rule system and create a warden, who starts with the equipment of the watch.

```steps admin
signin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/cinder-watch
answer /"status": "(imported|updated|unchanged)"/
```

```steps player
signin
graphql mutation { startOwnCharacter(input: { ruleSystemId: "cinder-watch" }) { character { id } errors { ... on Error { message } } } }
keep hob startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<hob>", stepId: "review", state: $state, name: "Hob Ashby" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"cinder-watch\",\"level\":1,\"values\":{\"might\":2,\"quickness\":1},\"choices\":{\"cinder-watch:calling:warden#drills\":{\"entries\":[\"cinder-watch:tool:fire-hook\",\"cinder-watch:tool:sling\"]},\"create#watchword\":{\"options\":[\"steady\"]},\"create#home\":{\"options\":[\"tower\"]}},\"entries\":[{\"id\":\"cinder-watch:calling:warden\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<hob>" }) { errors { ... on Error { message } } } }
```

- **The table** under the coins, in imperial units: every column, the kind below the name, the carried weight with the capacity. Opening the sheet
  writes nothing.

```steps player
goto /settings/appearance
click radio "Imperial"
settle
goto /characters/<hob>
see h1 "Hob Ashby"
click tab "Kit"
see table "Equipment"
see text "Carried weight: 28 lb. of 60 lb."
above region "Coins" table "Equipment"
see in table "Equipment" columnheader "Active"
see in table "Equipment" columnheader "Weight"
see in table "Equipment" columnheader "Quantity"
see in table "Equipment" columnheader "Price"
see in table "Equipment" columnheader "Notes"
text row /Soot coat/ /Soot coat\s*Coat[\s\S]*6 lb\.[\s\S]*12 cr[\s\S]*Cover: \+2[\s\S]*Singed/
text row /Tar rope/ /9 lb\.[\s\S]*2 cr/
gone switch "Equip Tar rope"
gone heading "Nothing here yet."
unscrolled main
axe main
scroll table "Equipment"
shot table
reload
see table "Equipment"
settle
graphql { character(id: "<hob>") { play } }
lacks "inventory"
```

- **Two copies** of one cap, of which the slot takes one. Equipping the other moves no row and keeps the focus, by keyboard too.

```steps player
checked switch ="Equip Brass cap, 1 of 2"
unchecked switch ="Equip Brass cap, 2 of 2"
focus switch ="Equip Brass cap, 2 of 2"
place second-cap switch ="Equip Brass cap, 2 of 2"
press " "
checked switch ="Equip Brass cap, 2 of 2"
unchecked switch ="Equip Brass cap, 1 of 2"
focused switch ="Equip Brass cap, 2 of 2"
unmoved second-cap switch ="Equip Brass cap, 2 of 2"
settle
reload
checked switch ="Equip Brass cap, 2 of 2"
unchecked switch ="Equip Brass cap, 1 of 2"
graphql { character(id: "<hob>") { play } }
answer /inventory/
```

- **Removing the first copy** leaves the other one at the top of the list, and undo brings it back.

```steps player
click button "Remove Brass cap, 1 of 2"
checked switch ="Equip Brass cap"
above switch ="Equip Brass cap" switch ="Equip Oilskin coat"
click button "Undo"
checked switch ="Equip Brass cap, 2 of 2"
unchecked switch ="Equip Brass cap, 1 of 2"
```

- **The slot between two entries:** the worn coat counts for `Guard`, the other one comes off without a question.

```steps player
click switch ="Equip Soot coat"
checked switch ="Equip Soot coat"
text region "Abilities" /Guard\s*14/
click switch ="Equip Oilskin coat"
checked switch ="Equip Oilskin coat"
unchecked switch ="Equip Soot coat"
text region "Abilities" /Guard\s*13/
settle
reload
checked switch ="Equip Oilskin coat"
text region "Abilities" /Guard\s*13/
```

- **No slot:** both bells can be equipped, and the actions name the bell once.

```steps player
click switch ="Equip Hand bell, 1 of 2"
click switch ="Equip Hand bell, 2 of 2"
checked switch ="Equip Hand bell, 1 of 2"
checked switch ="Equip Hand bell, 2 of 2"
settle
click tab "Deeds"
see listitem "Hand bell"
shot one-action-of-two-bells
click tab "Kit"
```

- **Adding again.** What cannot be equipped raises its quantity, what can gets another row that is not equipped.

```steps player
value spinbutton "Quantity of Tar rope" "3"
click button "Add an item"
type "Tar rope"
click option "Tar rope"
value spinbutton "Quantity of Tar rope" "4"
text row /Tar rope/ "12 lb."
click button "Add an item"
type "Oilskin"
click option "Oilskin coat"
checked switch ="Equip Oilskin coat, 1 of 2"
unchecked switch ="Equip Oilskin coat, 2 of 2"
```

- **Six copies.** The equipped one stands alone, the others share a row. Equipping there gives that one a row of its own, taking it off puts it
  back. With four copies all stand one by one, with five they share a row again.

```steps player
checked switch ="Equip Iron wedge, 1 of 2"
value spinbutton "Quantity of Iron wedge, 2 of 2" "5"
click switch ="Equip Iron wedge, 2 of 2"
checked switch ="Equip Iron wedge, 2 of 3"
value spinbutton "Quantity of Iron wedge, 3 of 3" "4"
shot six-copies
click switch ="Equip Iron wedge, 2 of 3"
value spinbutton "Quantity of Iron wedge, 2 of 2" "5"
focused switch ="Equip Iron wedge, 2 of 2"
click button "One Iron wedge, 2 of 2 less"
click button "One Iron wedge, 2 of 2 less"
unchecked switch ="Equip Iron wedge, 4 of 4"
gone spinbutton /^Quantity of Iron wedge/
click button "Add an item"
type "Iron wedge"
click option "Iron wedge"
value spinbutton "Quantity of Iron wedge, 2 of 2" "4"
settle
reload
checked switch ="Equip Iron wedge, 1 of 2"
value spinbutton "Quantity of Iron wedge, 2 of 2" "4"
```

- **Typing a quantity that splits the shared row** and clicking into another field: the focus stays where the user went. With Enter it moves on to
  a row that is left.

```steps player
click button "One Iron wedge, 2 of 2 more"
click button "One Iron wedge, 2 of 2 more"
fill spinbutton "Quantity of Iron wedge, 2 of 2" "3"
click textbox "Name of your own item"
unchecked switch ="Equip Iron wedge, 4 of 4"
settle
focused textbox "Name of your own item"
click button "Add an item"
type "Iron wedge"
click option "Iron wedge"
focused button "Add an item"
fill spinbutton "Quantity of Iron wedge, 2 of 2" "3"
press "Enter"
unchecked switch ="Equip Iron wedge, 4 of 4"
focused switch ="Equip Iron wedge, 2 of 4"
click button "Add an item"
type "Iron wedge"
click option "Iron wedge"
value spinbutton "Quantity of Iron wedge, 2 of 2" "4"
settle
```

- **Removing with undo:** one copy of two, then the shared row with its whole quantity.

```steps player
click button "Remove Hand bell, 1 of 2"
see first text "Removed Hand bell, 1 of 2"
checked switch ="Equip Hand bell"
click button "Undo"
checked switch ="Equip Hand bell, 1 of 2"
checked switch ="Equip Hand bell, 2 of 2"
click button "Remove Iron wedge, 2 of 2"
checked switch ="Equip Iron wedge"
click button "Undo"
value spinbutton "Quantity of Iron wedge, 2 of 2" "4"
settle
reload
value spinbutton "Quantity of Iron wedge, 2 of 2" "4"
checked switch ="Equip Hand bell, 2 of 2"
```

- **Search and filter** over name and kind, both in the address. Nothing found is said, and an own item goes into the other group.

```steps player
fill textbox "Name of your own item" "Chalkbundleforthenorthstairandeveryotherstairofthewholewatchtower"
click button "Add your own item"
see table "Other possessions"
fill searchbox "Search items" "signal"
url "itemSearch=signal"
see switch ="Equip Hand bell, 1 of 2"
gone button "Remove Tar rope"
gone table "Other possessions"
text region "Other possessions" "No item matches the search."
reload
value searchbox "Search items" "signal"
see switch ="Equip Hand bell, 1 of 2"
gone button "Remove Tar rope"
click radio "Other possessions"
url "items=other"
url "itemSearch=signal"
gone table "Equipment"
see text "No item matches the search."
shot nothing-found
reload
checked radio "Other possessions"
value searchbox "Search items" "signal"
fill searchbox "Search items" "chalk"
see table "Other possessions"
click radio "Equipment"
url "items=equipment"
gone table "Other possessions"
see text "No item matches the search."
click radio "All"
fill searchbox "Search items" ""
see table "Equipment"
see table "Other possessions"
```

- **Every width**, without sideways scrolling also with the very long name, with targets for a finger, and by the rules of accessibility.

```steps player
size 768 900
settle
unscrolled main
scroll table "Equipment"
shot items-768
size 390 844
touch on
settle
unscrolled main
tappable switch ="Equip Soot coat"
tappable switch ="Equip Hand bell, 1 of 2"
tappable button "Remove Soot coat"
tappable radio "All"
tappable button "One Tar rope more"
see in table "Equipment" columnheader "Price"
scroll table "Equipment"
shot items-390
size 320 700
settle
unscrolled main
scroll table "Other possessions"
shot items-320
axe main
touch off
size 1440 900
```

- **German and dark**, with weights in the metric units that the reader chose and the prices as the rule system names them. Then back to English,
  light and imperial units.

```steps player
goto /settings/appearance
click radio "Dark"
click radio "Metric"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /characters/<hob>?tab=kit
see table "Ausrüstung"
see table "Weiterer Besitz"
see text /Getragenes Gewicht: [\d,]+ kg von [\d,]+ kg/
see switch ="Russmantel ausrüsten"
see switch ="Messinghaube, 2 von 2 ausrüsten"
see button "Russmantel entfernen"
see searchbox "Gegenstände suchen"
see in table "Ausrüstung" columnheader "Hinweise"
text row /Russmantel/ /Mantel[\s\S]*kg[\s\S]*12 Kr[\s\S]*Deckung: \+2[\s\S]*Angesengt/
unscrolled main
axe main
scroll table "Ausrüstung"
shot items-german-dark
size 768 900
settle
unscrolled main
shot items-german-768
size 320 700
settle
unscrolled main
scroll table "Ausrüstung"
shot items-german-320
size 1440 900
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
click radio "Light"
click radio "Imperial"
settle
```

- **Print** names every item with its number.

```steps player
goto /characters/<hob>/print
see h1 "Print view"
text region "Belongings" /Brass cap/
text region "Belongings" /Iron wedge ×4|more in the digital sheet/
paper 1 A4
shot print
```

## Gotchas

- Names get `, 1 of 2` only where there are copies, so `="Equip Brass cap"` is the one cap that is left after a removal.
- A weight depends on the measurement system of the person, which follows the language only until they choose one. Other journeys choose one for the
  same person, so this one chooses its own before it looks at a weight.
- Not driven: what a viewer without the right to edit sees, an item of a book that is not open to the viewer, a locked character and the refusals
  of the plugin API. Their tests are in `@lorewyrm/shared`, the server and `@lorewyrm/plugin-api`.
- The D&D plugin names no details for items yet: `play-character` shows the table with `Active`, `Name` and `Quantity` only.
