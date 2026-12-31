# Shop with the starting money

A player who takes money instead of a starting package spends it in the equipment step, always sees what is left, and keeps what was
bought until it is given back. A rule system offers the shop, the invented `drift-caravan` does.

## Sub-features

- `shop-closed` is closed at first and says what is left, also then.
- `shop-buy` offers the goods by kind in tables with their facts, and sells each bundle on its own.
- `shop-limit` keeps the button for more focusable when the money does not reach, and says what is missing.
- `shop-search` finds goods of every kind by name, from 13 goods on.
- `shop-bought` lists what was bought below, also while the shop is closed, and gives it back with undo.
- `shop-too-little` keeps the purchases when another package leaves too little money, says how much and blocks finishing.
- `shop-gone` names purchases on the overview when no equipment step is left, and gives them back there.
- `shop-sheet` puts the purchases and the money that is left on the sheet.
- `shop-narrow` stacks the rows on a phone: name, one value, price and buttons.

## How to get to it (user POV)

- The step of the kind `equipment` while a character is created: `Gear` in `drift-caravan`, the section `Shopping`.

## Driving it with verify.ts

Preconditions: none. It installs the invented rule system `drift-caravan` and creates a character of its own.

- **Install** the rule system and start a character.

```steps admin
signin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/drift-caravan
answer /"status": "(imported|updated|unchanged)"/
```

```steps player
signin
graphql mutation { startOwnCharacter(input: { ruleSystemId: "drift-caravan" }) { character { id } errors { ... on Error { message } } } }
keep trader startOwnCharacter character id
goto /characters/<trader>/workflow
see h2 ="Name"
fill textbox "What is your character called?" "Mira Salt"
click button "Next"
see h2 ="Role"
click radio "Drover"
see region "Drover"
click radio "Chisel"
click button "Next"
see h2 ="Home"
click radio "Dune camp"
see region "Dune camp"
click button "Next"
see h2 ="Gear"
```

- **Money instead of packages.** The shop is closed and says what is left.

```steps player
click radio "80 MK"
click radio "50 MK"
see text /^Starting money: 130 MK/
description button "Shopping" "130 MK of 130 MK left"
gone table "Gear"
shot closed
```

- **Buy** by the piece and by the bundle, in two kinds.

```steps player
click button "Shopping"
see table "Gear"
click button ="Add Rope"
click button ="Add Sling pellets, 20 Clay"
click button ="Add Sling pellets, 20 Clay"
value spinbutton "Sling pellets, 20 Clay: quantity" "40"
click tab "Tool"
click button ="Add Hand loom"
click button ="Add Hand loom"
click button ="Add Hand loom"
description button "Shopping" "52 MK 2 kn of 130 MK left"
text list "Bought" /Hand loom\s*×3/
axe main
shot open
fill searchbox "Search the shop" "loom"
see table "Tool"
gone tablist "Kinds of goods"
fill searchbox "Search the shop" "zz"
see text "Nothing in the shop matches this."
click button "Clear the search"
see tablist "Kinds of goods"
click button ="Give back Rope"
see text ="Rope given back"
click button "Undo"
text list "Bought" /Rope/
description button "Shopping" "52 MK 2 kn of 130 MK left"
```

- **With the keyboard.** A row that gets the focus stands below the line that says what is left.

```steps player
size 1440 500
click tab "Gear"
focus button ="Add Sling pellets, 10 Iron"
press "Shift+Tab"
press "Shift+Tab"
press "Shift+Tab"
press "Shift+Tab"
press "Shift+Tab"
press "Shift+Tab"
press "Shift+Tab"
press "Shift+Tab"
press "Shift+Tab"
press "Shift+Tab"
press "Shift+Tab"
press "Shift+Tab"
press "Shift+Tab"
press "Shift+Tab"
press "Shift+Tab"
press "Shift+Tab"
shot keyboard
eval "(() => { const money = document.querySelector('[aria-controls][aria-describedby]').closest('h3').parentElement.getBoundingClientRect(); const focused = document.activeElement.getBoundingClientRect(); return focused.top >= money.bottom ? 'clear' : 'covered ' + focused.top + ' ' + money.bottom; })()"
size 1440 900
```

- **A phone.** Nothing scrolls sideways and the buttons are large enough.

```steps player
touch on
size 320 720
unscrolled main
tappable button ="Add Rope"
tappable button ="Remove Rope"
tappable button "Shopping"
tappable button ="Give back Rope"
shot open-phone
size 1440 900
touch off
```

- **Another package.** The purchases stay, the step says what is missing and the character cannot be finished.

```steps player
click radio "Road package"
see text "The purchases cost 12 MK 8 kn more than the money of the character. Give something back."
description button "Shopping" "12 MK 8 kn short"
description button ="Add Rope" /^Needs .* more$/
text list "Bought" /Hand loom\s*×3/
shot too-little
click button "Next"
see h2 ="Review"
see text /The purchases cost 12 MK 8 kn more/
see button ="Save draft"
gone button ="Finish"
```

- **Give back** while the shop is closed, then finish.

```steps player
click in list "Steps" button /Gear/
see h2 ="Gear"
unchecked radio "80 MK"
text list "Bought" /Hand loom\s*×3/
click button ="Give back 1 of Hand loom"
gone text /The purchases cost/
description button "Shopping" "12 MK 2 kn of 65 MK left"
click button "Next"
see h2 ="Review"
text region "What you receive" "Money left: 12 MK 2 kn"
text region "What you receive" /Hand loom[\s\S]*Bought/
shot review
click button "Finish"
see h1 "Mira Salt"
```

- **Proof.** The sheet is kept with the purchases and the money.

```steps player
reload
see h1 "Mira Salt"
text region "Condition" /Marks\s*12\s*Knots\s*2/
see in table "Equipment" rowheader /Hand loom/
see in table "Equipment" rowheader /Sling pellets/
value spinbutton "Quantity of Hand loom" "2"
value spinbutton "Quantity of Sling pellets" "40"
shot sheet
graphql { myCharacters { name draft { stepId } } }
answer /"Mira Salt",\s+"draft": null/
```

## Gotchas

- Not driven: a purchase that is not sold any more, `shop-gone`, entries that fail to load and a level up. The unit tests of `workflows/shop` and
  `CharacterHandlerTests` hold them.
