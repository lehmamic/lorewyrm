# Choose the values on their tiles

A player sees base score, bonus of the origin and result of each value together on one tile, hands the bonus out there and can take over a
suggestion for their calling.

## Sub-features

- `values-tiles` shows each value as a tile with its base, the modifier and the sum, such as `Score 12 = 10 + 2 Cliff born`.
- `values-bonus` hands out the bonus with the buttons of the tiles. A number moves from its former tile, a press takes it back.
- `values-cap` disables a bonus that would pass the maximum, and says so. A new base stays free to choose, a bonus that no longer fits goes
  back to what is still to hand out.
- `values-suggestion` takes over the suggestion of the calling with one button. Everything can be changed afterwards.
- `values-recommended` marks what matters for the calling, on tiles and on the cards of a choice.
- `values-missing-origin` links to the step of the origin while none is chosen.
- `values-change` shows the same tiles when the choices of a finished character are changed.

## How to get to it (user POV)

- `My characters`, then `Create character` with a rule system whose plugin says these things. The step `Values` follows `Origin`.
- The other ways to start a character, such as `Characters` in a campaign, see `create-character`.
- The sheet of a finished character, button `Change choices`, or the same command in the command bar.

## Driving it with verify.ts

Preconditions: a fresh launch is enough. The journey installs the invented rule system `kite-yard`.

- **Install the rule system.**

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/kite-yard
answer /"status": "(imported|unchanged)"/
```

- **Calling, then the values without an origin.** The tiles say which step brings the bonus and lead there.
  Once an origin is chosen, its card leads back to the step that hands its bonus out.

```steps player
signin
click in navigation "Areas" link "My characters"
click button "Create character"
click in dialog "New character" combobox /Rule system/
click option "Kite Yard (fixture)"
click button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Kim Kite"
click button "Next"
see h2 "Calling"
click radio "Rigger"
see region "Rigger"
click button "Next"
see h2 "Origin"
click button "Next"
see h2 "Values"
click radio "Fixed numbers"
see text "A bonus for these values comes with your choice in the step Origin."
click button "Go to Origin"
see h2 "Origin"
click radio "Cliff born"
see region "Cliff born"
click button /^Step “Values”/
see h2 "Values"
```

- **Base and bonus on one tile.** The bonus that would pass 12 is disabled with its reason, and a new
  number that would push a value past 12 takes its bonus back. Equal numbers go out at once.

```steps player
click in group "Fixed numbers" combobox "Grit"
click option ="10"
click in group "Fixed numbers" combobox "Brawn"
click option ="11"
click button "+2 Grit from Cliff born"
pressed button "+2 Grit from Cliff born"
text in group "Fixed numbers" group "Grit" "Score 12 = 10 + 2 Cliff born"
disabled button "+2 Brawn from Cliff born"
description button "+2 Brawn from Cliff born" "Not above 12"
click in group "Fixed numbers" combobox "Brawn"
click option "Not assigned"
click button "+2 Brawn from Cliff born"
pressed button "+2 Brawn from Cliff born"
click in group "Fixed numbers" combobox "Brawn"
click option ="11"
unpressed button "+2 Brawn from Cliff born"
see text "Still to hand out: +2, +1"
click radio "+1 / +1 / +1"
pressed button "+1 Grit from Cliff born"
see text "All handed out"
click radio "+2 / +1"
see text "Still to hand out: +2, +1"
```

- **Suggestion.** One button fills the numbers and the bonus, and both can be changed.

```steps player
click button "Use suggestion for Rigger"
text in group "Fixed numbers" group "Brawn" "Score 12 = 11 + 1 Cliff born"
text in group "Fixed numbers" group "Grit" "Score 12 = 10 + 2 Cliff born"
gone button "Use suggestion for Rigger"
text in group "Fixed numbers" group "Grit" "Important for Rigger"
click button "+2 Grit from Cliff born"
unpressed button "+2 Grit from Cliff born"
click button "+2 Grit from Cliff born"
axe main
shot tiles
touch on
size 360 740
unscrolled main
tappable button "+2 Grit from Cliff born"
shot tiles-phone
size 1440 900
touch off
```

- **The suggested card, then finish.**

```steps player
click button "Next"
see h2 "Trade"
description radio "Knots" "Important for Rigger"
click button "Use suggestion for Rigger"
checked radio "Knots"
click button "Next"
see h2 "Review"
click button "Finish"
see h1 "Kim Kite"
```

- **Change choices** shows the same tiles.

```steps player
click button "Change choices"
see h2 "Calling"
see region "Rigger"
click in list "Steps" button /Values/
see h2 "Values"
text in group "Fixed numbers" group "Grit" "Score 12 = 10 + 2 Cliff born"
click in list "Steps" button /Review/
see h2 "Review"
click button "Finish"
see h1 "Kim Kite"
```

## Gotchas

- A chosen calling or origin is a card. Another one needs `click button "Change <name>"` before `click radio`.
- The sheet beside the flow has groups with the names of the values too, so look for a tile inside the group of its method.
- Before the dice are rolled the mark says only `Important`: the dice have no suggestion yet, so no calling is named.
- Not driven: point buy and dice, which the component tests of the preview cover, and German.
