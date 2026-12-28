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

- **A section with a label.** The theme of D&D has a heading font and no header line.

```steps gm
goto /
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Stat blocks"
click link /^Wax Guard/
see h2 "Wax Guard"
style h3 "Traits" font-family "Source Serif"
style h3 "Traits" background-color "rgba(0, 0, 0, 0)"
click link "Print card"
see h1 "Print view"
style h3 "Traits" font-family "Source Serif"
style h3 "Traits" background-color "rgba(0, 0, 0, 0)"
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

## Gotchas

- `mausritter` gives its sections no label, so `Habits` is a heading inside the text. A label is only driven with D&D.
- `style` reads what the browser computed. A custom property such as `--surface` tells which theme an element stands in.
- A second launch is not needed: the upload of an installed version answers `unchanged`.
- Not driven: the side panel, the stat block of an NPC and the printed sheet, which the tests of `@lorewyrm/shared` hold. Without a test of its
  own: the level up, and the dialog that changes a choice on the sheet, which takes the theme too.
