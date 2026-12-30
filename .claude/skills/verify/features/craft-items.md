# Craft items on the character sheet

A player crafts an item from the inventory of the character sheet. They see what it takes, pay the material, add the days one by one with or
without helpers and find the item in the inventory when it is done. The game master of a campaign can change cost and time. Only a rule system that
offers crafting shows any of this.

## Sub-features

- `craft-ask` chooses an item and says whether it can be made, what is missing, what it costs and how long it takes.
- `craft-start` pays the material from the coins of the character, with change, and lists the work with its progress. Undo gives the money back.
- `craft-several` keeps several works, also two of the same item.
- `craft-days` counts one day at a time, faster with helpers, and takes a day back with undo.
- `craft-finish` puts the pieces into the inventory with the last day, and undo brings the work back.
- `craft-cancel` removes a work. Before the first day the cost comes back, afterwards the material is used up. Both with undo, without a question.
- `craft-terms` lets the game master change cost and time. A player in a campaign cannot.
- `craft-filter` has a group of its own, which the filter and the search of the inventory find, both in the address.
- `craft-absent` shows nothing in a rule system without crafting.

## How to get to it (user POV)

- The page of a character, the section of the inventory, the last group `Crafting`. In the invented rule system `cinder-watch` the inventory is the
  field `Belongings` in the tab `Kit`.
- `Craft an item` opens the choice. `Add a day`, the number of helpers, `Change cost and time` and `Cancel crafting` stand on each work.

## Driving it with verify.ts

Preconditions: none. It installs the invented rule systems `cinder-watch` and `drift-caravan`, and creates a world, a campaign and characters of
its own.

- **Install** both rule systems, create a campaign and let the player join.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/cinder-watch
answer /"status": "(imported|updated|unchanged)"/
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/drift-caravan
answer /"status": "(imported|updated|unchanged)"/
```

```steps gm
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Cinder Reach", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "The Long Night Watch", pitch: "Mend what the fire left.", ruleSystemId: "cinder-watch", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id } errors { ... on Error { message } } } }
keep watch createCampaign campaign id
graphql mutation { inviteToCampaign(input: { id: "<watch>", invitee: { name: "Paul" }, role: PLAYER }) { campaign { membership { invitations { token } } } errors { ... on Error { message } } } }
keep watchToken inviteToCampaign campaign membership invitations 0 token
```

- **A warden in the campaign** starts with 12 crowns and 40 bits. The group `Crafting` is the last one of the inventory and says that nothing is
  being made.

```steps player
graphql mutation { acceptInvitation(input: { token: "<watchToken>" }) { errors { ... on Error { message } } } }
graphql mutation { startOwnCharacter(input: { ruleSystemId: "cinder-watch" }) { character { id } errors { ... on Error { message } } } }
keep wren startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<wren>", stepId: "review", state: $state, name: "Wren Tallow" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"cinder-watch\",\"level\":1,\"values\":{\"might\":2,\"quickness\":1},\"choices\":{\"cinder-watch:calling:warden#drills\":{\"entries\":[\"cinder-watch:tool:fire-hook\",\"cinder-watch:tool:sling\"]},\"create#watchword\":{\"options\":[\"steady\"]},\"create#home\":{\"options\":[\"tower\"]}},\"entries\":[{\"id\":\"cinder-watch:calling:warden\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<wren>" }) { errors { ... on Error { message } } } }
graphql mutation { assignCharacter(input: { id: "<wren>", campaignId: "<watch>" }) { errors { ... on Error { message } } } }
signin
goto /settings/appearance
click radio "Dark"
settle
goto /campaigns/<watch>/characters/<wren>?tab=kit
see h1 "Wren Tallow"
see table "Equipment"
see in region "Crafting" text "You are not crafting anything."
above region "Other possessions" region "Crafting"
graphql { character(id: "<wren>") { play } }
lacks "crafting"
```

- **What is missing:** a level for the brass cap, money for the soot coat, and the oilskin coat cannot be made at all.

```steps player
click button "Craft an item"
see dialog "Craft an item"
click in dialog "Craft an item" button ="Item"
type "Brass cap"
click option /^Brass cap/
see text "Something is missing."
text list "Requirements" /Met:\s*Drilled: Fire hook/
text list "Requirements" /Missing:\s*At least level 2/
disabled button "Start crafting"
description button "Start crafting" "At least level 2"
axe dialog "Craft an item"
shot missing-requirement
click in dialog "Craft an item" button ="Item"
type "Soot coat"
click option /^Soot coat/
text list "Requirements" /Missing:\s*4 cr are missing/
disabled button "Start crafting"
see in dialog "Craft an item" text ="20 cr"
shot missing-money
click in dialog "Craft an item" button ="Item"
type "Oilskin"
click option /^Oilskin coat/
see text "This item cannot be crafted."
disabled button "Start crafting"
```

- **Tar rope** costs 3 crowns and takes 5 days, 3 with one helper. A player of a campaign sees both and cannot change them. Starting pays.

```steps player
click in dialog "Craft an item" button ="Item"
type "Tar rope"
click option /^Tar rope/
see text "You can craft this."
see in dialog "Craft an item" text ="3 cr"
see in dialog "Craft an item" text ="12 cr, 40 bits"
see in dialog "Craft an item" text ="5 days"
see in dialog "Craft an item" text "Anyone of the watch can turn the rope with you."
gone spinbutton ="Days"
gone spinbutton "Material cost"
click button "One helper more"
see in dialog "Craft an item" text ="3 days with 1 helper"
axe dialog "Craft an item"
shot tar-rope
click button "Start crafting"
see first text "Started crafting Tar rope"
gone dialog "Craft an item"
focused button "Craft an item"
see in region "Crafting" text "0 of 5 days"
see in region "Crafting" text "3 days left with 1 helper"
see in region "Crafting" text "Paid 3 cr"
gone button /^Change cost and time/
settle
reload
see in region "Crafting" text "0 of 5 days"
graphql { character(id: "<wren>") { play } }
answer /crowns\W+9\b/
answer "cinder-watch:supply:tar-rope"
```

- **A day with a helper** counts two. With a second helper it counts three. Undo takes the day back.

```steps player
click button "Add a day to Tar rope"
see first text "Day added to Tar rope"
see in region "Crafting" text "2 of 5 days"
see in region "Crafting" text "2 days left with 1 helper"
click button "One helper more for Tar rope"
see in region "Crafting" text "1 day left with 2 helpers"
settle
reload
see in region "Crafting" text "1 day left with 2 helpers"
value spinbutton "Helpers for Tar rope" "2"
click button "One helper less for Tar rope"
see in region "Crafting" text "2 days left with 1 helper"
```

- **Iron wedges** take one day and give four. With the day they are in the inventory, and undo brings the work back.

```steps player
value spinbutton "Quantity of Iron wedge, 2 of 2" "5"
click button "Craft an item"
click in dialog "Craft an item" button ="Item"
type "Iron wedge"
click option /^Iron wedge/
see in dialog "Craft an item" text ="4 pieces"
see in dialog "Craft an item" text "One bar of scrap iron gives four wedges."
click button "Start crafting"
gone dialog "Craft an item"
see in region "Crafting" text "×4"
see in region "Crafting" text "0 of 1 day"
shot two-works
click button "Add a day to Iron wedge"
see first text "Iron wedge is finished and in the inventory"
gone button "Add a day to Iron wedge"
value spinbutton "Quantity of Iron wedge, 2 of 2" "9"
focused button "Add a day to Tar rope"
click last button "Undo"
see button "Add a day to Iron wedge"
value spinbutton "Quantity of Iron wedge, 2 of 2" "5"
click button "Add a day to Iron wedge"
value spinbutton "Quantity of Iron wedge, 2 of 2" "9"
settle
reload
value spinbutton "Quantity of Iron wedge, 2 of 2" "9"
gone button "Add a day to Iron wedge"
graphql { character(id: "<wren>") { play } }
answer /bits\W+28\b/
```

- **Cancelling** asks nothing. A second rope that has no day yet gives its cost back, the first one does not.

```steps player
click button "Craft an item"
click in dialog "Craft an item" button ="Item"
type "Tar rope"
click option /^Tar rope/
see text "You can craft this."
click button "Start crafting"
see button "Add a day to Tar rope, 2 of 2"
click button "Cancel crafting Tar rope, 2 of 2"
see first text "The cost was returned."
gone button "Add a day to Tar rope, 2 of 2"
focused button "Add a day to Tar rope"
click last button "Undo"
see button "Add a day to Tar rope, 2 of 2"
click button "Cancel crafting Tar rope, 2 of 2"
gone button "Add a day to Tar rope, 2 of 2"
click button "Cancel crafting Tar rope"
see first text "The material is used up."
see in region "Crafting" text "You are not crafting anything."
focused button "Craft an item"
click last button "Undo"
see in region "Crafting" text "2 of 5 days"
settle
graphql { character(id: "<wren>") { play } }
answer /crowns\W+9\b/
answer /done\W+2\b/
```

- **A group of its own** in the filter and the search, both in the address.

```steps player
click in radiogroup "Filter items" radio "Crafting"
url "items=crafting"
gone table "Equipment"
fill searchbox "Search items" "rope"
url "itemSearch=rope"
see button "Add a day to Tar rope"
fill searchbox "Search items" "bell"
text region "Crafting" "No item matches the search."
reload
checked in radiogroup "Filter items" radio "Crafting"
value searchbox "Search items" "bell"
fill searchbox "Search items" ""
click in radiogroup "Filter items" radio "All"
see table "Equipment"
```

- **Every width**, without sideways scrolling, with targets for a finger, and by the rules of accessibility.

```steps player
see button "Add a day to Tar rope"
scroll region "Crafting"
shot works-desktop
axe main
size 390 844
touch on
settle
unscrolled main
tappable button "Add a day to Tar rope"
tappable button "Cancel crafting Tar rope"
tappable button "One helper more for Tar rope"
tappable button "Craft an item"
scroll region "Crafting"
shot works-390
click button "Craft an item"
click in dialog "Craft an item" button ="Item"
type "Tar rope"
click option /^Tar rope/
see text "You can craft this."
unscrolled dialog "Craft an item"
tappable button "Start crafting"
tappable button "One helper more"
shot dialog-390
size 320 700
settle
unscrolled dialog "Craft an item"
shot dialog-320
press "Escape"
gone dialog "Craft an item"
focused button "Craft an item"
unscrolled main
scroll region "Crafting"
shot works-320
axe main
touch off
size 1440 900
```

- **The game master** opens the sheet of the player, sees what is being made and changes cost and time. Too high a cost is said at the field.

```steps gm
signin
goto /campaigns/<watch>/characters/<wren>?tab=kit
see h1 "Wren Tallow"
see in region "Crafting" text "2 of 5 days"
click button "Change cost and time of Tar rope"
see dialog "Change cost and time"
value spinbutton "Material cost (cr)" "3"
value spinbutton "Days" "5"
disabled button "Save"
fill spinbutton "Material cost (cr)" "30"
press "Tab"
see in dialog "Change cost and time" text /are missing/
disabled button "Save"
axe dialog "Change cost and time"
shot terms-missing
fill spinbutton "Material cost (cr)" "5"
press "Tab"
see text "You pay 2 cr."
fill spinbutton "Days" "8"
press "Tab"
shot terms
click button "Save"
see first text "Changed cost and time of Tar rope"
focused button "Change cost and time of Tar rope"
see in region "Crafting" text "2 of 8 days"
see in region "Crafting" text "Paid 5 cr"
settle
reload
see in region "Crafting" text "2 of 8 days"
graphql { character(id: "<wren>") { play viewerIsGameMaster } }
answer /crowns\W+7\b/
answer /days\W+8\b/
answer /"viewerIsGameMaster":\s*true/
```

- **Fewer days than are done** finish the work, and undo brings it back with its former terms.

```steps gm
click button "Change cost and time of Tar rope"
fill spinbutton "Days" "2"
press "Tab"
see text "This finishes the work."
click button "Save"
see first text "Tar rope is finished and in the inventory"
see in region "Crafting" text "You are not crafting anything."
value spinbutton "Quantity of Tar rope" "4"
click last button "Undo"
see in region "Crafting" text "2 of 8 days"
value spinbutton "Quantity of Tar rope" "3"
click button "Craft an item"
click in dialog "Craft an item" button ="Item"
type "Soot coat"
click option /^Soot coat/
value spinbutton "Material cost (cr)" "20"
value spinbutton "Days" "10"
fill spinbutton "Material cost (cr)" "1"
press "Tab"
see text "You can craft this."
shot game-master-dialog
press "Escape"
gone dialog "Craft an item"
```

- **German and dark**, with the words of the rule system, also on a narrow phone. Then back to English and light.

```steps player
goto /settings/appearance
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<watch>/characters/<wren>?tab=kit
see in region "Herstellung" text "2 von 8 Tagen"
see in region "Herstellung" text "Bezahlt: 5 Kr"
see button "Tag eintragen für Teerseil"
gone button /^Kosten und Zeit ändern/
unscrolled main
axe main
scroll region "Herstellung"
shot german-dark
click button "Gegenstand herstellen"
click in dialog "Gegenstand herstellen" button ="Gegenstand"
type "Teerseil"
click option /^Teerseil/
see text "Du kannst das herstellen."
see in dialog "Gegenstand herstellen" text ="5 Tage"
see in dialog "Gegenstand herstellen" text ="7 Kr, 28 Bit"
axe dialog "Gegenstand herstellen"
shot german-dialog
size 320 700
touch on
settle
unscrolled dialog "Gegenstand herstellen"
shot german-dialog-320
press "Escape"
gone dialog "Gegenstand herstellen"
unscrolled main
scroll region "Herstellung"
shot german-320
touch off
size 1440 900
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
click radio "Light"
settle
```

- **A rule system without crafting** shows no group and no button.

```steps player
graphql mutation { startOwnCharacter(input: { ruleSystemId: "drift-caravan" }) { character { id } errors { ... on Error { message } } } }
keep tam startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<tam>", stepId: "review", state: $state, name: "Tam Dunmore" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"drift-caravan\",\"level\":1,\"values\":{\"stamina\":3},\"choices\":{\"drift-caravan:role:drover#craft\":{\"entries\":[\"drift-caravan:tool:chisel\"]},\"drift-caravan:role:drover#kit\":{\"options\":[\"a\"]},\"drift-caravan:home:dune#kit\":{\"options\":[\"coins\"]}},\"entries\":[{\"id\":\"drift-caravan:role:drover\"},{\"id\":\"drift-caravan:home:dune\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<tam>" }) { errors { ... on Error { message } } } }
goto /characters/<tam>
see h1 "Tam Dunmore"
see table "Equipment"
gone heading "Crafting"
gone radio "Crafting"
gone button "Craft an item"
shot without-crafting
```

## Gotchas

- The warden starts with 12 crowns and 40 bits, a crown is worth 10 bits. Every price and refund of the journey builds on the one before.
- Two works for the same item are told apart as `, 1 of 2`, so `"Add a day to Tar rope"` without it is the one that is left.
- `click last button "Undo"` takes the newest of the toasts that are still shown.
- Not driven: a viewer without the right to edit, who sees the progress without actions, a locked character, the owner of a character without a
  campaign, who may change cost and time, an item of a book that is not open to the viewer and the refusals of the plugin API. Their tests are in
  `@lorewyrm/shared`, the server and `@lorewyrm/plugin-api`.
