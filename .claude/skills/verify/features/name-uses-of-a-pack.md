# Read the name of a use that a content pack brings

A content pack can bring uses that the rule system does not know. The player reads them under the name of the pack in the own language, never under
their key, and a name of the rule system wins over one of a pack.

## Sub-features

- `pack-use-sheet` names the use in the list of resources and at the action that spends it.
- `pack-use-rest` names it in the list of what a rest gives back.
- `pack-use-print` names it in the print view.
- `pack-use-plugin-wins` keeps the name of the rule system for a key that the pack names too.
- `pack-use-mcp` names it in the answer of `get_character_play` in both languages.

## How to get to it (user POV)

- The page of a character, at the resources and the actions.
- A rest button on the sheet, when the rest gives back only a part.
- `Actions for <name>`, then `Print character sheet`.
- An agent: `get_character_play`.

## Driving it with verify.ts

Preconditions: none. It installs the invented rule system `salt-barge` and the invented pack `salt-barge-lamps`.

```steps admin
http POST /admin/packages @tooling/verify/fixtures/plugins/salt-barge
answer /"status": "(imported|unchanged)"/
http POST /admin/packages @tooling/verify/fixtures/content-packs/salt-barge-lamps
answer /"status": "(imported|updated|unchanged)"/
```

- **A lamp hand** reads the names of the pack. `grit` has a name in the rule system, which wins over `Nerve` of the pack.

```steps player
signin
click in navigation "Areas" link "My characters"
click button "Create character"
click in dialog "New character" combobox /Rule system/
click option "Salt Barge (fixture)"
click in dialog "New character" button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Tilda Wade"
click button "Next"
see h2 "Post"
click radio /^Lamp hand/
click button "Next"
see h2 "Review"
click button "Finish"
see h1 "Tilda Wade"
see in region "Stores" checkbox "Lantern charges: use 1"
see in region "Stores" checkbox "Tide bells: use 1"
see in region "Stores" checkbox "Grit: use 1"
see in listitem "Signal the shore" checkbox "Lantern charges: use 1"
gone text /lanternCharges|tideBells|Nerve/
axe main
shot sheet
graphql { myCharacters { id name } }
keep tilda myCharacters "Tilda Wade" id
```

- **A rest** that gives back only a part lists what comes back by name.

```steps player
click in region "Stores" checkbox "Lantern charges: use 2"
click in region "Stores" checkbox "Tide bells: use 2"
click button ="Night"
see in dialog "Night" region "You get back"
see in region "You get back" text "Lantern charges"
see in region "You get back" text "Tide bells"
gone text /lanternCharges|tideBells/
axe dialog "Night"
shot rest
click in dialog "Night" button "Cancel"
```

- **The print view** names them too.

```steps player
click button "Actions for Tilda Wade"
click menuitem "Print character sheet"
see h1 "Print view"
see first text /Lantern charges/
see first text /Tide bells/
gone text /lanternCharges|tideBells/
shot print-en
click radio "Deutsch"
see first text /Laternenladungen/
see first text /Gezeitenglocken/
gone text /lanternCharges|tideBells|Nerven/
shot print-de
```

- **An agent** gets the names in the language it asks for.

```steps player
mcp list_my_characters
keep tildaPlain "Tilda Wade" id
mcp get_character_play {"characterId":"<tildaPlain>","locale":"en"}
answer "Lantern charges"
answer "Tide bells"
answer "Grit"
lacks "Nerve"
lacks /"label":\s*"(lanternCharges|tideBells)"/
mcp get_character_play {"characterId":"<tildaPlain>","locale":"de"}
answer "Laternenladungen"
answer "Gezeitenglocken"
answer "Schneid"
lacks "Nerven"
lacks /"label":\s*"(lanternCharges|tideBells)"/
```

- **German.**

```steps player
goto /settings/appearance
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /characters/<tilda>
see in region "Vorrat" checkbox "Laternenladungen: Anwendung 1"
see in listitem "Zum Ufer blinken" checkbox "Laternenladungen: Anwendung 1"
see in region "Vorrat" checkbox "Schneid: Anwendung 1"
gone text /lanternCharges|tideBells|Nerven/
click button ="Nacht"
see in region "Du bekommst zurück" text "Laternenladungen"
see in region "Du bekommst zurück" text "Gezeitenglocken"
shot rest-german
click in dialog "Nacht" button "Abbrechen"
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
```

## Gotchas

- The preview of `lorewyrm plugin preview --with` is not driven. `preview-app.test.tsx` covers it.
