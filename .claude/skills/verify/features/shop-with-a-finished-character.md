# Shop again with a finished character

A player whose character is already played changes the choices of the equipment, and the inventory on the sheet follows: what was bought is
carried, what was given back is gone, and everything the player changed on the sheet stays.

## Sub-features

- `reshop-buy` puts a new purchase into the inventory that was changed on the sheet, behind the items that are there.
- `reshop-return` takes a returned purchase out of it.
- `reshop-keep` keeps used up, taken off, moved and own items as the player left them, also when more of the same is bought.
- `reshop-package` brings and takes the items of another starting package the same way.
- `reshop-paid` shows the money that is left beside the items.

## How to get to it (user POV)

- The sheet of a finished character, button `Change choices`, step `Equipment`. The same command is in the command bar.
- An agent over MCP: `start_character_workflow`, `change_character_workflow_step`, `complete_character_workflow`.

## Driving it with verify.ts

Preconditions: none. It uses the D&D plugin of the launch and creates a character of its own.

- **A fighter who took money** and bought a rope, five torches and a shield.

```steps player
signin
graphql mutation { startOwnCharacter(input: { ruleSystemId: "dnd-2024" }) { character { id } errors { ... on Error { message } } } }
keep wanda startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<wanda>", stepId: "review", state: $state, name: "Wanda Reed" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"dnd-2024\",\"level\":1,\"values\":{\"str\":8,\"dex\":8,\"con\":8,\"int\":8,\"wis\":8,\"cha\":8},\"choices\":{\"dnd-2024:class:fighter#skills\":{\"entries\":[\"dnd-2024:skill:perception\",\"dnd-2024:skill:survival\"]},\"dnd-2024:class:fighter#weapon-mastery-1\":{\"entries\":[\"dnd-2024:weapon:flail\",\"dnd-2024:weapon:greatsword\",\"dnd-2024:weapon:longbow\"]},\"dnd-2024:feature:fighter-fighting-style#fighting-style\":{\"entries\":[\"dnd-2024:feat:defense\"]},\"dnd-2024:background:soldier#tool\":{\"entries\":[\"dnd-2024:tool:dice\"]},\"create#languages\":{\"entries\":[\"dnd-2024:language:dwarvish\",\"dnd-2024:language:giant\"]},\"create#ability-method\":{\"options\":[\"standard-array\"]},\"create#standard-array\":{\"assign\":{\"str\":15,\"dex\":13,\"con\":14,\"int\":8,\"wis\":12,\"cha\":10}},\"dnd-2024:background:soldier#ability-scores\":{\"assign\":{\"str\":2,\"con\":1}},\"dnd-2024:class:fighter#equipment\":{\"options\":[\"c\"]},\"dnd-2024:background:soldier#equipment\":{\"options\":[\"b\"]},\"create#alignment\":{\"options\":[\"neutral-good\"]}},\"entries\":[{\"id\":\"dnd-2024:class:fighter\"},{\"id\":\"dnd-2024:background:soldier\"},{\"id\":\"dnd-2024:species:dwarf\"},{\"id\":\"dnd-2024:item:rope\",\"as\":\"purchased\",\"quantity\":1},{\"id\":\"dnd-2024:item:torch\",\"as\":\"purchased\",\"quantity\":5},{\"id\":\"dnd-2024:armor:shield\",\"as\":\"purchased\",\"quantity\":1}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<wanda>" }) { errors { ... on Error { message } } } }
answer /"errors": null/
```

- **Play changes the inventory:** two torches burn down, the shield comes off, an own item joins and the torches go to the top.

```steps player
goto /characters/<wanda>
see h1 "Wanda Reed"
click tab "Inventory"
checked switch ="Equip Shield"
click switch ="Equip Shield"
unchecked switch ="Equip Shield"
click button "One Torch less"
click button "One Torch less"
value spinbutton "Quantity of Torch" "3"
fill textbox "Name of your own item" "Brass locket"
click button ="Add your own item"
see in table "Other possessions" rowheader /Brass locket/
click button ="Move Torch"
click menuitem "Move to top"
above rowheader /Torch/ rowheader /Shield/
settle
graphql { character(id: "<wanda>") { play } }
answer /inventory/
```

- **Buy a longsword and give the rope back** over `Change choices`.

```steps player
click button "Change choices"
see h2 "Class"
click in list "Steps" button /Equipment/
see h2 "Equipment"
click button "Shopping"
see table "Weapons"
click button ="Add Longsword"
click button ="Give back Rope"
text list "Bought" "Longsword"
gone in list "Bought" text "Rope"
shot bought
click in list "Steps" button /Review/
see h2 "Review"
click button "Finish"
see h1 "Wanda Reed"
```

- **Proof.** The sword is carried, the rope is gone, and nothing else changed.

```steps player
click tab "Inventory"
see in table "Equipment" rowheader /Longsword/
unchecked switch ="Equip Longsword"
text region "Coins" /Gold Pieces\s*179\s*Electrum Pieces\s*1\s*Silver Pieces\s*4\s*Copper Pieces\s*5/
gone in table "Equipment" rowheader /Rope/
value spinbutton "Quantity of Torch" "3"
unchecked switch ="Equip Shield"
see in table "Other possessions" rowheader /Brass locket/
above rowheader /Torch/ rowheader /Shield/
above rowheader /Shield/ rowheader /Longsword/
scroll table "Equipment"
shot sheet
reload
see in table "Equipment" rowheader /Longsword/
gone in table "Equipment" rowheader /Rope/
mcp list_my_characters
keep wandaPlain "Wanda Reed" id
mcp get_character_play {"characterId":"<wandaPlain>"}
answer "dnd-2024:weapon:longsword"
lacks "dnd-2024:item:rope"
```

- **More of the same and another package.** Two more torches join the three that are left, the sword goes back and the things of the
  package arrive.

```steps player
click button "Change choices"
see h2 "Class"
click in list "Steps" button /Equipment/
see h2 "Equipment"
click in region "Soldier" radio "Package A"
click button "Shopping"
click button ="Give back Longsword"
click tab "Adventuring Gear"
click button ="Add Torch"
click button ="Add Torch"
click in list "Steps" button /Review/
see h2 "Review"
click button "Finish"
see h1 "Wanda Reed"
click tab "Inventory"
gone in table "Equipment" rowheader /Longsword/
value spinbutton "Quantity of Torch" "5"
value spinbutton "Quantity of Arrow" "20"
see in table "Equipment" rowheader /Spear/
unchecked switch ="Equip Shield"
see in table "Other possessions" rowheader /Brass locket/
reload
see in table "Equipment" rowheader /Spear/
gone in table "Equipment" rowheader /Longsword/
value spinbutton "Quantity of Torch" "5"
shot package
```

- **The former package again.** Its things leave the inventory.

```steps player
click button "Change choices"
see h2 "Class"
click in list "Steps" button /Equipment/
see h2 "Equipment"
click in region "Soldier" radio "50 GP"
click in list "Steps" button /Review/
see h2 "Review"
click button "Finish"
see h1 "Wanda Reed"
click tab "Inventory"
gone in table "Equipment" rowheader /Spear/
gone in table "Equipment" rowheader /Arrow/
value spinbutton "Quantity of Torch" "5"
see in table "Other possessions" rowheader /Brass locket/
```

## Gotchas

- Until the first change on the sheet the purchases are the inventory themselves. That way is `shop-with-starting-money`.
- A purchase from before that never reached the inventory does not arrive later.
- New armor and weapons arrive not equipped, like items added on the sheet.
- Not driven: a purchase that was used up on the sheet before it is given back, which the unit tests of `InventoryEditor`
  hold, and a level up.
