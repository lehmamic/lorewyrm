# Change and delete a campaign

A game master changes everything about a campaign later, and can delete it and take that back.

## Sub-features

- `settings-basics` changes name and pitch. Kind, rule system and start level stand there too.
- `settings-party` changes the name of the party and the planned players.
- `settings-rhythm` changes how often the group plays.
- `settings-appearance` changes color and cover.
- `campaign-delete-undo` deletes and restores the campaign.

## How to get to it (user POV)

- Overview of the campaign, link `Campaign settings`, or `Open settings` under "Next steps".
- Command bar: `Go to campaign settings`.

## Driving it with verify.ts

Preconditions: a fresh launch. The journey creates a world and a campaign of its own over MCP.

- **Create** the data.

```steps gm
mcp create_world {"kind":"Own","name":"Veyra"}
keep veyra id
mcp create_campaign {"worldId":"<veyra>","name":"The Glass Orchard","ruleSystemId":"dnd-2024"}
keep orchard id
```

- **Change everything.** It survives a reload.

```steps gm
signin
click in region "I lead" link /^The Glass Orchard/
click link "Campaign settings"
see h1 "Settings of The Glass Orchard"
fill in region "Basics" textbox /^Name/ "The Glass Garden"
fill in region "Basics" textbox /^Pitch/ "Trees of glass sing at dusk."
click button "Save basics"
see h1 "Settings of The Glass Garden"
fill in region "Party" textbox /^Party name/ "The Gardeners"
fill in region "Party" textbox /^Planned players/ "Wren"
click in region "Party" button ="Add"
see in region "Party" button "Remove Wren"
click button "Save party"
settle
click in region "Rhythm" radio "Weekly"
see in region "Rhythm" text "Every Friday at"
click button "Save rhythm"
settle
click in region "Appearance" radio "Teal"
upload in region "Appearance" button "Choose image" "src/web/public/apple-touch-icon.png"
see in region "Appearance" button "Replace image"
click button "Save appearance"
settle
reload
see h1 "Settings of The Glass Garden"
text in region "Basics" textbox /^Pitch/ "sing at dusk."
value in region "Party" textbox /^Party name/ "The Gardeners"
see in region "Party" button "Remove Wren"
see in region "Rhythm" text "Every Friday at"
see in region "Appearance" button "Replace image"
shot settings
```

- **Stored.**

```steps gm
mcp get_campaign {"campaignId":"<orchard>"}
answer "The Glass Garden"
answer "The Gardeners"
answer "Weekly"
answer "Teal"
answer /"coverImageId": "[0-9a-f-]+"/
```

- **Not visible to others.**

```steps player
refused "Not found" mcp get_campaign {"campaignId":"<orchard>"}
```

- **Delete it,** take that back and delete it again.

```steps gm
click in region "Danger zone" button "Delete campaign"
see h1 "Campaigns"
gone link /^The Glass Garden/
click button "Undo"
see h1 "The Glass Garden"
click link "Campaign settings"
click in region "Danger zone" button "Delete campaign"
see h1 "Campaigns"
settle
reload
see h1 "Campaigns"
settle
gone link /^The Glass Garden/
refused "Not found" mcp get_campaign {"campaignId":"<orchard>"}
```

## Gotchas

- Every section has its own button and says nothing after saving: `settle` before `reload`.
- `Pitch` is an editor: check it with `text`, not with `value`.
- `Undo` is there for 10 seconds.
- The start level and what it means for a new character belong to `start-at-a-higher-level.md`.
- Not driven: kind and rule system, and the section `New version of the rules`, which is there only while a new major waits, see
  `README.md`.
- The section `Books` belongs to `unlock-books.md`, the section `Rule options` to `rule-options-and-additions.md`. It is only there when the
  rule system has options.
