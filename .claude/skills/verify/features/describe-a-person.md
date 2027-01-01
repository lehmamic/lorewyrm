# Describe the person of a character on the sheet

Everything about the person of a character stands in the tab Background, in the groups of the rule system, and is changed right there. Short
details form a grid with one pencil for each group, a long text is edited in place, and the further names of the character are part of their
group.

## Sub-features

- `details-create` asks for the details in the creation, in the same groups and order as the sheet. A field without a group stands first.
  Choices of the step stand above the fields, what is optional says so.
- `details-open` names on the overview the step with an open choice, leads there and offers the draft instead of finishing.
- `details-groups` shows each group with its heading and filters them, with the filter in the address.
- `details-grid` shows every short detail to whoever may edit, an empty one as a dash, and a value of the rules without a pencil.
- `details-dialog` changes the short details of a group in a dialog, only the changed ones, with undo.
- `details-text` adds, changes and empties a long text in place, keeps its line breaks and never cuts it.
- `details-draft` keeps unsaved text across the tab, the filter and the width.
- `details-names` changes the further names in their group, and texts link to them at once.
- `details-refuse` refuses on the server what the page does not offer, and stores nothing.
- `details-blocked` says why nothing can be changed during a level up and for a retired character, and offers the aliases below the sheet.
- `details-read-only` shows a reader what is filled in, without pencil, "Add" or dash.

## How to get to it (user POV)

- The page of a character: the tab `Background`, with a pencil at a group or a text and `+ Add` for a missing text.
- Command bar on the page of a character: `Change <name of the group or the text>`.
- The side panel `Details` of a character: from a linked name in a text, or in a running session.
- The creation of a character, in the step that asks about the person.

## Driving it with verify.ts

Preconditions: none. It installs the invented rule system `salt-ledger` and creates a world and a campaign of its own.

- **Install** the rule system.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/salt-ledger
answer /"status": "(imported|updated|unchanged)"/
```

```steps gm
mcp create_world {"kind":"Own","name":"Saltmarsh"}
keep marsh id
mcp create_campaign {"worldId":"<marsh>","name":"The Salt Watch","ruleSystemId":"salt-ledger"}
keep watch id
mcp invite_to_campaign {"campaignId":"<watch>","email":"player@verify.example","locale":"en"}
mcp invite_to_campaign {"campaignId":"<watch>","email":"admin@verify.example","locale":"en"}
graphql { myCampaigns { id name } }
keep salt myCampaigns "The Salt Watch" id
```

- **Creation** asks for the field without a group first, then for the groups of the sheet, with the same names and order.

```steps player
signin
size 1440 900
goto /
click button "Accept the invitation to The Salt Watch"
see h1 "The Salt Watch"
goto /campaigns/<salt>/characters
click button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Ottoline Quarrelbrook-Saltmarshensdottir"
click button "Next"
see h2 "Kin"
click radio /^Pitfolk/
click button "Next"
see h2 "About you"
above group "Birth tide" textbox "Seal mark"
description group "Keepsake" "Optional"
description textbox "Seal mark" "Optional"
above textbox "Seal mark" group "Person"
above group "Person" group "Tales"
above group "Tales" group "Oath"
above in group "Person" textbox "Age" in group "Person" textbox "Eye colour"
above in group "Tales" textbox "Looks" in group "Tales" textbox "Manner"
above in group "Tales" textbox "Manner" in group "Tales" textbox "Past"
see in group "Person" combobox "Temper"
gone in group "Person" textbox "Seal mark"
size 375 812
touch on
settle
unscrolled main
tappable textbox "Seal mark"
tappable textbox "Age"
tappable textbox "Eye colour"
tappable textbox "Looks"
tappable textbox "Manner"
tappable textbox "Past"
tappable textbox "Oath"
tappable combobox "Temper"
tappable button "Back"
tappable button "Next"
shot creation-375
click combobox "Temper"
tappable option "Not chosen"
tappable option "Calm"
tappable option "Brisk"
tappable option "Wary"
shot creation-375-options
press "Escape"
size 320 800
settle
unscrolled main
tappable button "Back"
tappable button "Next"
shot creation-320
touch off
size 1440 900
settle
fill textbox "Seal mark" "Heron"
fill textbox "Age" "31"
fill textbox "Looks" "Broad shoulders, salt in the braids."
axe main
shot creation
click button "Next"
see h2 "Review"
see button "Save draft"
gone button ="Finish"
click last button /^About you 1 open/
see h2 "About you"
click radio "Flood"
click button "Next"
see h2 "Review"
see text "Everything is chosen"
text region "About you" "Flood"
click button "Finish"
see h1 "Ottoline Quarrelbrook-Saltmarshensdottir"
settle
graphql { myCharacters { id name } }
keep ott myCharacters "Ottoline Quarrelbrook-Saltmarshensdottir" id
```

- **Groups and filter.** Each group has its heading, in the order of the rule system. The filter stays in the address and after a reload.

```steps player
text radiogroup "Filter sections" /^All\s*Kinship\s*Person\s*Tales\s*Oath$/
checked radio "All"
above region "Kinship" region "Person"
above region "Person" region "Tales"
above region "Tales" region "Oath"
see in region "Person" h2 "Person"
see in region "Tales" h2 "Tales"
see in region "Oath" h2 "Oath"
click radio "Tales"
url "section=tales"
see region "Tales"
gone region "Person"
gone region "Kinship"
reload
checked radio "Tales"
see region "Tales"
gone region "Person"
click radio "All"
see region "Person"
```

- **The grid** shows every short detail, an empty one as a dash, and the size of the rules. The block below the sheet is gone.

```steps player
text region "Person" /Age\s*31\s*Size\s*Short and broad\s*Eye colour\s*—\s*Temper\s*—\s*Further names\s*—/
see button ="Change Person"
gone button /^Change (Size|Kinship|Tales)$/
see button "Add Manner"
see button "Add Past"
see button "Add Oath"
see button ="Change Looks"
gone button /^Add Looks/
gone textbox "Aliases"
axe main
shot wide-english
size 375 812
touch on
settle
tappable button "Add Manner"
tappable button "Add Past"
tappable button "Add Oath"
touch off
size 1440 900
settle
```

- **The dialog of a group** asks for its short details and further names, offers "Not chosen" and no size, and stores what changed.

```steps player
click button ="Change Person"
see dialog "Person"
text dialog "Person" "All of this is optional."
value in dialog "Person" textbox "Age" "31"
gone in dialog "Person" textbox "Size"
gone in dialog "Person" textbox "Seal mark"
click in dialog "Person" combobox "Temper"
see option "Not chosen"
click option "Wary"
fill in dialog "Person" textbox "Eye colour" "Green"
axe dialog "Person"
shot dialog
click in dialog "Person" button "Save"
gone dialog "Person"
focused button ="Change Person"
text region "Person" /Eye colour\s*Green\s*Temper\s*Wary/
reload
text region "Person" /Eye colour\s*Green\s*Temper\s*Wary/
graphql { character(id: "<ott>") { state aliases } }
answer /eyes\\":\s*\\"Green/
answer /temper\\":\s*\\"wary/
answer /age\\":\s*\\"31/
answer /seal\\":\s*\\"Heron/
click button ="Change Person"
click in dialog "Person" combobox "Temper"
click option "Not chosen"
click in dialog "Person" button "Save"
gone dialog "Person"
text region "Person" /Temper\s*—/
graphql { character(id: "<ott>") { state aliases } }
lacks "temper"
click last button "Undo"
text region "Person" /Temper\s*Wary/
```

- **A long text in place:** add, cancel, save with a blank line, the focus back on the pencil or "Add".

```steps player
click button "Add Manner"
focused textbox "Manner"
fill textbox "Manner" "Kept to the reeds."
click button "Cancel"
gone textbox "Manner"
focused button "Add Manner"
click button "Add Manner"
value textbox "Manner" ""
fill textbox "Manner" "Counts every sack twice.\n\nNever sits with her back to the tide."
click button "Save"
gone textbox "Manner"
focused button ="Change Manner"
text region "Tales" /Counts every sack twice\.\n\nNever sits/
style text /^Counts every sack twice/ white-space "pre-wrap"
click button "Add Past"
fill textbox "Past" "Born on the **lower pans**.\n\nLeft them at twenty."
click button "Save"
gone textbox "Past"
focused button ="Change Past"
see text ="lower pans"
above text /^Born on the/ text ="Left them at twenty."
reload
text region "Tales" /Counts every sack twice\.\n\nNever sits/
above text /^Born on the/ text ="Left them at twenty."
graphql { character(id: "<ott>") { state aliases } }
answer /manner\\":\s*\\"Counts every sack twice\.\\\\n\\\\nNever sits/
shot texts
```

- **Emptying** a text brings "Add" back. A text that is too long is not cut and cannot be saved.

```steps player
click button ="Change Manner"
fill textbox "Manner" ""
click button "Save"
gone textbox "Manner"
focused button "Add Manner"
graphql { character(id: "<ott>") { state aliases } }
lacks "manner"
click button "Add Manner"
fill textbox "Manner" "Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Then."
see text "5 characters too long"
value textbox "Manner" "Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Then."
disabled button "Save"
shot too-long
click button "Cancel"
graphql { character(id: "<ott>") { state aliases } }
lacks "Speaks slowly."
```

- **A group with one text** of the same name shows the name once, with the pencil at the heading.

```steps player
click button "Add Oath"
fill textbox "Oath" "No sack leaves unweighed."
click in region "Oath" button "Save"
text region "Oath" /^Oath\s*No sack leaves unweighed\.$/
focused button ="Change Oath"
shot one-text
```

- **A draft** survives the tab, the filter and the width.

```steps player
click button "Add Manner"
fill textbox "Manner" "Hums while counting."
click tab "Accounts"
gone textbox "Manner"
click tab "Background"
value textbox "Manner" "Hums while counting."
click radio "Person"
gone textbox "Manner"
click radio "All"
value textbox "Manner" "Hums while counting."
size 375 812
settle
value textbox "Manner" "Hums while counting."
size 1440 900
settle
value textbox "Manner" "Hums while counting."
click button "Cancel"
```

- **The server refuses** what the page does not offer, and stores nothing. Another player finds nothing.

```steps player
refused "The character has no field 'nope' that can be changed." graphql mutation { changeCharacterDetails(input: { id: "<ott>", changes: [{ fieldId: "eyes", text: "Black" }, { fieldId: "nope", text: "x" }] }) { errors { ... on Error { message } } } }
refused "The character has no field 'seal' that can be changed." graphql mutation { changeCharacterDetails(input: { id: "<ott>", changes: [{ fieldId: "eyes", text: "Black" }, { fieldId: "seal", text: "Otter" }] }) { errors { ... on Error { message } } } }
refused "The field 'temper' has no option 'sleepy'." graphql mutation { changeCharacterDetails(input: { id: "<ott>", changes: [{ fieldId: "eyes", text: "Black" }, { fieldId: "temper", text: "sleepy" }] }) { errors { ... on Error { message } } } }
refused "The text of the field 'manner' is longer than 300 characters." graphql mutation { changeCharacterDetails(input: { id: "<ott>", changes: [{ fieldId: "eyes", text: "Black" }, { fieldId: "manner", text: "Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Speaks slowly. Then." }] }) { errors { ... on Error { message } } } }
refused "The field 'eyes' is sent twice." graphql mutation { changeCharacterDetails(input: { id: "<ott>", changes: [{ fieldId: "eyes", text: "Black" }, { fieldId: "eyes", text: "Blue" }] }) { errors { ... on Error { message } } } }
refused "There is no field to change." graphql mutation { changeCharacterDetails(input: { id: "<ott>", changes: [] }) { errors { ... on Error { message } } } }
graphql { character(id: "<ott>") { state aliases } }
answer /eyes\\":\s*\\"Green/
answer /seal\\":\s*\\"Heron/
lacks "Black"
lacks "manner"
```

```steps admin
signin
goto /
click button "Accept the invitation to The Salt Watch"
see h1 "The Salt Watch"
refused "Only the player and the game masters" graphql mutation { changeCharacterDetails(input: { id: "<ott>", changes: [{ fieldId: "eyes", text: "Black" }] }) { errors { ... on Error { message } } } }
```

```steps player
graphql { character(id: "<ott>") { state aliases } }
answer /eyes\\":\s*\\"Green/
lacks "Black"
```

- **Further names** are changed in the dialog of their group. A text of the campaign links to the new name at once, without a reload.

```steps gm
mcp create_article {"campaignId":"<watch>","name":"The third pan","category":"Settlement"}
keep pan id
mcp update_article {"articleId":"<pan>","name":"The third pan","category":"Settlement","content":"Ask for the Lantern Wife at dusk."}
signin
size 1440 900
goto /campaigns/<salt>
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Articles"
click treeitem "The third pan"
see h2 "The third pan"
see text "at dusk."
gone link ="Lantern Wife"
click in navigation "Campaign modes" link "Characters"
click link ="Ottoline Quarrelbrook-Saltmarshensdottir"
see h1 "Ottoline Quarrelbrook-Saltmarshensdottir"
click button ="Change Person"
fill in dialog "Person" textbox "Further names" "Lantern Wife"
press "Enter"
see in dialog "Person" button "Remove Lantern Wife"
click in dialog "Person" button "Save"
gone dialog "Person"
text region "Person" /Further names\s*Lantern Wife/
gone textbox "Aliases"
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Articles"
click treeitem "The third pan"
see h2 "The third pan"
see link ="Lantern Wife"
shot linked-name
```

- **Undo** of a dialog brings back the details and the further names.

```steps player
reload
text region "Person" /Further names\s*Lantern Wife/
click button ="Change Person"
fill in dialog "Person" textbox "Eye colour" "Grey"
fill in dialog "Person" textbox "Further names" "Old Brine"
press "Enter"
click in dialog "Person" button "Save"
gone dialog "Person"
text region "Person" /Eye colour\s*Grey[\s\S]*Lantern Wife, Old Brine/
graphql { character(id: "<ott>") { state aliases } }
answer "Old Brine"
answer /eyes\\":\s*\\"Grey/
click last button "Undo"
text region "Person" /Eye colour\s*Green[\s\S]*Further names\s*Lantern Wife$/
reload
text region "Person" /Eye colour\s*Green[\s\S]*Further names\s*Lantern Wife$/
graphql { character(id: "<ott>") { state aliases } }
lacks "Old Brine"
answer /eyes\\":\s*\\"Green/
```

- **Two windows.** While the dialog is open, another field of the same group is changed elsewhere. Saving keeps both.

```steps player
click button ="Change Person"
fill in dialog "Person" textbox "Age" "32"
graphql mutation { changeCharacterDetails(input: { id: "<ott>", changes: [{ fieldId: "eyes", text: "Hazel" }] }) { errors { ... on Error { message } } } }
click in dialog "Person" button "Save"
gone dialog "Person"
text region "Person" /Age\s*32[\s\S]*Eye colour\s*Hazel/
reload
text region "Person" /Age\s*32[\s\S]*Eye colour\s*Hazel/
graphql { character(id: "<ott>") { state aliases } }
answer /age\\":\s*\\"32/
answer /eyes\\":\s*\\"Hazel/
```

- **A level up blocks.** The tab says why, shows no pencil, the aliases stand below the sheet and the server refuses. Discarding it opens all again.

```steps player
graphql mutation { startCharacterWorkflow(input: { id: "<ott>", workflowId: "level-up" }) { errors { ... on Error { message } } } }
goto /campaigns/<salt>/characters/<ott>
see text "These details cannot be changed while there are changes that are not finished."
text region "Person" /Age\s*32/
text region "Person" /Temper\s*Wary/
gone button /^(Change|Add) (Person|Looks|Manner|Past|Oath)$/
see textbox "Aliases"
shot blocked
refused "Finish the open workflow of this character first." graphql mutation { changeCharacterDetails(input: { id: "<ott>", changes: [{ fieldId: "eyes", text: "Black" }] }) { errors { ... on Error { message } } } }
graphql { character(id: "<ott>") { state aliases } }
lacks "Black"
graphql mutation { discardCharacterWorkflow(input: { id: "<ott>" }) { errors { ... on Error { message } } } }
reload
see button ="Change Person"
see button "Add Manner"
gone text "These details cannot be changed while there are changes that are not finished."
gone textbox "Aliases"
```

- **By keyboard** alone: a text and the dialog, and the focus comes back.

```steps player
focus button "Add Manner"
press "Enter"
focused textbox "Manner"
type "Counts by ear."
press "Tab"
press "Tab"
focused button "Save"
press "Enter"
gone textbox "Manner"
focused button ="Change Manner"
focus button ="Change Person"
press "Enter"
see dialog "Person"
focus in dialog "Person" textbox "Age"
press "ControlOrMeta+a"
type "33"
press "Enter"
gone dialog "Person"
focused button ="Change Person"
text region "Person" /Age\s*33/
press "Enter"
see dialog "Person"
press "Escape"
gone dialog "Person"
focused button ="Change Person"
```

- **Narrow,** with a very long word and a long name: nothing scrolls sideways, and a finger finds every button.

```steps player
graphql mutation { changeCharacterDetails(input: { id: "<ott>", changes: [{ fieldId: "looks", text: "SaltmarshwadersbrinegathererskinsfolkSaltmarshwadersbrinegathererskinsfolkSaltmarshwadersbrinegathererskinsfolk" }, { fieldId: "eyes", text: "SaltmarshwadersbrinegathererskinsfolkSal" }] }) { errors { ... on Error { message } } } }
graphql mutation { changeCharacterAliases(input: { id: "<ott>", aliases: ["Lantern Wife", "Brine", "KeeperofthethirdpanandalltheheronsthatwadeinitsshallowsKeeperofthethirdpanandalltheheronsthatwadeinitsshallows"] }) { errors { ... on Error { message } } } }
reload
text region "Tales" "SaltmarshwadersbrinegathererskinsfolkSaltmarshwadersbrinegathererskinsfolkSaltmarshwadersbrinegathererskinsfolk"
size 768 900
settle
unscrolled main
shot medium-english
size 375 812
touch on
settle
unscrolled main
tappable radio "All"
tappable radio "Kinship"
tappable radio "Person"
tappable radio "Tales"
tappable radio "Oath"
tappable in region "Kinship" button "Pitfolk"
tappable button ="Change Manner"
tappable button ="Change Person"
tappable button ="Change Looks"
tappable button ="Change Past"
tappable button ="Change Oath"
tappable tab "Accounts"
tappable tab "Background"
shot narrow-375-english
size 320 800
settle
unscrolled main
tappable tab "Accounts"
shot narrow-320-english
graphql mutation { changeCharacterDetails(input: { id: "<ott>", changes: [{ fieldId: "eyes", text: "Green" }] }) { errors { ... on Error { message } } } }
reload
click button ="Change Person"
see dialog "Person"
unscrolled dialog "Person"
tappable in dialog "Person" button "Save"
tappable in dialog "Person" button "Cancel"
tappable in dialog "Person" button "Remove Lantern Wife"
tappable in dialog "Person" button "Remove Brine"
shot narrow-320-dialog-names
tappable in dialog "Person" button ="Close"
shot narrow-320-dialog
click in dialog "Person" combobox "Temper"
tappable option "Not chosen"
tappable option "Calm"
tappable option "Brisk"
tappable option "Wary"
shot narrow-320-options
press "Escape"
gone option "Calm"
press "Escape"
gone dialog "Person"
click button ="Change Looks"
unscrolled main
scroll button "Save"
tappable button "Save"
tappable button "Cancel"
tappable textbox "Looks"
shot narrow-320-editor
click button "Cancel"
click button ="Change Past"
unscrolled main
tappable-field textbox "Past"
tappable radio "Write"
tappable radio "Preview"
tappable button "Save"
tappable button "Cancel"
shot narrow-320-markdown
click button "Cancel"
size 375 812
settle
click button ="Change Person"
see dialog "Person"
unscrolled dialog "Person"
tappable in dialog "Person" button "Remove Lantern Wife"
tappable in dialog "Person" button "Remove Brine"
shot narrow-375-dialog-names
tappable in dialog "Person" button ="Close"
tappable in dialog "Person" button "Save"
tappable in dialog "Person" button "Cancel"
tappable in dialog "Person" textbox "Age"
tappable in dialog "Person" textbox "Eye colour"
tappable in dialog "Person" combobox "Temper"
tappable in dialog "Person" textbox "Further names"
tappable-field in dialog "Person" textbox "Further names"
shot narrow-375-dialog
click in dialog "Person" combobox "Temper"
tappable option "Not chosen"
tappable option "Calm"
tappable option "Brisk"
tappable option "Wary"
shot narrow-375-options
press "Escape"
gone option "Calm"
fill in dialog "Person" textbox "Age" "34"
click in dialog "Person" button "Save"
gone dialog "Person"
tappable last button "Undo"
tappable last button "Dismiss"
shot narrow-375-toast
click last button "Undo"
text region "Person" /Age\s*33/
graphql mutation { startCharacterWorkflow(input: { id: "<ott>", workflowId: "level-up" }) { errors { ... on Error { message } } } }
reload
see textbox "Aliases"
unscrolled main
tappable button "Remove Lantern Wife"
tappable button "Remove Brine"
tappable textbox "Aliases"
tappable-field textbox "Aliases"
shot narrow-375-aliases
size 320 800
settle
unscrolled main
tappable-field textbox "Aliases"
shot narrow-320-aliases
size 375 812
settle
graphql mutation { discardCharacterWorkflow(input: { id: "<ott>" }) { errors { ... on Error { message } } } }
reload
see button ="Change Person"
touch off
size 1440 900
```

- **In German,** dark and light, in every width.

```steps player
graphql mutation { changeCharacterDetails(input: { id: "<ott>", changes: [{ fieldId: "looks", text: "Broad shoulders, salt in the braids." }, { fieldId: "eyes", text: "Hazel" }] }) { errors { ... on Error { message } } } }
graphql mutation { changeCharacterAliases(input: { id: "<ott>", aliases: ["Lantern Wife"] }) { errors { ... on Error { message } } } }
goto /settings/appearance
click radio "Dark"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<salt>/characters/<ott>
see h2 "Zur Person"
text radiogroup "Abschnitte filtern" /^Alle\s*Sippe\s*Zur Person\s*Erzählungen\s*Eid$/
text region "Zur Person" /Alter\s*33\s*Größe\s*Klein und breit\s*Augenfarbe\s*Hazel\s*Gemüt\s*Argwöhnisch\s*Weitere Namen\s*Lantern Wife/
see button ="Zur Person ändern"
see button ="Aussehen ändern"
axe main
shot wide-german-dark
click button ="Zur Person ändern"
see dialog "Zur Person"
text dialog "Zur Person" "Alles ist freiwillig."
click in dialog "Zur Person" combobox "Gemüt"
see option "Nicht gewählt"
press "Escape"
axe dialog "Zur Person"
shot dialog-german-dark
press "Escape"
gone dialog "Zur Person"
size 768 900
settle
unscrolled main
shot medium-german-dark
size 375 812
settle
unscrolled main
shot narrow-german-dark
size 1440 900
goto /settings/appearance
click radio "Hell"
goto /campaigns/<salt>/characters/<ott>
see h2 "Zur Person"
axe main
shot wide-german-light
size 375 812
settle
unscrolled main
shot narrow-german-light
size 1440 900
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
goto /campaigns/<salt>/characters/<ott>
see h2 "Person"
axe main
shot wide-english-light
size 768 900
settle
shot medium-english-light
size 1440 900
goto /settings/appearance
click radio "Dark"
page /campaigns/<salt>/characters/<ott>
```

- **The side panel** of a running session shows the details with their pencils, and an empty group with "Add".

```steps player
graphql mutation { changeCharacterDetails(input: { id: "<ott>", changes: [{ fieldId: "oath", text: null }, { fieldId: "temper", text: null }] }) { errors { ... on Error { message } } } }
```

```steps gm
mcp create_session {"campaignId":"<watch>","title":"Night at the pans"}
keep night id
mcp create_encounter {"campaignId":"<watch>","title":"Thieves at the sluice","sessionId":"<night>"}
goto /campaigns/<salt>/sessions
click first link /Night at the pans/
click link "Run session"
click button "Run initiative: Thieves at the sluice"
click button "Start the fight"
click in list "Fighters of Ottoline" link /^Ottoline/
see in complementary "Tool: Details" region "Person"
text in complementary "Tool: Details" region "Person" /^Person\s*Age\s*33\s*Size\s*Short and broad\s*Eye colour\s*Hazel\s*Temper\s*—\s*Further names\s*Lantern Wife$/
see in complementary "Tool: Details" region "Tales"
see in complementary "Tool: Details" button "Change Person"
see in complementary "Tool: Details" button "Add Oath"
unscrolled in complementary "Tool: Details" region "Person"
unscrolled in complementary "Tool: Details" region "Tales"
shot side-panel
click in complementary "Tool: Details" button ="Close"
```

- **Print** has no further names.

```steps player
goto /campaigns/<salt>/characters/<ott>/print
see h1 "Print view"
text region "Character sheet" /Broad shoulders/
gone text "Further names"
gone text "Lantern Wife"
shot print
paper 1 A4
```

- **A retired character** says why nothing can be changed.

```steps player
goto /campaigns/<salt>/characters/<ott>
click button "Actions for Ottoline"
press "ArrowDown"
press "ArrowRight"
see menuitemradio "Retired"
focused menuitemradio "Active"
settle
press "End"
focused menuitemradio "Retired"
press "Enter"
see text "These details cannot be changed for a dead or retired character."
gone button /^(Change|Add) (Person|Looks|Manner|Past|Oath)$/
see textbox "Aliases"
text region "Person" /Age\s*33/
shot retired
refused "Set this character to active first." graphql mutation { changeCharacterDetails(input: { id: "<ott>", changes: [{ fieldId: "eyes", text: "Black" }] }) { errors { ... on Error { message } } } }
graphql { character(id: "<ott>") { state aliases } }
lacks "Black"
```

## Gotchas

- On the server whoever may read a character may also edit it, so there is no game master who only reads on the page of a character. A
  retired character is not the view of a reader: it keeps the dashes and says why nothing can be changed. A component test proves the reader.
- `text` with a string joins white space. Line breaks are proven with a regular expression.
- The head of the side panel shortens a long name with an ellipsis, so only the groups in it are checked for width.
- `salt-ledger` has no print layout, its print view shows the sections of the sheet.
- A group with one text of the same name has one heading, so its name is not repeated above the text.
- The size is a value of the rules and every kin has one. An empty value of the rules is proven by the component test, not here.
- A required choice that a finished character never made is in `fill-a-gap`.
- Not driven: a dead character and a character whose migration is on hold (server and component tests), the command bar (component test).
