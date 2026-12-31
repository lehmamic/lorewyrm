# Run a world with others

An owner shapes a world, writes its wiki with contributors, lets readers see only what is published, and can hand the world over.

## Sub-features

- `world-settings` changes name, description, color and cover image.
- `world-wiki` writes and publishes articles.
- `world-tree-expansion` opens and closes the whole wiki, also for a reader on a phone.
- `world-contributor` may write and see drafts.
- `world-reader` sees only what is published.
- `world-members` removes a person, with undo, and withdraws an invitation. Who only reads through a campaign can be kept as a direct member.
- `world-transfer` makes another person the owner.
- `world-delete-undo` deletes and restores the world.

## How to get to it (user POV)

- `Worlds` in `Areas`, the section `Worlds` on the dashboard, or `Switch world`.
- Then `Wiki` and `Members` in `World modes`, and the links `World wiki` and `World settings` on the overview.
- Command bar: `Go to world overview`, `Go to world wiki`, `Go to world members`, `Go to world settings`.

## Driving it with verify.ts

Preconditions: a fresh launch. The journey creates a world of its own over MCP.

- **Create** the world.

```steps gm
mcp create_world {"kind":"Own","name":"Ostwyn"}
keep ostwyn id
```

- **Shape it,** write a published article and a draft, and invite.

```steps gm
signin
click in region "Worlds" link /Ostwyn/
click link "World settings"
see h1 "Settings of Ostwyn"
fill in region "General" textbox /^Name/ "Ostmere"
fill in region "General" textbox /^Description/ "Marshes and bells."
click in region "General" button ="Save"
see h1 "Settings of Ostmere"
click in region "Appearance" radio "Emerald"
click button "Save appearance"
settle
reload
value in region "General" textbox /^Name/ "Ostmere"
text in region "General" textbox /^Description/ "Marshes and bells."
click in navigation "World modes" link "Wiki"
see h1 "Wiki"
click button "New article"
fill in form "New article" textbox /^Name/ "The drowned bell"
click in form "New article" button "Create"
see h2 "The drowned bell"
click button ="Edit"
fill textbox "Content" "It rings below the marsh."
click button ="Save"
see text "It rings below the marsh."
click button ="Publish"
see button "Change status: Published"
gone button "Collapse all"
click button "New sub-article"
fill in form "New article" textbox /^Name/ "The bell rope"
click in form "New article" button "Create"
see h2 "The bell rope"
click button ="Publish"
see button "Change status: Published"
see button "Collapse all"
click button "New article"
fill in form "New article" textbox /^Name/ "The hidden ford"
click in form "New article" button "Create"
see h2 "The hidden ford"
click in navigation "World modes" link "Members"
click button "Name or email"
type "player@verify.example"
click option "Invite player@verify.example"
click in region "Invite" button ="Invite"
see in region "Open invitations" text "player@verify.example"
```

- **A contributor** sees the draft and may write.

```steps player
signin
click button "Accept the invitation to Ostmere"
see h1 "Ostmere"
min-width text ="Marshes and bells." 1000
click link "World settings"
see h1 "Settings of Ostmere"
gone region "Danger zone"
click in navigation "World modes" link "Wiki"
click treeitem "The hidden ford"
see button ="Edit"
```

- **Make them a reader.**

```steps gm
reload
click combobox "Role of Paul Player"
click option "Reader"
text combobox "Role of Paul Player" "Reader"
settle
```

- **A reader** sees only the published article, also over MCP.

```steps player
goto /
click in region "Worlds" link /Ostmere/
see h1 "Ostmere"
gone link "World settings"
click in navigation "World modes" link "Wiki"
click in tree "Wiki" text ="The drowned bell"
see text "It rings below the marsh."
gone button ="Edit"
gone treeitem "The hidden ford"
shot reader
mcp list_articles {"worldId":"<ostwyn>"}
answer "The drowned bell"
lacks "The hidden ford"
```

- **The reader closes and opens the wiki** on a phone.

```steps player
size 390 844
touch on
tappable button "Expand all"
tappable button "Collapse all"
disabled button "Expand all"
click button "Collapse all"
gone treeitem "The bell rope"
focused treeitem "The drowned bell"
disabled button "Collapse all"
shot reader-phone-collapsed
click button "Expand all"
see treeitem "The bell rope"
shot reader-phone-expanded
touch off
size 1440 900
```

- **Hand the world over.** The former owner stays as a contributor.

```steps gm
reload
click button "Make owner: Paul Player"
click in alertdialog "Transfer the world to Paul Player?" button "Transfer ownership"
gone region "Invite"
reload
see list "Members"
gone region "Invite"
mcp get_world {"worldId":"<ostwyn>"}
answer /"viewerRole": "Contributor"/
answer "Emerald"
refused "Not allowed" mcp invite_to_world {"worldId":"<ostwyn>","name":"Nobody"}
```

- **The new owner** deletes it, takes that back and deletes it again.

```steps player
goto /
click in region "Worlds" link /Ostmere/
click link "World settings"
click in region "Danger zone" button "Delete world"
see h1 "Worlds"
click button "Undo"
see h1 "Ostmere"
click link "World settings"
click in region "Danger zone" button "Delete world"
see h1 "Worlds"
settle
reload
see h1 "Worlds"
settle
gone link /Ostmere/
```

- **Proof.**

```steps gm
refused "Not found" mcp get_world {"worldId":"<ostwyn>"}
```

## Gotchas

- An invitation to a world always makes a contributor.
- `Delete world` is off while you see campaigns in the world. When it has only campaigns that you cannot see, the button is on and the server
  refuses. That case is not driven.
- Handing over asks first, and there is no undo.
