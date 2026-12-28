# Choose with explanations, locks and what is already there

A player builds, levels and changes a character and sees at every choice where it comes from, what the options mean, which are locked and why,
and what the character already has. The rule plugin says all of it, and the server refuses a locked option.

## Sub-features

- `choice-card` shows the chosen path or calling as a card with links to the steps that ask its choices; the arrow keys never pick there.
- `choice-explanation` says under the label where a choice comes from and what to do, fixed or depending on the character.
- `option-text` shows a text on every option without a click: entries, fixed options, table results and the targets of numbers.
- `option-lock` keeps a locked option visible and focusable, with its reason beside it, and nothing chooses it.
- `lock-follows` locks and unlocks at once, within a choice, across choices, across steps and with the level.
- `option-confirm` asks before an option is chosen; `Cancel` changes nothing and goes back to the option.
- `already-yours` shows what the character has from elsewhere with its origin: an offered option stays on its card, locked unless the plugin
  says it can be taken again, the rest is listed apart. The review step lists all of it.
- `source-blocks` shows the choices of a step in one block per source and picks that fell away with their source (`No longer yours: …`).
  `lantern-guild` asks every step from one source and shows no blocks, `create-spellcaster` drives them.
- `already-have` shows beside every step but the review what the character already has, in the groups of the rule system, each entry with
  every origin. It follows each choice. On a narrow screen a button opens the same list as a dialog.
- `option-groups` shows the options that are offered under headings, what is closed lies below them without headings.
- `server-refuses` does not finish a draft with a locked option, in the language of the request.
- `choice-language` follows the language of the person.
- `preview-workflows` `lorewyrm plugin preview` plays the same workflows without a server, by hand and with `--flow`.

## How to get to it (user POV)

- `My characters`, or `Characters` in a campaign, then `Create character` with a rule system whose plugin says these things.
- The character page: `Level up` and `Change choices`. A single choice with its pencil, see `actions-and-choices`.
- `lorewyrm plugin preview <folder>`: the same buttons on the sheet, `Create a new character` in its bar.

## The workflows in the plugin preview

Driven without the app. `tooling/preview-package.test.ts` plays creation, level-up and the failures on `lantern-guild` with a real Chromium:
`npx vitest run --config tooling/vitest.config.ts preview-package`. For another look, write a flow file (the commands are in
`src/packages/cli/README.md`) and keep its pictures as evidence, with `CHROME_PATH` set to a Chrome without a window:

```sh
npm run build --workspace=@lorewyrm/plugin-preview
node tooling/lorewyrm.ts plugin preview src/packages/plugin-api/fixtures/plugins/lantern-guild --flow <file> --screenshot <folder>
```

## Driving it with verify.ts

Preconditions: a fresh launch, or the journeys 1 to 28 passed. The journey installs the invented rule system `lantern-guild`, which has every kind
of choice. `player` has no character.

- **Install the rule system.**

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/lantern-guild
answer /"status": "(imported|unchanged)"/
```

- **Path, a list of entries.** Explanation, groups, own things, one locked path, closed below the others. The arrow keys pass the locked card
  and the one that asks, without choosing either. `Space` asks, `Cancel` goes back to the card.

```steps player
signin
click in navigation "Areas" link "My characters"
click button "Create character"
click in dialog "New character" combobox /Rule system/
click option "Lantern Guild (fixture)"
click button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Lio Lantern"
click button "Next"
see h2 "Path"
see text "Your path decides what the guild teaches you. Pick one."
see h3 "In the lanes"
see h3 "Under the roof"
description radio "Warden" "Keeps the lanes lit and safe."
text list "Already yours" /Apprentice's badge\s*Origin: Everyone who joins\s*Opens the guild hall/
see text "These do not count towards what you choose here."
gone radio "Seer"
click button "Not available (1)"
description radio "Seer" "The guild takes no new seers this year."
see text "The guild takes no new seers this year."
click radio "Tinker"
see region "Tinker"
gone radio "Warden"
click button "Change Tinker"
focused radio "Tinker"
click button "Not available (1)"
focus radio "Tinker"
press "ArrowDown"
focused radio "Seer"
press "ArrowDown"
focused radio "Warden"
checked radio "Tinker"
gone alertdialog
press " "
see alertdialog "Swear the warden's oath?"
text alertdialog "An oath of the watch holds for a year."
shot confirm-oath
click in alertdialog button "Cancel"
gone alertdialog
focused radio "Warden"
checked radio "Tinker"
press " "
click in alertdialog button "Choose"
see region "Warden"
see button /^Step “Lantern”/
click button "Change Warden"
checked radio "Warden"
focused radio "Warden"
click button "Not available (1)"
force-click radio "Seer"
checked radio "Warden"
shot path
click button "Keep Warden"
see region "Warden"
click button "Next"
```

- **Fixed options, one of them.** Every colour has its text. Arrows choose as they move, but pass the colour that asks and the locked one.

```steps player
see h2 "Lantern"
description group "Lantern colour" "Pick the colour of your glass"
see h3 "Warm light"
see h3 "Cold light"
description radio "Green" "Burns long and smells of copper."
click in group "Lantern colour" button "Not available (1)"
description radio "Violet" "Violet glass is reserved for the guild master."
focus radio "Amber"
press " "
checked radio "Amber"
press "ArrowDown"
focused radio "Blue"
checked radio "Blue"
click in group ="Talents" button "Not available (1)"
description checkbox "Bellringing" "A blue lantern keeps the silent watch and rings no bells."
focus radio "Blue"
press "ArrowDown"
focused radio "Green"
checked radio "Blue"
gone alertdialog
press "ArrowDown"
focused radio "Violet"
checked radio "Blue"
force-click radio "Violet"
checked radio "Blue"
click radio "Green"
see alertdialog "Burn the green flame?"
click in alertdialog button "Cancel"
focused radio "Green"
checked radio "Blue"
click radio "Amber"
gone text "A blue lantern keeps the silent watch and rings no bells."
```

- **Fixed options, several.** One rare talent at level 1: the other two lock when one is chosen and open again when it goes.

```steps player
description group ="Talents" "Rare talents you may learn at level 1: 1."
description checkbox ="Lamp care" /Every warden learns it first/
description checkbox ="Lamp care" /You already have this from Warden/
see h3 "Common talents"
see h3 "Rare talents"
description checkbox ="Climbing" "Up any wall with a ledge."
click checkbox /^Whistling/
click checkbox /^Nightwalking/
see alertdialog "Walk without a flame?"
click in alertdialog button "Choose"
checked checkbox /^Nightwalking/
gone alertdialog
focused checkbox /^Nightwalking/
description checkbox ="Ember tongue" "At level 1 the number of rare talents you can learn is 1."
description checkbox ="Soot step" "At level 1 the number of rare talents you can learn is 1."
focus checkbox ="Soot step"
focused checkbox ="Soot step"
press " "
unchecked checkbox ="Soot step"
force-click checkbox ="Ember tongue"
unchecked checkbox ="Ember tongue"
click checkbox /^Nightwalking/
gone text "At level 1 the number of rare talents you can learn is 1."
click checkbox /^Nightwalking/
click in alertdialog button "Choose"
gone alertdialog
focused checkbox /^Nightwalking/
```

- **Entries, several.** `Climbing` stays unlearned, for the locks further on.

```steps player
description checkbox ="Wick trimming" /You already have this from Warden/
force-click checkbox ="Wick trimming"
unchecked checkbox ="Wick trimming"
text in group "Crafts" list "Already yours" "Street cant"
see h3 "Handwork"
see h3 "Headwork"
description checkbox ="Map making" "Draw lanes before they change."
click in group "Crafts" button "Not available (1)"
description checkbox ="Herb lore" "The herb loft is closed this winter."
force-click checkbox ="Herb lore"
unchecked checkbox ="Herb lore"
focus checkbox /^Lockwork/
press " "
see alertdialog "Learn lockwork?"
press "Escape"
gone alertdialog
focused checkbox /^Lockwork/
unchecked checkbox /^Lockwork/
click checkbox /^Lockwork/
click in alertdialog button "Choose"
click checkbox /^Map making/
shot lantern
click button "Next"
```

- **What the character already has,** beside the steps and, on a phone, behind a button.

```steps player
see h2 "Training"
text in complementary "What you already have" list "Crafts" /Lockwork\s*Warden/
text in complementary "What you already have" list "Crafts" /Wick trimming\s*Warden/
text in complementary "What you already have" list "Arms" /Boathook\s*Warden/
shot already-have
axe main
size 390 844
touch on
gone in complementary "What you already have" text "Wick trimming"
tappable button "What you already have"
click button "What you already have"
see in dialog "What you already have" text "Wick trimming"
shot already-have-phone
press "Escape"
gone dialog "What you already have"
focused button "What you already have"
touch off
size 1440 900
```

- **Numbers on targets, a select each.** The voice is locked and offers no number. A target that asks goes back to its field on `Cancel`, with
  the mouse and with the keyboard.

```steps player
see h2 "Training"
description group "Gifts" "Give +2 to one gift and +1 to another."
see h3 "Body"
see h3 "Mind"
see text "Notice what is missing."
description combobox "Voice" "Your voice is still hoarse from the oath."
click combobox "Voice"
see option ="Not assigned"
gone option /^\+/
press "Escape"
click combobox "Nerve"
click option ="+2"
see alertdialog "Train your nerve?"
click in alertdialog button "Cancel"
gone alertdialog
text combobox "Nerve" "Not assigned"
focused combobox "Nerve"
focus combobox "Nerve"
press "Enter"
see option ="+2"
press "ArrowDown"
focused option ="+2"
press "Enter"
see alertdialog "Train your nerve?"
press "Escape"
gone alertdialog
focused combobox "Nerve"
text combobox "Nerve" "Not assigned"
click combobox "Nerve"
click option ="+2"
click in alertdialog button "Choose"
text combobox "Nerve" "+2"
click combobox "Wit"
click option ="+1"
```

- **Rolled numbers.** Fate takes two of three: the third locks, and another one locks when the first is taken back.

```steps player
click button "Roll 3d6"
see text "Last until dawn."
click combobox "Grit"
click first option /^\d+$/
click combobox "Luck"
click first option /^\d+$/
description combobox "Charm" "Fate favours you in two things at most."
click combobox "Charm"
see option ="Not assigned"
gone option /^\d+$/
press "Escape"
click combobox "Grit"
click option ="Not assigned"
gone text "Fate favours you in two things at most."
click combobox "Charm"
click first option /^\d+$/
description combobox "Grit" "Fate favours you in two things at most."
```

- **A table and points.** The result of a table is picked from cards with texts. At level 1 the drill takes two things.

```steps player
description group "Omen" "Roll, or pick the sign you saw."
text in group "Omen" list "Already yours" /First spark\s*Origin: Your oath/
see h3 "Signs of the night"
see h3 "Signs of the street"
description radio "Moth" "A moth sleeps in your lantern."
click in group "Omen" button "Not available (1)"
description radio "Comet" "The guild struck the comet from its records."
force-click radio "Comet"
unchecked radio "Comet"
click radio "Rat"
see alertdialog "Follow the rat?"
click in alertdialog button "Cancel"
focused radio "Rat"
unchecked radio "Rat"
click radio "Owl"
see h3 "Tools"
see h3 "Watch"
see text "Knots that hold."
click button "Increase Lamp"
click button "Increase Ropework"
description spinbutton "Watch song" "At level 1 you can drill at most 2 things."
force-click button "Increase Watch song"
value spinbutton "Watch song" "0"
click button "Decrease Ropework"
gone text "At level 1 you can drill at most 2 things."
click button "Increase Ropework"
shot training
click button "Next"
```

- **The own list of the equipment step.** Two pieces at level 1, and the grapnel needs a talent of another step.

```steps player
see h2 "Gear"
see text "From the guild store. Pieces you may take at level 1: 2."
description checkbox ="Tinderbox" /You already have this from Warden/
unchecked checkbox ="Tinderbox"
text list "Already yours" "Guild coat"
see h3 "Light"
see h3 "Heights"
see h3 "Sight"
description checkbox ="Spyglass" "Brass, with a cracked lens."
click button "Not available (1)"
description checkbox ="Grapnel" "A grapnel needs the talent Climbing."
force-click checkbox ="Grapnel"
unchecked checkbox ="Grapnel"
click checkbox /^Hand lantern/
click checkbox ="Rope"
description checkbox ="Spyglass" "At level 1 the store gives you at most 2 pieces."
force-click checkbox ="Spyglass"
unchecked checkbox ="Spyglass"
click checkbox ="Rope"
gone text "At level 1 the store gives you at most 2 pieces."
click checkbox /^Spyglass/
see alertdialog "Sign for the spyglass?"
click in alertdialog button "Cancel"
focused checkbox /^Spyglass/
unchecked checkbox /^Spyglass/
click checkbox /^Spyglass/
click in alertdialog button "Choose"
description checkbox ="Rope" "At level 1 the store gives you at most 2 pieces."
shot gear
click button "Next"
```

- **Review and finish.** The review lists what the character receives, also from the sections that only stand beside the steps, and what was
  there already.

```steps player
see h2 "Review"
text region "Path" "Apprentice's badge (Everyone who joins)"
text region "What you receive" /Wick trimming\s*from Warden/
text region "What you receive" /Night oath\s*from Warden/
text region "What you receive" /Boathook\s*from Warden/
text region "Lantern" "Lamp care (Warden), Street cant (Everyone in the guild)"
text region "Training" "First spark (Your oath)"
text region "Gear" "Tinderbox (Warden), Guild coat (Everyone who joins)"
shot review
click button "Finish"
see h1 "Lio Lantern"
see button "Change choices"
reload
see h1 "Lio Lantern"
```

- **Level up in German.** The same in a workflow that advances: the calling and the talents of a veteran. The review repeats nothing the
  character had before.

```steps player
goto /settings/appearance
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /characters
click link ="Lio Lantern"
click button "Stufenaufstieg"
see h2 "Berufung"
see text "Von deiner Beförderung auf Stufe 2. Wähle deine Berufung."
text in complementary "Das hast du schon" list "Handwerke" /Dochtschneiden\s*Wache/
text list "Hast du schon" /Wache\s*Herkunft: Beim Beitritt gewählt/
see h3 "Handwerk"
see h3 "Befehl"
description radio "Lampenbau" "Laternen für andere bauen."
click button "Nicht verfügbar (1)"
description radio "Flammenhut" "Übe die Lampe auf 2, bevor du die Flamme hütest."
click radio "Lampenbau"
see region "Lampenbau"
text in complementary "Das hast du schon" list "Handwerke" /Dochtschneiden\s*Wache, Lampenbau/
click button "Lampenbau ändern"
focused radio "Lampenbau"
click button "Nicht verfügbar (1)"
focus radio "Lampenbau"
press "ArrowDown"
focused radio "Nachthauptmann"
checked radio "Lampenbau"
press "ArrowDown"
focused radio "Flammenhut"
checked radio "Lampenbau"
force-click radio "Flammenhut"
unchecked radio "Flammenhut"
click radio "Nachthauptmann"
see alertdialog "Den Befehl übernehmen?"
click in alertdialog button "Abbrechen"
focused radio "Nachthauptmann"
checked radio "Lampenbau"
click radio "Nachthauptmann"
click in alertdialog button "Wählen"
see region "Nachthauptmann"
shot calling-german
click button "Weiter"
see h2 "Beförderung"
description group "Veteranentalente" "Wähle ein oder zwei, das früher Gelernte bleibt."
text list "Hast du schon" /Pfeifen.*Signale, die drei Gassen weit tragen.*Nachtwandeln/
see h3 "Auf Wacht"
gone h3 "Auf den Dächern"
description checkbox ="Leuchtfeuer" "Dein Licht sieht man vom Hafen aus."
click button "Nicht verfügbar (1)"
description checkbox ="Dachlauf" "Lerne Klettern, bevor du über die Dächer läufst."
force-click checkbox ="Dachlauf"
unchecked checkbox ="Dachlauf"
click checkbox /^Leuchtfeuer/
see alertdialog "Das Leuchtfeuer entzünden?"
click in alertdialog button "Abbrechen"
focused checkbox /^Leuchtfeuer/
unchecked checkbox /^Leuchtfeuer/
click checkbox /^Leuchtfeuer/
click in alertdialog button "Wählen"
description checkbox ="Lange Wacht" "Neu Beförderte übernehmen nur eine Pflicht der Wacht."
click checkbox /^Leuchtfeuer/
gone text "Neu Beförderte übernehmen nur eine Pflicht der Wacht."
click checkbox /^Leuchtfeuer/
click in alertdialog button "Wählen"
shot promotion-german
size 390 844
see text "Lerne Klettern, bevor du über die Dächer läufst."
shot promotion-german-phone
size 1440 900
click button "Weiter"
see h2 "Übersicht"
gone region "Das bekommst du"
text region "Berufung" "Wache (Beim Beitritt gewählt)"
text region "Beförderung" "Pfeifen (Beim Beitritt gewählt), Nachtwandeln (Beim Beitritt gewählt)"
text region "Beförderung" "Leuchtfeuer"
click button "Abschliessen"
see h1 "Lio Lantern"
reload
see h1 "Lio Lantern"
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
```

- **Change choices.** Level 2 gives a second rare talent and a third piece, and `Climbing` opens what needed it, here and two steps on.

```steps player
goto /characters
click link ="Lio Lantern"
click button "Change choices"
see h1 "Change choices"
see h2 "Path"
see region "Warden"
click button "Change Warden"
see text "Your path decides what the guild teaches you. Pick one."
click button "Not available (1)"
description radio "Seer" "The guild takes no new seers this year."
click button "Keep Warden"
click button "Next"
see h2 "Lantern"
description group ="Talents" "Rare talents you may learn at level 2: 2."
gone text "At level 2 the number of rare talents you can learn is 2."
click in group "Veteran talents" button "Not available (1)"
description checkbox ="Rooftop run" "Learn climbing before you run the rooftops."
click checkbox /^Climbing/
gone text "Learn climbing before you run the rooftops."
click checkbox /^Rooftop run/
checked checkbox /^Rooftop run/
click button "Next"
see h2 "Training"
description spinbutton "Watch song" "Points spent: 0"
gone text /you can drill at most/
focus button "Increase Watch song"
press "Enter"
see alertdialog "Sing in front of the guild?"
press "Escape"
gone alertdialog
focused button "Increase Watch song"
value spinbutton "Watch song" "0"
fill spinbutton "Watch song" "1"
press "Enter"
see alertdialog "Sing in front of the guild?"
press "Escape"
gone alertdialog
focused spinbutton "Watch song"
value spinbutton "Watch song" "0"
focus button "Increase Watch song"
press "Enter"
click in alertdialog button "Choose"
value spinbutton "Watch song" "1"
click button "Next"
see h2 "Gear"
see text "From the guild store. Pieces you may take at level 2: 3."
gone text "A grapnel needs the talent Climbing."
click checkbox /^Grapnel/
checked checkbox ="Grapnel"
description checkbox ="Rope" "At level 2 the store gives you at most 3 pieces."
shot gear-level-2
click button "Back"
see h2 "Training"
click button "Next"
see h2 "Gear"
see text ="Saved"
```

- **At the width of a phone** and every other width, the step with its locks does not scroll sideways.

```steps player
graphql { myCharacters { id name } }
keep lio myCharacters "Lio Lantern" id
page /characters/<lio>/workflow
size 390 844
see h2 "Gear"
see text "At level 2 the store gives you at most 3 pieces."
shot gear-phone
size 1440 900
```

- **Finish the change,** and the choices are stored.

```steps player
click button "Next"
see h2 "Review"
text region "Gear" "Grapnel"
click button "Finish"
see h1 "Lio Lantern"
reload
see h1 "Lio Lantern"
graphql { myCharacters { name state draft { stepId } } }
answer /climbing/
answer /rooftop-run/
answer /gear:grapnel/
answer /calling:night-captain/
answer /"draft": null/
```

- **The server refuses a locked option** that no page lets through, in the language of the request.

```steps player
graphql mutation { startOwnCharacter(input: { ruleSystemId: "lantern-guild" }) { character { id } errors { ... on Error { message } } } }
keep cheat startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<cheat>", stepId: "review", state: $state, name: "Violet Vex" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"lantern-guild\",\"level\":1,\"values\":{},\"choices\":{\"lantern-guild:path:warden#lantern-colour\":{\"options\":[\"violet\"]}},\"entries\":[{\"id\":\"lantern-guild:path:warden\"}]}"}
refused "Violet glass is reserved for the guild master." graphql mutation { completeCharacterWorkflow(input: { id: "<cheat>", locale: "en" }) { errors { ... on Error { message } } } }
refused "Violettes Glas ist der Gildenmeisterin vorbehalten." graphql mutation { completeCharacterWorkflow(input: { id: "<cheat>", locale: "de" }) { errors { ... on Error { message } } } }
graphql { myCharacters { name status } }
answer /"Violet Vex",\s+"status": "DRAFT"/
```

## Gotchas

- What is not available lies in a closed section, open it with `click button "Not available (n)"` before looking at its cards.
- A checkbox or card is named by its label alone. Its text and the reason of a lock are its description.
- A locked option says it is disabled, so `click` waits for it. `force-click` proves that it does nothing.
- A change is saved 600 ms after the last click, or at once with `Back` and `Next`. A page that is opened again before that misses it.
- A roll on the table that lands on a locked result chooses nothing: the status beside the button names the result and the reason.
- Not driven: the notice `No longer yours: …`, a roll on the table, because its result is random, and a plugin of an
  older version, see `create-spellcaster`.
