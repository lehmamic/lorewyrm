# Describe people of the game master

A game master describes an NPC and gives it a stat block. Once it is published, players see only its harmless side.

## Sub-features

- `npc-create` creates an NPC and describes it.
- `npc-statblock` gives it a stat block.
- `npc-appears` adds the NPC to a plot or a scene from its own page and removes it there, with undo.
- `npc-link` turns names in a text into links that show a preview on hover and open beside the page.
- `npc-ready` marks it as fully prepared, still hidden from players, and filters the list by status.
- `npc-publish` shows it to the players.
- `npc-secrets-hidden` keeps secret and stat block from them.

## How to get to it (user POV)

- Game master: `Plan`, then `NPCs` in `Planning`. Players: `NPCs` in `Campaign modes`. Both: the overview.
- Command bar: `Go to NPCs`, `New NPC`, or the name.
- `New article` with the category `Person`.
- `Used by` on a stat block, or a link in a text.
- Page of the NPC: `Add to a plot or scene` under `Appears in`. The page of a plot or a scene does the same, see `plan-scenes.md`.

## Driving it with verify.ts

Preconditions: `invite-players` and `write-articles` have passed on this launch.

- **Create and describe it.**

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "NPCs"
see h1 "NPCs"
click button "New NPC"
fill in dialog "New NPC" textbox /^Name/ "Captain Brine"
click in dialog "New NPC" button "Create NPC"
see h2 "Captain Brine"
click button ="Edit"
fill textbox "Content" "He drinks with Tallow in Port Ember."
fill textbox "Role" "Smuggler"
fill textbox "Appearance" "A coat that smells of tar."
fill textbox "Secret" "Sells the stolen wicks."
click button ="Save"
see h2 "Captain Brine"
see in region "Behind the screen" text "Sells the stolen wicks."
```

- **Give it a stat block and publish it.** The name of another NPC in the text is a link, with a preview on hover.

```steps gm
click button "Choose a stat block"
fill combobox "Search a stat block" "Wax"
click option /^Wax Guard/
see in region ="Stat block" text /13 \(2d8/
gone text ="NPC"
hover link ="Tallow"
see text ="NPC"
shot preview
click link ="Tallow"
see in complementary "Tool: Details" h2 "Tallow"
click in complementary "Tool: Details" button ="Close"
gone complementary "Tool: Details"
```

- **Mark it ready** and filter the list. The filter is in the URL.

```steps gm
click button "Change status: Draft"
click menuitemradio "Ready"
see button "Change status: Ready"
text in list "NPCs" link /^Captain Brine/ "Ready"
click combobox "Filter by status"
click option ="Ready"
url "status=ready"
reload
see in list "NPCs" link /^Captain Brine/
gone in list "NPCs" link /^Tallow/
shot npc-ready
click combobox "Filter by status"
click option "All statuses"
see in list "NPCs" link /^Tallow/
```

- **Ready stays hidden.**

```steps player
signin
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "NPCs"
see h1 "NPCs"
gone link /^Captain Brine/
graphql { myCampaigns { npcs { name } } }
lacks "Captain Brine"
```

- **Publish it.**

```steps gm
click button ="Publish"
see button "Change status: Published"
text in list "NPCs" link /^Captain Brine/ "Published"
settle
reload
see in region "Behind the screen" text "Sells the stolen wicks."
see in region ="Stat block" text /13 \(2d8/
shot npc-gm
```

- **Where the NPC appears.** It joins a scene from its own page, leaves it and comes back with `Undo`.

```steps gm
click button "Add to a plot or scene"
click option /^The cellar door/
see in list "Appears in" link "The cellar door"
click button "Remove from The cellar door"
gone button "Remove from The cellar door"
click button ="Undo"
see button "Remove from The cellar door"
settle
reload
see in list "Appears in" link "The cellar door"
see button "Remove from The cellar door"
shot npc-appears
```

- **Players** see how it looks, but no secret, no stat block and no link to an NPC they do not know.

```steps player
signin
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "NPCs"
see h1 "NPCs"
gone in list "NPCs" link /^Tallow/
click in list "NPCs" link /^Captain Brine/
see h2 "Captain Brine"
see text "A coat that smells of tar."
gone text "Sells the stolen wicks."
gone region "Behind the screen"
gone region ="Stat block"
gone list "Appears in"
gone button "Add to a plot or scene"
gone link ="Tallow"
gone button ="Edit"
shot npc-player
```

- **Stored.** The server leaves the secret out as well.

```steps gm
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp list_articles {"campaignId":"<campaign>"}
keep npc "Captain Brine" id
mcp get_article {"articleId":"<npc>"}
answer "Sells the stolen wicks."
```

```steps player
mcp get_article {"articleId":"<npc>"}
answer "A coat that smells of tar."
lacks "Sells the stolen wicks."
graphql { myCampaigns { npcs { name role } } }
answer "Captain Brine"
lacks "Tallow"
```

## Gotchas

- `link ="Tallow"` needs the `=`, because the entry in the list starts with the same name.
- The name of a hidden NPC stays readable in the text. Only the link is gone.
- Only the first mention of a name becomes a link, and only from 4 letters on.
- Links typed with `@` or `[[` are not driven.
