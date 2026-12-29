# Take notes on a character

A player splits the notes of a character by topic and fills each group right on the sheet, like a long text of the person. The rule system
names the groups. Notes that were stored before stand in the first one.

## Sub-features

- `notes-groups` shows each group of the tab with its heading, a pencil or "Add", and a filter that stays in the address.
- `notes-old` shows the notes that were stored before in the group of the plain notes, which offers "Add notes".
- `notes-fill` adds, changes, cancels and empties a group in place, keeps its Markdown and gives the focus back.
- `notes-one-group` saves only the one group, so that a change of another group made elsewhere stays.
- `notes-draft` keeps unsaved text across the tab, the filter and the width.
- `notes-undo` takes a change back.
- `notes-command` opens a group from the command bar.
- `notes-dropped` keeps the text of a group that the rule system no longer names, under its id, until it is emptied.
- `notes-long` says that one group or all together are too long, before saving.
- `notes-read-only` shows a reader and a dead or retired character the filled groups only, without a way to change them.

## How to get to it (user POV)

- The page of a character: the tab with the notes, with a pencil at a filled group and `+ Add` at an empty one.
- Command bar on the page of a character: `Change <name of the group>`.
- The side panel `Details` of a character: from a linked name in a text, or in a running session.
- D&D 5.5e has a single notes field in the tab `Notes`, with the pencil at its heading (`character-pictures`).

## Driving it with verify.ts

Preconditions: none. It installs the invented rule system `salt-ledger` and creates a world and a campaign of its own.

- **Install** the rule system.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/salt-ledger
answer /"status": "(imported|updated|unchanged)"/
```

```steps gm
mcp create_world {"kind":"Own","name":"Reedmouth"}
keep reed id
mcp create_campaign {"worldId":"<reed>","name":"The Note Watch","ruleSystemId":"salt-ledger"}
keep watch id
mcp invite_to_campaign {"campaignId":"<watch>","email":"player@verify.example","locale":"en"}
graphql { myCampaigns { id name } }
keep notes myCampaigns "The Note Watch" id
```

```steps player
signin
size 1440 900
goto /
click button "Accept the invitation to The Note Watch"
see h1 "The Note Watch"
goto /campaigns/<notes>/characters
click button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Wilhelmina Featherstonehaugh-Reedcutter"
click button "Next"
see h2 "Kin"
click radio /^Pitfolk/
click button "Next"
see h2 "About you"
click radio "Ebb"
click button "Next"
see h2 "Review"
settle
click button "Finish"
see h1 "Wilhelmina Featherstonehaugh-Reedcutter"
settle
graphql { myCharacters { id name } }
keep wil myCharacters "Wilhelmina Featherstonehaugh-Reedcutter" id
```

- **Notes of before** stand in the first group. The other groups are empty and offer to add.

```steps player
graphql mutation { changeCharacterPlay(input: { id: "<wil>", patch: "{\"notes\":\"The ferry runs at dawn.\"}" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
goto /campaigns/<notes>/characters/<wil>
click tab "Jottings"
text radiogroup "Filter sections" /^All\s*Loose leaves\s*Debtors\s*Salt routes\s*Omens\s*Secrets$/
see in region "Loose leaves" text "The ferry runs at dawn."
see in region "Loose leaves" button ="Change Loose leaves"
see in region "Debtors" button ="Add Debtors"
see in region "Salt routes" button ="Add Salt routes"
see in region "Omens" button ="Add Omens"
gone button ="Change Debtors"
axe main
shot wide-english
```

- **Fill a group** in place, with Markdown. Only this group is stored, and the focus comes to its pencil.

```steps player
click button ="Add Debtors"
focused textbox "Debtors"
fill textbox "Debtors" "The **miller** owes a lantern."
click button ="Save"
gone textbox "Debtors"
focused button ="Change Debtors"
see in region "Debtors" text ="miller"
reload
text region "Debtors" /The miller owes a lantern\./
graphql { character(id: "<wil>") { play } }
answer /debtors\\":\s*\\"The \*\*miller\*\*/
answer "The ferry runs at dawn."
shot filled
```

- **Cancel** keeps what was there, and the focus comes back to the pencil or to "Add".

```steps player
click button ="Change Debtors"
fill textbox "Debtors" "Never mind."
click button "Cancel"
gone textbox "Debtors"
focused button ="Change Debtors"
click button ="Add Omens"
click button "Cancel"
focused button ="Add Omens"
graphql { character(id: "<wil>") { play } }
lacks "Never mind."
```

- **Undo** takes the change back.

```steps player
click button ="Add Omens"
fill textbox "Omens" "A grey heron at noon."
click button ="Save"
see button ="Change Omens"
click last button "Undo"
see button ="Add Omens"
settle
graphql { character(id: "<wil>") { play } }
lacks "grey heron"
```

- **Two windows.** While a group is open, another one is changed elsewhere. Saving keeps both.

```steps player
click button ="Change Debtors"
fill textbox "Debtors" "The miller paid half."
graphql mutation { changeCharacterPlay(input: { id: "<wil>", patch: "{\"noteGroups\":{\"omens\":\"Red tide at the new moon.\"}}" }) { errors { ... on Error { message } } } }
click button ="Save"
see button ="Change Debtors"
reload
text region "Debtors" "The miller paid half."
text region "Omens" "Red tide at the new moon."
```

- **The filter** shows one group and stays in the address.

```steps player
click radio "Debtors"
url "section=scribblings.debtors"
see region "Debtors"
gone region "Omens"
reload
checked radio "Debtors"
gone region "Omens"
click radio "All"
see region "Omens"
```

- **A draft** survives the tab, the filter and the width.

```steps player
click button ="Add Salt routes"
fill textbox "Salt routes" "Past the reeds."
click tab "Accounts"
gone textbox "Salt routes"
click tab "Jottings"
text textbox "Salt routes" "Past the reeds."
click radio "Omens"
gone textbox "Salt routes"
click radio "All"
text textbox "Salt routes" "Past the reeds."
size 375 812
settle
text textbox "Salt routes" "Past the reeds."
size 1440 900
settle
text textbox "Salt routes" "Past the reeds."
click button "Cancel"
focused button ="Add Salt routes"
```

- **From the command bar**, in another tab: the tab opens with the editor.

```steps player
click tab "Accounts"
press "ControlOrMeta+Shift+p"
see dialog "Command bar"
type "Change Omens"
click in dialog "Command bar" option /Change Omens/
focused textbox "Omens"
url "tab=jottings"
click button "Cancel"
```

- **By keyboard** alone: open, write, save, and the focus comes back.

```steps player
focus button ="Change Omens"
press "Enter"
focused textbox "Omens"
press "ControlOrMeta+a"
type "Red tide at the full moon."
focus button ="Save"
press "Enter"
gone textbox "Omens"
focused button ="Change Omens"
text region "Omens" "Red tide at the full moon."
```

- **Emptied**, the plain notes offer "Add notes" again.

```steps player
click button ="Change Loose leaves"
fill textbox "Loose leaves" ""
click button ="Save"
focused button ="Add notes"
graphql { character(id: "<wil>") { play } }
lacks "ferry"
click button ="Add notes"
fill textbox "Loose leaves" "The ferry runs at dawn."
click button ="Save"
see button ="Change Loose leaves"
```

- **A group the rule system no longer names** stands after the others with its id, and is gone once emptied, with the focus back on the filter. A long id wraps in its chip.

```steps player
graphql mutation { changeCharacterPlay(input: { id: "<wil>", patch: "{\"noteGroups\":{\"allies-and-acquaintances-of-the-lower-salt-pans-and-the-ferries\":\"Mira at the landing.\"}}" }) { errors { ... on Error { message } } } }
reload
see h2 "Earlier group: allies-and-acquaintances-of-the-lower-salt-pans-and-the-ferries"
above region "Omens" region /^Earlier group/
text region /^Earlier group/ "Mira at the landing."
size 320 800
settle
unscrolled main
see radio /^Earlier group/
shot dropped-320-english
size 1440 900
settle
click button /^Change Earlier group/
fill textbox /^Earlier group/ ""
click button ="Save"
gone region /^Earlier group/
gone radio /^Earlier group/
focused radio "All"
graphql { character(id: "<wil>") { play } }
lacks "allies-and-acquaintances"
```

- **Too long**, one group or all together: the page says so at the field and cannot save.

```steps player
click button ="Change Debtors"
fill-times textbox "Debtors" 20001 "x"
see text "1 character too long"
disabled button ="Save"
click button "Cancel"
click button ="Change Loose leaves"
fill-times textbox "Loose leaves" 11600 "é"
click button ="Save"
gone textbox "Loose leaves"
click button ="Add Salt routes"
fill-times textbox "Salt routes" 400 "x"
see text "All groups together are too long. Shorten this group or another one."
disabled button ="Save"
shot too-long
fill textbox "Salt routes" "Short."
gone text "All groups together are too long. Shorten this group or another one."
click button ="Save"
gone textbox "Salt routes"
click button ="Change Loose leaves"
fill textbox "Loose leaves" "The ferry runs at dawn."
click button ="Save"
see button ="Change Loose leaves"
```

- **Narrow and medium,** with a very long word: nothing scrolls sideways, and a finger finds every button.

```steps player
graphql mutation { changeCharacterPlay(input: { id: "<wil>", patch: "{\"noteGroups\":{\"omens\":\"SaltmarshwadersbrinegathererskinsfolkSaltmarshwadersbrinegathererskinsfolkSaltmarshwadersbrinegathererskinsfolk\",\"salt-routes\":null}}" }) { errors { ... on Error { message } } } }
reload
size 768 900
settle
unscrolled main
shot medium-english
size 375 812
touch on
settle
unscrolled main
tappable radio "All"
tappable radio "Loose leaves"
tappable radio "Omens"
tappable button ="Change Loose leaves"
tappable button ="Change Debtors"
tappable button ="Add Salt routes"
tappable button ="Change Omens"
shot narrow-375-english
size 320 800
settle
unscrolled main
tappable button ="Change Omens"
click button ="Change Omens"
unscrolled main
tappable radio "Write"
tappable radio "Preview"
tappable button ="Save"
tappable button "Cancel"
shot narrow-320-editor
click button "Cancel"
click button ="Add Salt routes"
tappable button ="Save"
click button "Cancel"
touch off
size 1440 900
settle
```

- **In German,** dark and light.

```steps player
goto /settings/appearance
click radio "Dark"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<notes>/characters/<wil>?tab=jottings
text radiogroup "Abschnitte filtern" /^Alle\s*Lose Blätter\s*Schuldner\s*Salzwege\s*Vorzeichen\s*Geheimnisse$/
see button ="Lose Blätter ändern"
see button ="Schuldner ändern"
see button ="Salzwege hinzufügen"
axe main
shot wide-german-dark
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
goto /campaigns/<notes>/characters/<wil>?tab=jottings
see h2 "Vorzeichen"
axe main
shot wide-german-light
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
click radio "Dark"
```

- **The side panel** of a running session changes the notes too. A text that is not saved yet is still there after the panel was closed.

```steps gm
mcp create_session {"campaignId":"<watch>","title":"Night at the reeds"}
keep night id
mcp create_encounter {"campaignId":"<watch>","title":"Poachers at the weir","sessionId":"<night>"}
signin
size 1440 900
goto /campaigns/<notes>/sessions
click first link /Night at the reeds/
click link "Run session"
click button "Run initiative: Poachers at the weir"
click button "Start the fight"
click in list "Fighters of Wilhelmina" link /^Wilhelmina/
click in complementary "Tool: Details" tab "Jottings"
text in complementary "Tool: Details" region "Debtors" "The miller paid half."
see in complementary "Tool: Details" region "Omens"
unscrolled in complementary "Tool: Details" region "Omens"
click in complementary "Tool: Details" button "Add Salt routes"
fill in complementary "Tool: Details" textbox "Salt routes" "Low water at dusk"
click in complementary "Tool: Details" button ="Close"
gone complementary "Tool: Details"
click in list "Fighters of Wilhelmina" link /^Wilhelmina/
text in complementary "Tool: Details" textbox "Salt routes" "Low water at dusk"
shot side-panel-kept
click in complementary "Tool: Details" button ="Save"
text in complementary "Tool: Details" region "Salt routes" "Low water at dusk"
settle
reload
click in complementary "Tool: Details" tab "Jottings"
text in complementary "Tool: Details" region "Salt routes" "Low water at dusk"
shot side-panel
click in complementary "Tool: Details" button "Change Salt routes"
fill in complementary "Tool: Details" textbox "Salt routes" ""
click in complementary "Tool: Details" button ="Save"
see in complementary "Tool: Details" button "Add Salt routes"
settle
click in complementary "Tool: Details" button ="Close"
```

- **A retired character** keeps its notes readable and offers nothing to change.

```steps player
goto /campaigns/<notes>/characters/<wil>?tab=jottings
click button "Actions for Wilhelmina"
press "ArrowDown"
press "ArrowRight"
see menuitemradio "Retired"
settle
press "End"
press "Enter"
gone button /^(Change|Add) (notes|Loose leaves|Debtors|Salt routes|Omens)$/
gone region "Salt routes"
text region "Debtors" "The miller paid half."
shot retired
```

## Gotchas

- The editor is a Markdown field without a value: read it with `text`, not `value`.
- The limit of all notes together counts the stored characters, six for each outside plain ASCII, so the journey fills `é`.
- A fellow player reads the sheet without any notes, see `read-the-party.md`. So only a dead or retired character shows notes read only.
- The group `Secrets` after the notes belongs to `keep-secrets.md`.
- `salt-ledger` has no print layout. Its print view shows the plain notes once and no group.
- Not driven: a character that is retired while a group is open and a failed save (component tests), a plugin that drops a group by a new
  version and its migration (server tests).
