# Assign, unlock and read a book

An administrator assigns a licensed book to a person, who unlocks it in a campaign. Everyone in the campaign can then use its entries and read it.

## Sub-features

- `book-assign` assigns a book to a person.
- `book-unlock` opens it in one campaign.
- `book-entries` shows its entries to the members.
- `book-read` reads it by chapter and searches in it.
- `book-revoke` locks it again at once.

## How to get to it (user POV)

- Administrator: `Administration` in `Areas`, then `Books` and a book, or `People`.
- Game master: overview, `Campaign settings`, section `Books`.
- Reading: `Compendium`, then `Books`, or the command `Open book`. Without a campaign the same way shows the free rules, administrators see
  every book.

## Driving it with verify.ts

Preconditions: `invite-players` has passed on this launch.

- **Before.** The player sees neither the book nor its entries.

```steps player
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Compendium"
fill searchbox "Search the compendium" "Cave Toad"
see text "No entries found"
fill searchbox "Search the compendium" "Frost Veil"
see link "Frost Veil"
fill searchbox "Search the compendium" "Keen Caster"
see text "No entries found"
fill searchbox "Search the compendium" "Frost Veil"
see link "Frost Veil"
click link "Frost Veil"
see h1 "Frost Veil"
see text "Open wording."
click in navigation "Campaign modes" link "Compendium"
click in main link "Books"
see h1 "Books"
see link /Sample Reference Document/
see link "CC BY 4.0"
see text "Invented test content."
gone link /Sample Handbook/
shot player-before
```

- The game master has no book to unlock.

```steps gm
signin
goto /
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click link "Campaign settings"
see h1 "Settings of The Dimming Lamps"
see in region "Books" text "No books assigned to you"
```

- **Assign it.** The open rules are not in the list, nobody assigns them.

```steps admin
signin
click in navigation "Areas" link "Administration"
see h1 "Administration"
text row /Sample Handbook/ "Nobody"
gone link "Sample Reference Document"
click link "Sample Handbook"
see text "Not assigned to anyone yet"
click button "Show everyone"
click in group "Greta Gamemaster" switch "Sample Handbook"
settle
click link "All books"
text row /Sample Handbook/ "Greta Gamemaster"
reload
text row /Sample Handbook/ "Greta Gamemaster"
shot assigned
```

- **Assigned is not unlocked.** The player gets the name of an entry at most, and may neither unlock nor list books.

```steps player
graphql { myCampaigns { id name } }
keep campaign myCampaigns "The Dimming Lamps" id
graphql { compendiumEntriesByIds(ids: ["dnd-2024:monster:cave-toad"], campaignId: "<campaign>") { name restricted description } }
answer "\"restricted\": true"
lacks "A pale toad"
refused "does not allow" graphql mutation { unlockCampaignBook(input: { campaignId: "<campaign>", bookId: "dnd-2024:sample-book" }) { campaign { id } errors { ... on Error { message } } } }
refused "Only administrators may do this." graphql { books { name } }
```

- **Unlock it.**

```steps gm
reload
click in region "Books" switch "Sample Handbook"
settle
reload
see in region "Books" switch "Sample Handbook"
shot unlocked
```

- **Proof.** The player has the two entries of the book, the text of the book for a third, and reads the book.

```steps player
click in navigation "Campaign modes" link "Compendium"
reload
fill searchbox "Search the compendium" "Keen Caster"
see link "Keen Caster"
fill searchbox "Search the compendium" "Cave Toad"
see link "Cave Toad"
fill searchbox "Search the compendium" "Frost Veil"
see link "Frost Veil"
click link "Frost Veil"
see text "Book wording."
click in navigation "Campaign modes" link "Compendium"
click in main link "Books"
click link /Sample Handbook/
see h1 "Casting spells"
click link "Next: Schools of magic"
see h1 "Schools of magic"
click in navigation "Contents" button "Creatures"
click in navigation "Contents" link "The deep caves"
see h1 "The deep caves"
fill searchbox "Search in this book" "Evocation"
click in list "Search results" link "Schools of magic"
see h1 "Schools of magic"
reload
see h1 "Schools of magic"
shot reading
```

```steps player
click in navigation "Campaign modes" link "Compendium"
fill searchbox "Search the compendium" "Cave Toad"
see link "Cave Toad"
click link "Cave Toad"
see h1 "Cave Toad"
see button "Roll Attack: 1d20+3"
shot player-after
```

- **Stored.** Only in this campaign.

```steps player
mcp list_campaigns
keep uuid "The Dimming Lamps" id
mcp search_compendium {"systemId":"dnd-2024","search":"Cave Toad","campaignId":"<uuid>"}
answer "A pale toad of the deep caves."
mcp search_compendium {"systemId":"dnd-2024","search":"Cave Toad"}
lacks "A pale toad"
graphql { readableBooks(campaignId: "<campaign>") { name isLicensed } }
answer "Sample Handbook"
```

- **Revoke it.** This also restores the start state for other journeys.

```steps admin
click in navigation "Administration sections" link "People"
click in group "Greta Gamemaster" switch "Sample Handbook"
see first text "Revoked Sample Handbook from Greta Gamemaster"
settle
```

```steps player
reload
see h1 "Cave Toad"
see text "This entry is locked"
gone button /^Roll/
shot locked-again
```

## Gotchas

- An administrator sees every book everywhere. Never prove with `admin` that something is locked.
- The administrator only finds people who have signed in once.
- Who has the link to a locked entry still sees its name.
- Revoking keeps the unlock. When the book is assigned again, it is open in the campaign again.
- A book opens where the person read last.
