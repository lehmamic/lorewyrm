# See the theme of a rule system only in its displays

A rule system with a theme colors its own displays: sheet, workflow, stat block and compendium entry. Everything else keeps the look of Lorewyrm.

## Sub-features

- `theme-sheet` a character sheet, with the name in its head, takes surface, accent and heading font of the rule system, the page around it does not.
- `theme-workflow` so does a step of a workflow, its `Back` and `Next` stay those of Lorewyrm.
- `theme-statblock` and `theme-entry` a stat block and a compendium entry, with the actions of Lorewyrm unchanged.
- `theme-link` the popover of a link to a compendium entry, from its name to its text.
- `theme-print` a printed card with the headings of its sections takes the light colors, also in dark mode.
- All of it in dark and light.

## How to get to it (user POV)

- A character under `Characters`, its flow while it is not finished.
- `Plan`, then `Stat blocks` of a campaign, `Print card` on a stat block.
- An entry of the compendium.
- The name of an entry in a text, such as the pitch of a campaign, with the mouse on it.
- `Profile and settings`, then `Settings`, `Appearance` for dark and light.

## Driving it with verify.ts

Preconditions: none. It installs the test plugin `mausritter`, whose theme is invented: parchment, brown lines and a green accent. The neutral accent of
Lorewyrm is blue.

- **A rule system with a theme,** a finished mouse, an unfinished one and a stat block.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/mausritter
answer /"status": "(imported|updated|unchanged)"/
```

```steps gm
graphql mutation { startOwnCharacter(input: { ruleSystemId: "mausritter" }) { character { id } errors { ... on Error { message } } } }
keep pip startOwnCharacter character id
graphql mutation($draft: SaveCharacterDraftInput!, $complete: CompleteCharacterWorkflowInput!) { saveCharacterDraft(input: $draft) { errors { ... on Error { message } } } completeCharacterWorkflow(input: $complete) { errors { ... on Error { message } } } } variables {"draft":{"id":"<pip>","stepId":"review","name":"Pip","state":"{\"systemId\":\"mausritter\",\"level\":1,\"values\":{\"str\":9,\"dex\":11,\"wil\":8,\"hp\":3,\"pips\":4},\"choices\":{\"mausritter:body:mouse#attributes\":{\"rolls\":[9,11,8]},\"mausritter:body:mouse#hit-protection\":{\"rolls\":[3]},\"mausritter:body:mouse#pips\":{\"rolls\":[4]},\"mausritter:body:mouse#background\":{\"rolls\":[1,2],\"options\":[\"kitchen-forager\"]}},\"entries\":[{\"id\":\"mausritter:body:mouse\"}]}"},"complete":{"id":"<pip>"}}
lacks "\"message\""
graphql mutation { startOwnCharacter(input: { ruleSystemId: "mausritter" }) { character { id } errors { ... on Error { message } } } }
keep sprout startOwnCharacter character id
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Burrow Fields", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "Under the hedge", pitch: "Find the Acorn Helmet.", ruleSystemId: "mausritter", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id } errors { ... on Error { message } } } }
keep hedge createCampaign campaign id
graphql mutation { createStatblock(input: { campaignId: "<hedge>", name: "Old Crow", data: "{\"hp\":4,\"armour\":1,\"wants\":\"Shiny buttons\",\"traits\":\"### Habits\\n\\nIt hides buttons under the hedge.\"}" }) { statblock { id } errors { ... on Error { message } } } }
keep crow createStatblock statblock id
```

- **Dark.** The sheet is parchment at night, the page around it is Lorewyrm.

```steps gm
signin
goto /settings/appearance
click radio "Dark"
goto /characters/<pip>
see h1 "Pip"
style h1 "Pip" font-family "Source Serif"
style first link "My characters" font-family "Plus Jakarta Sans"
style button "Profile and settings" --accent "#3b82f6"
style last h2 --surface "#241d14"
style last h2 --accent "#3f7d3a"
shot sheet-dark
goto /characters/<sprout>/workflow
click button "Next"
style button "Next" --accent "#3b82f6"
style first radio --accent "#3f7d3a"
shot workflow-dark
goto /campaigns/<hedge>/statblocks/<crow>
see h2 "Old Crow"
style h1 "Stat blocks" font-family "Plus Jakarta Sans"
style button "New stat block" --accent "#3b82f6"
style h2 "Old Crow" font-family "Source Serif"
style h2 "Old Crow" --surface "#241d14"
style heading "Habits" background-color "rgb(70, 51, 29)"
style heading "Habits" font-family "Source Serif"
style button ="Edit" --accent "#3b82f6"
style link "Print card" --accent "#3b82f6"
shot statblock-dark
click link "Print card"
style article "Old Crow" --header-bg "#e8d6ac"
style heading "Habits" background-color "rgb(232, 214, 172)"
style heading "Habits" font-family "Source Serif"
paper
shot print-dark
goto /compendium/entries/mausritter%3Aitem%3Aacorn-helmet
see h1 "Acorn Helmet"
style h1 "Acorn Helmet" font-family "Plus Jakarta Sans"
style text /^The cap of an acorn/ --surface "#241d14"
style button "Profile and settings" --accent "#3b82f6"
shot entry-dark
goto /campaigns/<hedge>
hover link ="Acorn Helmet"
see text /^The cap of an acorn/
style last text ="Acorn Helmet" --surface "#241d14"
style last text ="Acorn Helmet" font-family "Source Serif"
style text /^The cap of an acorn/ --surface "#241d14"
style link ="Acorn Helmet" --accent "#3b82f6"
shot link-dark
```

- **A section with a label.** The theme of D&D has a heading font, and its header has the color of the card.

```steps gm
goto /
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Stat blocks"
click link /^Wax Guard/
see h2 "Wax Guard"
style h3 "Traits" font-family "Source Serif"
style h3 "Traits" background-color "rgb(23, 23, 25)"
click link "Print card"
see h1 "Print view"
style h3 "Traits" font-family "Source Serif"
style h3 "Traits" background-color "rgb(255, 255, 255)"
shot print-section
```

- **Light.**

```steps gm
goto /settings/appearance
click radio "Light"
goto /characters/<pip>
see h1 "Pip"
style button "Profile and settings" --accent "#2563eb"
style last h2 --surface "#faf3e3"
style last h2 --accent "#2f6b2a"
shot sheet-light
goto /characters/<sprout>/workflow
style button "Next" --accent "#2563eb"
style first radio --accent "#2f6b2a"
shot workflow-light
goto /campaigns/<hedge>/statblocks/<crow>
see h2 "Old Crow"
style button "New stat block" --accent "#2563eb"
style h2 "Old Crow" --surface "#faf3e3"
style button ="Edit" --accent "#2563eb"
shot statblock-light
goto /compendium/entries/mausritter%3Aitem%3Aacorn-helmet
see h1 "Acorn Helmet"
style text /^The cap of an acorn/ --surface "#faf3e3"
shot entry-light
goto /campaigns/<hedge>
hover link ="Acorn Helmet"
style text /^The cap of an acorn/ --surface "#faf3e3"
shot link-light
goto /settings/appearance
click radio "System"
settle
```

- **The theme of D&D,** which the pictures of a pull request need: near black or white cards, red lines and headings, a red accent. A finished
  fighter and one that is still to be made.

```steps gm
graphql mutation { startOwnCharacter(input: { ruleSystemId: "dnd-2024" }) { character { id } errors { ... on Error { message } } } }
keep orla startOwnCharacter character id
graphql mutation($draft: SaveCharacterDraftInput!, $complete: CompleteCharacterWorkflowInput!) { saveCharacterDraft(input: $draft) { errors { ... on Error { message } } } completeCharacterWorkflow(input: $complete) { errors { ... on Error { message } } } } variables {"draft":{"id":"<orla>","stepId":"review","name":"Orla Fenn","state":"{\"systemId\":\"dnd-2024\",\"level\":1,\"values\":{\"str\":15,\"dex\":14,\"con\":13,\"int\":8,\"wis\":10,\"cha\":12},\"choices\":{\"dnd-2024:class:fighter#skills\":{\"entries\":[\"dnd-2024:skill:history\",\"dnd-2024:skill:perception\"]},\"dnd-2024:class:fighter#weapon-mastery-1\":{\"entries\":[\"dnd-2024:weapon:flail\",\"dnd-2024:weapon:greatsword\",\"dnd-2024:weapon:javelin\"]},\"dnd-2024:class:fighter#equipment\":{\"options\":[\"b\"]},\"dnd-2024:feature:fighter-fighting-style#fighting-style\":{\"entries\":[\"dnd-2024:feat:defense\"]},\"dnd-2024:background:soldier#tool\":{\"entries\":[\"dnd-2024:tool:dice\"]},\"dnd-2024:background:soldier#equipment\":{\"options\":[\"b\"]},\"create#alignment\":{\"options\":[\"neutral\"]},\"create#ability-method\":{\"options\":[\"standard-array\"]},\"create#standard-array\":{\"assign\":{\"str\":15,\"dex\":14,\"con\":13,\"int\":8,\"wis\":10,\"cha\":12}},\"create#languages\":{\"entries\":[\"dnd-2024:language:elvish\",\"dnd-2024:language:giant\"]},\"dnd-2024:background:soldier#ability-scores\":{\"assign\":{\"str\":2,\"con\":1}}},\"entries\":[{\"id\":\"dnd-2024:class:fighter\"},{\"id\":\"dnd-2024:background:soldier\"},{\"id\":\"dnd-2024:species:orc\"}]}"},"complete":{"id":"<orla>"}}
lacks "\"message\""
graphql mutation { startOwnCharacter(input: { ruleSystemId: "dnd-2024" }) { character { id } errors { ... on Error { message } } } }
keep nils startOwnCharacter character id
```

```steps gm
goto /settings/appearance
click radio "Dark"
goto /characters/<orla>
see h1 "Orla Fenn"
style h1 "Orla Fenn" font-family "Source Serif"
style button "Profile and settings" --accent "#3b82f6"
style h2 "Hit Points" --surface "#171719"
style h2 "Hit Points" --accent "#d13438"
shot dnd-sheet-dark
click button ="Long rest"
click first button "Change Weapon Mastery"
style in dialog "Change Weapon Mastery" first checkbox --surface "#171719"
settle
shot dnd-change-dark
press "Escape"
click button "Level up"
style first radio --accent "#d13438"
style button "Next" --accent "#3b82f6"
shot dnd-level-up-dark
goto /characters/<orla>
click button "Discard"
goto /characters/<nils>/workflow
click button "Next"
style first radio --accent "#d13438"
style first radio --surface "#171719"
style button "Next" --accent "#3b82f6"
shot dnd-creation-dark
```

```steps gm
goto /settings/appearance
click radio "Light"
goto /characters/<orla>
see h1 "Orla Fenn"
style h1 "Orla Fenn" font-family "Source Serif"
style button "Profile and settings" --accent "#2563eb"
style h2 "Hit Points" --surface "#ffffff"
style h2 "Hit Points" --accent "#b3261e"
shot dnd-sheet-light
click button ="Long rest"
click first button "Change Weapon Mastery"
style in dialog "Change Weapon Mastery" first checkbox --surface "#ffffff"
settle
shot dnd-change-light
press "Escape"
click button "Level up"
style first radio --accent "#b3261e"
style button "Next" --accent "#2563eb"
shot dnd-level-up-light
goto /characters/<orla>
click button "Discard"
goto /characters/<nils>/workflow
style first radio --accent "#b3261e"
style first radio --surface "#ffffff"
style button "Next" --accent "#2563eb"
shot dnd-creation-light
goto /settings/appearance
click radio "System"
settle
```

## Gotchas

- An unfinished level up or change of the choices keeps the sheet from offering a change after a rest, so the journey discards it.
- `mausritter` gives its sections no label, so `Habits` is a heading inside the text. A label is only driven with D&D.
- `style` reads what the browser computed. A custom property such as `--surface` tells which theme an element stands in.
- A second launch is not needed: the upload of an installed version answers `unchanged`.
- Not driven: the printed card of a compendium entry, the preview while a stat block is edited, the side panel, the stat block of an NPC and the printed sheet, which the tests of `@lorewyrm/shared` hold.
- `lorewyrm plugin preview` shows the same theme in creation, level up and the dialog that changes a choice. The tests of `@lorewyrm/plugin-preview` hold it.
