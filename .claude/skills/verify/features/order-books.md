# Order the books of a campaign

Two unlocked books can define the same entry differently. The newest book applies, a game master can change the order, and the settings name the entries whose rules differ.

## Sub-features

- `upload-conflicts` names the entries with other rules when a pack is uploaded, also when it only checks.
- `newest-applies` shows the version of the newest book in list, entry and rolls.
- `book-order` orders the books by dragging or with buttons, and goes back to the date.
- `book-conflicts` lists the entries with both versions in the settings.
- `entry-version` opens the version of one book from a link.
- `order-recalculates` calculates a sheet again after the order changed.

## How to get to it (user POV)

- Game master: overview, `Campaign settings`, section `Books`. The order is there as soon as two books are unlocked.
- Versions: the links in the warning there, or those in the answer to an upload.
- `lorewyrm upload` prints the same entries.

## Driving it with verify.ts

Preconditions: `create-character` and `invite-players` have passed on this launch. Run it after 1 to 34 of the order in
`README.md`, because it adds two books, which changes counts in other journeys, and before `clean-up-compendium`, which uploads one of them too.

- **Upload two books.** The armory has no other book to contradict. The almanac names the armor and the toad, but not the spell, whose text alone differs.

```steps admin
http POST /admin/packages @tooling/verify/fixtures/content-packs/dnd-2024-sample-armory
answer "\"status\": \"imported\""
answer /"ruleConflicts": \[\]/
http POST /admin/packages?dryRun=true @tooling/verify/fixtures/content-packs/dnd-2024-sample-almanac
answer "Lamplighter Coat"
answer "Cave Toad"
answer /"shownSource": "sample-almanac"/
answer "/compendium/entries/dnd-2024%3Amonster%3Acave-toad?version=sample-book"
lacks "Frost Veil"
http POST /admin/packages @tooling/verify/fixtures/content-packs/dnd-2024-sample-almanac
answer "\"status\": \"imported\""
answer "Cave Toad"
lacks "Frost Veil"
```

- **Assign the three books.** The armory has no text, so there is nothing to read and the administration says so.

```steps admin
signin
click in navigation "Areas" link "Administration"
click link ="Sample Handbook"
click button "Show everyone"
click in group "Greta Gamemaster" switch "Sample Handbook"
settle
click link "All books"
click link "Sample Almanac"
click button "Show everyone"
click in group "Greta Gamemaster" switch "Sample Almanac"
settle
click link "All books"
text row /Sample Armory/ "No text"
gone link "Read Sample Armory"
click link "Sample Armory"
see text /^This book has no text to read/
gone link "Read the book"
click button "Show everyone"
click in group "Greta Gamemaster" switch "Sample Armory"
settle
```

- **Unlock them.** The newest is at the top, the one without a date at the bottom.

```steps gm
signin
goto /
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click link "Campaign settings"
see h1 "Settings of The Dimming Lamps"
click in region "Books" switch "Sample Armory"
settle
click in region "Books" switch "Sample Almanac"
settle
graphql { myCampaigns { id name hasBookOrder books { name isOpen published } } }
keep campaign myCampaigns "The Dimming Lamps" id
```

`unlock-books` may have left the handbook unlocked, so the mutation makes sure of it without a click that could lock it.

```steps gm
graphql mutation { unlockCampaignBook(input: { campaignId: "<campaign>", bookId: "dnd-2024:sample-book" }) { campaign { id } errors { ... on Error { message } } } }
reload
see in list "Unlocked books" switch "Sample Handbook"
graphql { campaign(id: "<campaign>") { hasBookOrder books { name isOpen } bookConflicts { shownBookName replacedBookName entries { name } } } }
answer /"hasBookOrder": false/
answer /Sample Almanac[\s\S]*Sample Armory[\s\S]*Sample Handbook/
lacks "Frost Veil"
see in region "Books" text "2 entries have different rules in two books"
gone button "Order by date"
shot by-date
```

- **The newest applies.** List, entry, rolls and MCP agree.

```steps player
signin
goto /
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "Compendium"
fill searchbox "Search the compendium" "Cave Toad"
see link "Cave Toad"
click link "Cave Toad"
see h1 "Cave Toad"
see text "A grown toad of the deep caves."
see button "Roll Attack: 1d20+5"
mcp list_campaigns
keep uuid "The Dimming Lamps" id
mcp search_compendium {"systemId":"dnd-2024","search":"Cave Toad","campaignId":"<uuid>"}
answer "A grown toad"
```

- **Both versions.** The warning leads to the replaced one, with its own rolls, and from there to the one that applies.

```steps gm
click button "Sample Almanac replaces Sample Handbook (1)"
see link "Cave Toad in Sample Almanac"
shot conflicts
click link "Cave Toad in Sample Handbook"
see text "This is the version from sample-book"
see text "A pale toad of the deep caves."
see button "Roll Attack: 1d20+3"
shot replaced-version
click link "Show the version that applies"
see text "A grown toad of the deep caves."
gone text "This is the version from"
```

- **A sheet with the coat of the almanac.** Armor class 19: 18 of the coat and 1 for the fighting style Defense.

```steps player
goto /campaigns/<campaign>/characters
click button "Assign my character"
click in dialog "Assign my character" combobox "Character"
click option "Bruna Wick"
click in dialog "Assign my character" button "Assign character"
click link ="Bruna Wick"
see h1 "Bruna Wick"
click tab "Inventory"
click button "Add an item"
type "Lamplighter"
click option /Lamplighter Coat/
see button "Remove Lamplighter Coat"
click switch "Equip Chain Mail"
click switch "Equip Lamplighter Coat"
text region "Overview" /Armor Class\s*19/
settle
reload
text region "Overview" /Armor Class\s*19/
shot coat-of-the-almanac
```

- **Only a game master orders.** The player is refused.

```steps player
refused "does not allow" graphql mutation { orderCampaignBooks(input: { campaignId: "<campaign>", bookIds: ["dnd-2024:sample-book"] }) { campaign { id } errors { ... on Error { message } } } }
```

- **Order them.** With the keyboard, then by dragging. The order survives a reload.

```steps gm
goto /campaigns/<campaign>/settings
see in list "Unlocked books" switch "Sample Armory"
click button "Move Sample Armory up"
see text "Sample Armory moved to position 1 of 3"
see button "Order by date"
press "Tab"
press "Shift+Tab"
press "Enter"
see text "Sample Armory moved to position 2 of 3"
settle
drag in list "Unlocked books" switch "Sample Handbook" onto in list "Unlocked books" switch "Sample Almanac"
see text "Sample Handbook moved to position 1 of 3"
settle
click button "Move Sample Almanac down"
see text "Sample Almanac moved to position 3 of 3"
settle
reload
see button "Sample Handbook replaces Sample Almanac (1)"
see button "Sample Armory replaces Sample Almanac (1)"
graphql { campaign(id: "<campaign>") { hasBookOrder books { name } } }
answer /"hasBookOrder": true/
answer /Sample Handbook[\s\S]*Sample Armory[\s\S]*Sample Almanac/
scroll button "Move Sample Almanac up"
shot own-order
size 390 844
scroll button "Move Sample Almanac up"
shot own-order-phone
size 1440 900
```

- **Proof.** The player gets the other toad, and the open sheet has the coat of the armory: armor class 16. The coat goes again, because
  `clean-up-compendium` expects that nothing uses it.

```steps player
reload
text region "Overview" /Armor Class\s*16/
shot coat-of-the-armory
click button "Remove Lamplighter Coat"
gone button "Remove Lamplighter Coat"
click switch "Equip Chain Mail"
settle
goto /campaigns/<campaign>/compendium/entries/dnd-2024%3Amonster%3Acave-toad
see text "A pale toad of the deep caves."
see button "Roll Attack: 1d20+3"
```

- **A closed version reveals nothing.** Without the almanac its link shows the version that is open, and the warning about it is gone.

```steps gm
click in list "Unlocked books" switch "Sample Almanac"
settle
gone text /different rules in two books/
```

```steps player
goto /campaigns/<campaign>/compendium/entries/dnd-2024%3Amonster%3Acave-toad?version=sample-almanac
see text "The version from sample-almanac is not available to you"
see text "A pale toad of the deep caves."
gone text "A grown toad"
```

- **Back to the date.** The unlocked almanac is on top again.

```steps gm
click in region "Books" switch "Sample Almanac"
settle
click button "Order by date"
settle
reload
gone button "Order by date"
see button "Sample Almanac replaces Sample Handbook (1)"
graphql { campaign(id: "<campaign>") { hasBookOrder } }
answer /"hasBookOrder": false/
```

## Gotchas

- The handbook has no date, so it counts as the oldest.
- The two packs are invented and lie in `tooling/verify/fixtures/content-packs/`, because the server imports everything in
  `src/packages/plugin-api/fixtures/content-packs/` at its start.
- A sheet is calculated again when it is opened, not while it is open.
- An administrator sees every book outside a campaign. Never prove there with `admin` that a version is closed.
- The conflicts that `lorewyrm upload` prints are not driven, `upload-package.test.ts` covers them. `install-rule-system` drives the command with
  a rule plugin.
