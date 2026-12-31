# Make own stat blocks

A game master copies a monster, changes it, prints it as a card and can undo a deletion.

## Sub-features

- `statblock-copy` starts from a monster of the rules.
- `statblock-edit` changes values and notes.
- `statblock-print` prints it, in English or German, on A4 or Letter.
- `statblock-delete-undo` deletes and restores it.
- `statblock-hidden` keeps all of them from players.
- `statblock-all-monsters` reaches every monster by scrolling and says how many there are, also without a text.
- The search of a monster heads its results by the groups of the rule system, where it declares some.

## How to get to it (user POV)

- `Plan`, then `Stat blocks` in `Planning`.
- Command bar: `Go to stat blocks`, `New stat block`, or the name.
- The stat block of an NPC, and the name of a combatant in an encounter.
- MCP: `copy_monster_to_statblock`, and tools that list, get, create, update, delete and restore.

## Driving it with verify.ts

Preconditions: `invite-players` has passed on this launch.

- **Open the book with the monster.** Without it `Cave Toad` is not offered, only the monsters of the SRD. `unlock-books` does the same in the app.

```steps gm
signin
graphql { myCampaigns { id name } }
keep gid myCampaigns "The Dimming Lamps" id
```

```steps admin
graphql { bookOwners(search: "gm@verify.example") { nodes { id email } } }
keep owner bookOwners nodes "gm@verify.example" id
graphql mutation { assignBook(input: { userId: "<owner>", bookId: "dnd-2024:sample-book" }) { errors { ... on Error { message } } } }
```

```steps gm
graphql mutation { unlockCampaignBook(input: { campaignId: "<gid>", bookId: "dnd-2024:sample-book" }) { errors { ... on Error { message } } } }
```

- **Copy a monster and change it.**

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Stat blocks"
see h1 "Stat blocks"
click button "New stat block"
click in form "New stat block" radio "Copy of a monster"
text in form "New stat block" status "matches"
focus in form "New stat block" combobox "Search a monster"
press "End"
settle
press "End"
settle
shot more-monsters
fill in form "New stat block" textbox /^Name/ "Cellar Toad"
fill in form "New stat block" combobox "Search a monster" "Cave Toad"
click in form "New stat block" option /^Cave Toad/
see in form "New stat block" text "Selected: Cave Toad"
shot new-stat-block
click in form "New stat block" button "Create"
see h2 "Cellar Toad"
see link "Copied from the compendium"
click button ="Edit"
fill spinbutton ="Hit points" "19"
fill textbox "Notes" "Lives below the pier."
click button ="Save"
see button ="Edit"
see text ="19"
reload
see text ="19"
see text "Lives below the pier."
text in list "Stat blocks" link /^Cellar Toad/ "CR 1/4"
shot statblock
```

- **Print it, delete it** and take that back.

```steps gm
click link "Print card"
see h1 "Print view"
see button ="Print"
see first text "Cellar Toad"
paper 1 A4
click radio "Letter"
url "paper=letter"
reload
checked radio "Letter"
paper 1 Letter
shot print-letter
click radio "Deutsch"
see heading "Merkmale"
paper 1 Letter
click radio "A4"
paper 1 A4
shot print
graphql { myPreferences { paperFormat } }
answer /"paperFormat":\s*null/
click link "Back"
see h2 "Cellar Toad"
click button ="Delete"
see first text "Cellar Toad deleted"
gone in list "Stat blocks" link /^Cellar Toad/
click button "Undo"
see h2 "Cellar Toad"
see in list "Stat blocks" link /^Cellar Toad/
```

- **Stored,** with the monster it comes from.

```steps gm
graphql { myCampaigns { statblocks { name data copiedFromEntryId } } }
answer "Cellar Toad"
answer /\\"hp\\":\s*19/
answer "dnd-2024:monster:cave-toad"
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp list_statblocks {"campaignId":"<campaign>"}
keep statblock "Cellar Toad" id
```

- **Not visible to players,** neither in the app nor over the API.

```steps player
signin
graphql { myCampaigns { id name statblocks { name } } }
lacks "Cellar Toad"
lacks "Wax Guard"
keep gid myCampaigns "The Dimming Lamps" id
goto /campaigns/<gid>/statblocks
see text "Only the game masters see the stat blocks"
shot statblocks-player
mcp list_statblocks {"campaignId":"<campaign>"}
lacks "Cellar Toad"
refused "Not found" mcp get_statblock {"statblockId":"<statblock>"}
```

- **Close the book again,** as the other journeys expect it.

```steps gm
graphql mutation { lockCampaignBook(input: { campaignId: "<gid>", bookId: "dnd-2024:sample-book" }) { errors { ... on Error { message } } } }
```

```steps admin
graphql mutation { revokeBook(input: { userId: "<owner>", bookId: "dnd-2024:sample-book" }) { errors { ... on Error { message } } } }
```

## Gotchas

- A copy offers the monsters of the SRD and of the books that are unlocked in the campaign.

- Never click `Print`: it opens the dialog of the system.
- The language of the print changes the headings. The copied text stays as it was copied.
- While editing, the preview shows the name as well. Wait for `button ="Edit"` to know that it is saved.
- Not driven: an empty stat block, a `Unique opponent`, the field `Filter stat blocks` and the MCP tools.
