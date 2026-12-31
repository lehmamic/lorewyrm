# Carry items on the character sheet

The inventory of the character sheet is a table. What can be equipped stands one by one, so that one of two equal coats can be worn, and everything
else keeps one row with a quantity. A search and a filter keep a long list usable. A rule system can offer a state per item, such as a bond, which
is switched in a group of its own.

## Sub-features

- `item-table` shows active, name with kind, weight, quantity, price and notes of the items, below the coins and the carried weight.
- `item-copies` gives every equippable copy a row with its own switch and remove button, and no row changes its place.
- `item-slot` takes the former item of a slot off, also a copy of the same entry. Items without a slot can be equipped as often as one likes.
- `item-shared` shows the copies that are not equipped in one row with a quantity, from five copies on.
- `item-add-groups` offers the items under the groups of the rule system with their weight, price and notes, and finds them by group name.
- `item-adding` raises the quantity of what cannot be equipped and gives another row, not equipped, for what can.
- `item-search` searches name and kind and filters the groups, also by the state of an item, both in the address.
- `item-undo` removes one row, or the shared row with its quantity, and brings exactly that back.
- `item-print` names every item with the right number.
- `item-order` gives every item of a group a handle that moves it by dragging, with the arrow keys or through a menu, announces the new place and
  keeps the order for every device. A search hides the handles.
- `item-order-target` shows during a drag the old place pale, a tag with name and number of pieces at the pointer and a line where the item would go.
  No line where it would stay. After every move the new place is highlighted for a moment. Escape cancels.
- `item-units` joins equal items by a bracket at the handle with a fine dashed line between them.
- `item-notes` clamps notes to two lines with "More" and "Less" only when something is hidden. Equal items show their notes on the first visible one,
  marks stay on every one.
- `item-unpack` replaces one pack by its parts, adds to what is carried already and takes it back with undo.
- `item-state` switches a state of an item, counts the taken places, says why it cannot be switched on and marks the copy in the table.
- `item-state-limits` keeps a state whose place or lock was lost and says so; the server and MCP know the same.

## How to get to it (user POV)

- The page of a character, the section of the inventory. In the invented rule system `cinder-watch` it is the field `Belongings` in the tab `Kit`.
- `Actions for <name>`, then `Print character sheet`.
- An agent over MCP: `get_character_play`, `add_character_item`, `change_character_item`, `remove_character_item`.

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
style switch ="Equip Brass cap, 2 of 2" background-color "rgb(100, 116, 139)"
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

- **Offered in groups.** The list of items has the headings and the order of the rule system, and the search knows the name of a group.

```steps player
click button "Add an item"
see group "Coat"
see option /^Oilskin coat.*8 cr/
above option /^Oilskin coat/ option /^Soot coat/
above group "Coat" group "Cap"
type "Ironwork"
see option /^Iron wedge/
gone option /^Tar rope/
shot add-item-groups
fill combobox "Search items" "coat"
above option /^Oilskin coat/ option /^Soot coat/
fill combobox "Search items" ""
above option /^Oilskin coat/ option /^Soot coat/
above group "Coat" group "Cap"
press "Escape"
focused button "Add an item"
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
click in radiogroup "Filter items" radio "All"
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
tappable in radiogroup "Filter items" radio "All"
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

- **A state per item** (`cinder-watch` calls it a bond). A warden of its own gets four items of which the fire hook drill opens the horn, while the
  key needs a bond to the ring. No group before an item offers it, then `0 of 2`.

```steps player
graphql mutation { startOwnCharacter(input: { ruleSystemId: "cinder-watch" }) { character { id } errors { ... on Error { message } } } }
keep nell startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<nell>", stepId: "review", state: $state, name: "Nell Ashby" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"cinder-watch\",\"level\":1,\"values\":{\"might\":2,\"quickness\":1},\"choices\":{\"cinder-watch:calling:warden#drills\":{\"entries\":[\"cinder-watch:tool:fire-hook\",\"cinder-watch:tool:sling\"]},\"create#watchword\":{\"options\":[\"steady\"]},\"create#home\":{\"options\":[\"tower\"]}},\"entries\":[{\"id\":\"cinder-watch:calling:warden\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<nell>" }) { errors { ... on Error { message } } } }
goto /characters/<nell>?tab=kit
see h1 "Nell Ashby"
see table "Equipment"
gone heading "Bonds"
gone radio "Bonds"
click button "Add an item"
type "Ember ring"
click option "Ember ring"
see heading "Bonds"
click button "Add an item"
type "Ember ring"
click option "Ember ring"
see switch ="Bonded: Ember ring, 2 of 2"
click button "Add an item"
type "Watch horn"
click option "Watch horn"
click button "Add an item"
type "Ash lantern"
click option "Ash lantern"
click button "Add an item"
type "Ember key"
click option "Ember key"
see switch ="Bonded: Ember key"
text region "Bonds" /0 of 2/
text region "Bonds" "A new bond takes a night's rest."
above region "Bonds" region "Other possessions"
disabled switch ="Bonded: Ember key"
text region "Bonds" /Needs the drilled Long saw or a bond to the Ember ring\./
settle
refused "bond to the Ember ring" graphql mutation($patch: String!) { changeCharacterPlay(input: { id: "<nell>", patch: $patch }) { errors { ... on Error { message } } } } variables {"patch":"{\"inventory\":{\"gear-ember-key-1\":{\"states\":{\"bonded\":true}}}}"}
mcp list_my_characters
keep nellPlain "Nell Ashby" id
mcp get_character {"characterId":"<nellPlain>"}
answer /stateLocks/
```

- **Bonding** one ring by keyboard keeps the focus, opens the key and refuses the second ring. Worn and bonded, the ring adds to `Guard`.

```steps player
text region "Abilities" /Guard\s*12/
focus switch ="Bonded: Ember ring, 1 of 2"
press " "
checked switch ="Bonded: Ember ring, 1 of 2"
focused switch ="Bonded: Ember ring, 1 of 2"
text region "Bonds" /1 of 2/
text region "Bonds" "Bonded, but not equipped"
disabled switch ="Bonded: Ember ring, 2 of 2"
text region "Bonds" "You cannot bond with two of the same thing."
focus switch ="Bonded: Ember key"
focused switch ="Bonded: Ember key"
text region "Abilities" /Guard\s*12/
click switch ="Equip Ember ring, 1 of 2"
text region "Abilities" /Guard\s*13/
gone text "Bonded, but not equipped"
text row /Ember ring[\s\S]*Bonded/ /Ember ring/
settle
refused "two of the same thing" graphql mutation($patch: String!) { changeCharacterPlay(input: { id: "<nell>", patch: $patch }) { errors { ... on Error { message } } } } variables {"patch":"{\"inventory\":{\"wear-ember-ring-2\":{\"entry\":\"cinder-watch:wear:ember-ring\",\"quantity\":1,\"states\":{\"bonded\":true}}}}"}
click switch ="Bonded: Watch horn"
checked switch ="Bonded: Watch horn"
text region "Bonds" /2 of 2/
disabled switch ="Bonded: Ash lantern"
disabled switch ="Bonded: Ember key"
text region "Bonds" "All your bonds are taken."
shot bonds-taken
settle
refused "All your bonds are taken" graphql mutation($patch: String!) { changeCharacterPlay(input: { id: "<nell>", patch: $patch }) { errors { ... on Error { message } } } } variables {"patch":"{\"inventory\":{\"supply-ash-lantern-1\":{\"states\":{\"bonded\":true}}}}"}
reload
checked switch ="Bonded: Ember ring, 1 of 2"
checked switch ="Bonded: Watch horn"
text region "Abilities" /Guard\s*13/
graphql { character(id: "<nell>") { play } }
answer /states/
lacks "stateLocks"
mcp get_character {"characterId":"<nellPlain>"}
answer /bonded/
```

- **Removing** a bonded ring and undo brings ring and bond back.

```steps player
click button "Remove Ember ring, 1 of 2"
unchecked switch ="Bonded: Ember ring"
text region "Bonds" /1 of 2/
click button "Undo"
checked switch ="Bonded: Ember ring, 1 of 2"
text region "Bonds" /2 of 2/
settle
```

- **A lower maximum** removes nothing: both stay on with a hint. Switched off, the horn cannot come back.

```steps player
graphql mutation($patch: String!) { changeCharacterPlay(input: { id: "<nell>", patch: $patch }) { errors { ... on Error { message } } } } variables {"patch":"{\"overrides\":{\"bonds.max\":1}}"}
reload
text region "Bonds" /2 of 1/
checked switch ="Bonded: Ember ring, 1 of 2"
checked switch ="Bonded: Watch horn"
focus switch ="Bonded: Watch horn"
focused switch ="Bonded: Watch horn"
text region "Bonds" "All your bonds are taken."
shot over-the-limit
click switch ="Bonded: Watch horn"
unchecked switch ="Bonded: Watch horn"
disabled switch ="Bonded: Watch horn"
text region "Bonds" /1 of 1/
settle
graphql mutation($patch: String!) { changeCharacterPlay(input: { id: "<nell>", patch: $patch }) { errors { ... on Error { message } } } } variables {"patch":"{\"overrides\":{\"bonds.max\":null}}"}
reload
focus switch ="Bonded: Watch horn"
focused switch ="Bonded: Watch horn"
```

- **Filter and search** of the group, both in the address.

```steps player
click radio "Bonds"
url "items=state"
gone table "Equipment"
see switch ="Bonded: Watch horn"
fill searchbox "Search items" "lantern"
url "itemSearch=lantern"
see switch ="Bonded: Ash lantern"
gone switch ="Bonded: Watch horn"
reload
checked radio "Bonds"
see switch ="Bonded: Ash lantern"
fill searchbox "Search items" "nothing like this"
text region "Bonds" "No item matches the search."
fill searchbox "Search items" ""
click in radiogroup "Filter items" radio "All"
see table "Equipment"
```

- **Every width** of the group, with a target for a finger.

```steps player
scroll region "Bonds"
shot bonds-1440
size 768 900
settle
unscrolled main
shot bonds-768
size 390 844
touch on
settle
unscrolled main
tappable switch ="Bonded: Watch horn"
scroll region "Bonds"
shot bonds-390
size 320 700
settle
unscrolled main
scroll region "Bonds"
shot bonds-320
axe main
touch off
size 1440 900
```

- **German and dark**, with the words of the rule system, then back to English and light.

```steps player
goto /settings/appearance
click radio "Dark"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /characters/<nell>?tab=kit
see heading "Bindungen"
text region "Bindungen" /1 von 2/
checked switch ="Verbunden: Glutring, 1 von 2"
disabled switch ="Verbunden: Glutring, 2 von 2"
text region "Bindungen" "Du kannst dich nicht mit zwei gleichen Dingen verbinden."
text region "Bindungen" "Eine neue Bindung braucht eine Nachtruhe."
unscrolled main
axe main
scroll region "Bindungen"
shot bonds-german-dark
size 320 700
settle
unscrolled main
scroll region "Bindungen"
shot bonds-german-320
size 1440 900
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
click radio "Light"
settle
```

- **Print** marks the bonded ring after that it is equipped.

```steps player
goto /characters/<nell>/print
see h1 "Print view"
text region "Belongings" /Ember ring[^\n]*equipped[^\n]*Bonded|more in the digital sheet/
paper 1 A4
shot print-bonds
```

- **An own order.** A warden of its own has six things to carry. The arrow keys on a handle move an item at once, the focus stays, and the new place
  is announced. All copies of an item move together, and nothing covers the handle after a move.

```steps player
graphql mutation { startOwnCharacter(input: { ruleSystemId: "cinder-watch" }) { character { id } errors { ... on Error { message } } } }
keep ivy startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<ivy>", stepId: "review", state: $state, name: "Ivy Ashby" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"cinder-watch\",\"level\":1,\"values\":{\"might\":2,\"quickness\":1},\"choices\":{\"cinder-watch:calling:warden#drills\":{\"entries\":[\"cinder-watch:tool:fire-hook\",\"cinder-watch:tool:sling\"]},\"create#watchword\":{\"options\":[\"steady\"]},\"create#home\":{\"options\":[\"tower\"]}},\"entries\":[{\"id\":\"cinder-watch:calling:warden\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<ivy>" }) { errors { ... on Error { message } } } }
goto /characters/<ivy>?tab=kit
see h1 "Ivy Ashby"
see table "Equipment"
focus button ="Move Tar rope"
press "ArrowUp"
focused button ="Move Tar rope"
see text "Tar rope moved to position 5 of 6"
above button "Remove Tar rope" switch ="Equip Iron wedge, 1 of 2"
settle
hold button ="Move Tar rope" by 0 -900
shot dragging
press "Escape"
drop
gone text "Tar rope moved to position 1 of 6"
drag button ="Move Tar rope" by 0 -900
see text "Tar rope moved to position 1 of 6"
above button "Remove Tar rope" switch ="Equip Brass cap, 1 of 2"
settle
click button ="Move Tar rope"
click menuitem "Move to bottom"
focused button ="Move Tar rope"
above switch ="Equip Iron wedge, 2 of 2" button "Remove Tar rope"
click button ="Move Tar rope"
click menuitem "Move to top"
focused button ="Move Tar rope"
click-top button ="Move Tar rope"
see menuitem "Move to bottom"
press "Escape"
shot own-order
settle
reload
above button "Remove Tar rope" switch ="Equip Brass cap, 1 of 2"
graphql { character(id: "<ivy>") { play } }
answer /inventoryOrder/
fill searchbox "Search items" "rope"
gone button ="Move Tar rope"
gone columnheader "Order"
fill searchbox "Search items" ""
see button ="Move Tar rope"
```

- **Unpacking** a roof kit, which stands last: the tar rope that is carried already is raised, the wick is new and last. Undo takes both back.

```steps player
click button "Add an item"
type "Roof kit"
click option "Roof kit"
see button "Unpack Roof kit"
settle
click button "Unpack Roof kit"
see first text "Unpacked Roof kit"
gone button "Unpack Roof kit"
value spinbutton "Quantity of Tar rope" "5"
value spinbutton "Quantity of Lamp wick" "5"
above button "Remove Tar rope" button "Remove Lamp wick"
shot unpacked
click button "Undo"
see button "Unpack Roof kit"
value spinbutton "Quantity of Tar rope" "3"
gone spinbutton "Quantity of Lamp wick"
settle
reload
see button "Unpack Roof kit"
value spinbutton "Quantity of Tar rope" "3"
size 390 844
touch on
settle
unscrolled main
tappable button ="Move Tar rope"
tappable button "Unpack Roof kit"
hold button ="Move Tar rope" by 0 300
shot dragging-390
drop
drag button ="Move Tar rope" by 0 300
see text /^Tar rope moved to position [2-7] of 7$/
scroll table "Equipment"
shot order-390
size 320 700
settle
unscrolled main
axe main
touch off
size 1440 900
```

## Gotchas

- The ids in the calls to the server (`gear-ember-key-1`) are the ones the app gives new items. Two equal rings are one item with quantity 2, so the
  refusal of a second bond sends another ring.
- Names get `, 1 of 2` only where there are copies, so `="Equip Brass cap"` is the one cap that is left after a removal.
- A weight depends on the measurement system of the person, which follows the language only until they choose one. Other journeys choose one for the
  same person, so this one chooses its own before it looks at a weight.
- Not driven: what a viewer without the right to edit sees, an item of a book that is not open to the viewer, a locked character, an undo after the
  place was taken and the refusals of the plugin API. Their tests are in `@lorewyrm/shared`, the server and `@lorewyrm/plugin-api`.
- The D&D plugin names no details for items yet: `play-character` shows the table with `Active`, `Name` and `Quantity` only.
