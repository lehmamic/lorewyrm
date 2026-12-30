# Swap one pick of a list after a rest

A rule system can let several choices share the new picks of a rest although each offers something else, such as one small and one great knot.
After the rest the player replaces one of them, not both.

## Sub-features

- `share-offer` offers the choices of a list once after the rest and opens them in one dialog.
- `share-own` shows in each choice only its own options.
- `share-limit` locks the new options of the other choice after the first new pick and says why. The former pick stays open, and taking it back frees
  the other choice again.
- `share-pencil` counts in the same way when the pencil or the command bar opens the dialog.
- `share-save` saves only the choice that changed, with undo.

## How to get to it (user POV)

- After a rest, the notice below the rests: `Change` or `Keep`.
- The page of a character, tab `Features`: the pencil of each choice.
- Command bar on the page of a character: `Change <name of the choice>`.

## Driving it with verify.ts

Preconditions: none. The journey installs the invented rule system `knot-loft`.

- **A rigger** with one knot of each kind. The steps of creation show two choices, each with its own knots.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/knot-loft
answer /"status": "(imported|unchanged)"/
```

```steps player
signin
click in navigation "Areas" link "My characters"
click button "Create character"
click in dialog "New character" combobox /Rule system/
click option "Knot Loft (fixture)"
click in dialog "New character" button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Tove Barge"
click button "Next"
see h2 "Calling"
click radio "Rigger"
click button "Next"
see h2 "Knots"
click radio /^Thumb loop/
click radio /^Barge cradle/
click radio /^Hemp rope/
click button "Next"
see h2 "Review"
click button "Finish"
see h1 "Tove Barge"
graphql { myCharacters { id name } }
keep tove myCharacters "Tove Barge" id
```

- **After a night** one row offers both knots, and the first new pick uses up the rest.

```steps player
click button ="Breather"
gone text /You can change these choices after/
click button ="Night's rest"
see text /You can change these choices after/
gone in status button ="Change Small knot"
click button ="Change Practised fingers"
see in dialog "Change Practised fingers" radiogroup "Small knot"
see in radiogroup "Small knot" radio /^Minnow hitch/
gone in radiogroup "Small knot" radio /^Heron splice/
see in radiogroup "Great knot" radio /^Heron splice/
gone in radiogroup "Great knot" radio /^Minnow hitch/
gone in dialog "Change Practised fingers" radio /^Nettle rope/
see text ="Only 1 new pick is possible on this occasion for Small knot and Great knot together."
click radio /^Minnow hitch/
disabled radio /^Heron splice/
disabled radio /^Storm crown/
description radio /^Heron splice/ "Only 1 new pick is possible on this occasion for Small knot and Great knot together."
checked radio /^Barge cradle/
axe dialog "Change Practised fingers"
shot one-swapped
click radio /^Button bend/
checked radio /^Button bend/
click radio /^Thumb loop/
click radio /^Heron splice/
checked radio /^Heron splice/
disabled radio /^Minnow hitch/
click in dialog "Change Practised fingers" button "Save"
gone dialog "Change Practised fingers"
gone button ="Change Practised fingers"
see button ="Keep Rope"
graphql query($id: ID!) { character(id: $id) { state } } variables {"id":"<tove>"}
answer "knot-loft:knot:thumb-loop"
answer "knot-loft:knot:heron-splice"
lacks "knot-loft:knot:barge-cradle"
click last button "Undo"
see text ="Barge cradle"
```

- **The pencil** of one knot opens both and counts them together, on a phone below each other.

```steps player
reload
touch on
size 390 844
click tab "Features"
click button ="Change Great knot"
see text /normally changes after: Night's rest \(up to 1 new pick\)/
click radio /^Storm crown/
disabled radio /^Minnow hitch/
unscrolled dialog "Change Practised fingers"
shot pencil-phone
click button "Cancel"
size 1440 900
touch off
press "ControlOrMeta+Shift+p"
see dialog "Command bar"
type "Change Small knot"
see option "Change Small knot"
press "Enter"
see dialog "Change Practised fingers"
click radio /^Minnow hitch/
disabled radio /^Storm crown/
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
goto /characters/<tove>
click button ="Nachtruhe"
click button ="Geübte Finger ändern"
see text ="Bei diesem Anlass ist für Kleiner Knoten und Grosser Knoten zusammen nur 1 neue Wahl möglich."
click radio /^Elritzenstek/
disabled radio /^Sturmkrone/
shot german-dark
click button "Abbrechen"
goto /settings/appearance
click radio "System"
click combobox "Sprache"
click option "English"
see h1 "Settings"
```

## Gotchas

- The server checks neither the rest nor the amount, only the dialog keeps to it.
- Not driven: choices of one list at different features. `shared-new-picks.test.tsx` covers them.
