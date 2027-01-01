# Assign, unlock and read a book

An administrator assigns a licensed book to a person, who unlocks it in a campaign. Everyone in the campaign can then use its entries and read it.
Until then nobody in the campaign can, whatever books they have. Only for a character of their own a person can use the entries of the books
assigned to them.

## Sub-features

- `book-assign` assigns a book to a person.
- `book-unlock` opens it in one campaign.
- `book-entries` shows its entries to the members.
- `book-shelf` shows the readable books with their covers as a tab of the compendium.
- `book-read` reads it by chapter in the full width of the page and searches in it.
- `book-tool` reads it beside the page, with its links to entries and sections.
- `book-heading` jumps to a heading inside a section, from a link in a text, on the page and in the tool.
- `book-administration` shows the covers to an administrator, opens a book with text from the list and leads back.
- `book-revoke` locks it again at once.

## How to get to it (user POV)

- Administrator: `Administration` in `Areas`, then `Books` and a book, or `People`. `Read` in a row, or `Read the book` on the page of a book,
  opens the text. `Back to the administration` leads back.
- Game master: overview, `Campaign settings`, section `Books`.
- Reading: `Compendium`, then the tab `Books`, the tool `Books` beside the page, or the commands `Go to books` and `Open book`. Without a campaign the same way
  shows the free rules, administrators see every book there. In a campaign everyone, also an administrator, sees only the free rules and the
  unlocked books.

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
click in tablist "Entry types" tab "Books"
see tabpanel "Books"
see h1 "Compendium"
see link /Sample Reference Document/
see first link "CC BY 4.0"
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

- **Assign it.** The open rules are not in the list, nobody assigns them. The administrator reads the book from the list and from its page, and
  gets back to where they came from.

```steps admin
signin
click in navigation "Areas" link "Administration"
see h1 "Administration"
text row /Sample Handbook/ "Nobody"
gone link "Sample Reference Document"
picture row /Sample Handbook/ "300x400"
click link ="Read Sample Handbook"
see h1 "Casting spells"
click link "Next: Schools of magic"
see h1 "Schools of magic"
click link "Back to the administration"
url /\/admin\/books$/
click link ="Sample Handbook"
see h2 "Sample Handbook"
click link "Read the book"
see h1 "Schools of magic"
click link "Back to the administration"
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
click in tablist "Entry types" tab "Books"
see link /Sample Handbook/
picture link /Sample Handbook/ "300x400"
shot shelf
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
size 1920 1080
min-width in main article 1100
shot reading-wide
size 1440 900
```

- **Beside the page.** Links in the text open the entry in the details and the section in the books.

```steps player
click in navigation "Campaign modes" link "Compendium"
click in navigation "Tools" button "Books"
picture in complementary "Tool: Books" link /Sample Handbook/ "300x400"
shot tool-shelf
click in complementary "Tool: Books" link /Sample Handbook/
see in complementary "Tool: Books" h3 "Schools of magic"
click in complementary "Tool: Books" link "Previous: Casting spells"
click in complementary "Tool: Books" link "Ember Dart"
see in complementary "Tool: Details" h2 "Ember Dart"
click in navigation "Tools" button "Books"
click in complementary "Tool: Books" link "The deep caves"
see in complementary "Tool: Books" h3 "The deep caves"
shot tool-reading
see h1 "Compendium"
click in complementary "Tool: Books" button "Close"
gone complementary "Tool: Books"
```

- **To a heading.** A link names a heading of another section or of its own. The page opens there and has it in the address, the tool stays on
  the same section and `Back` returns. Look at both shots: the heading is at the top, below the shell or the head of the tool.

```steps player
size 1440 600
goto /campaigns/<campaign>/compendium/books/dnd-2024%3Asample-book/magic/casting
click link "the quiet school"
see h2 "The quiet school"
url /\/magic\/schools#the-quiet-school$/
shot heading-from-another-section
reload
see h2 "The quiet school"
click link "the quiet one"
url /#the-quiet-school$/
click in navigation "Campaign modes" link "Compendium"
click in navigation "Tools" button "Books"
click in complementary "Tool: Books" link /Sample Handbook/
click in complementary "Tool: Books" link "Previous: Casting spells"
click in complementary "Tool: Books" link "the quiet school"
see in complementary "Tool: Books" h4 "The quiet school"
shot heading-in-tool
click in complementary "Tool: Books" button "Back"
see in complementary "Tool: Books" h3 "Casting spells"
click in complementary "Tool: Books" button "Close"
size 1440 900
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

- **An administrator is no exception in a campaign.** The administrator runs a campaign of their own, at level 4 so that creation reaches a
  feat, and creates a character without a player in it. An agent builds its first levels, because they are not what this proves. `Keen Caster` is a
  feat of the book.

```steps admin
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Vault Marsh", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "The Locked Vault", ruleSystemId: "dnd-2024", startLevel: 4, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id } errors { ... on Error { message } } } }
keep vault createCampaign campaign id
graphql { myWorlds { id name } }
keep marsh myWorlds "Vault Marsh" id
mcp list_campaigns
keep vaultuuid "The Locked Vault" id
mcp create_campaign_character {"campaignId":"<vaultuuid>","forCampaign":true}
keep doll characterId
mcp change_character_workflow_step {"characterId":"<doll>","stepId":"app.name","name":"Dorrit Quill"}
mcp change_character_workflow_step {"characterId":"<doll>","stepId":"class","entries":[{"id":"dnd-2024:class:fighter"}]}
mcp change_character_workflow_step {"characterId":"<doll>","stepId":"background","entries":[{"id":"dnd-2024:background:soldier"}]}
mcp change_character_workflow_step {"characterId":"<doll>","stepId":"species","entries":[{"id":"dnd-2024:species:orc"}]}
mcp change_character_workflow_step {"characterId":"<doll>","stepId":"abilities","choices":[{"key":"create#ability-method","options":["standard-array"]}]}
mcp change_character_workflow_step {"characterId":"<doll>","stepId":"abilities","choices":[{"key":"create#standard-array","assign":{"str":15,"dex":10,"con":13,"int":14,"wis":12,"cha":8}},{"key":"dnd-2024:background:soldier#ability-scores","assign":{"str":2,"con":1}}]}
mcp change_character_workflow_step {"characterId":"<doll>","stepId":"class","choices":[{"key":"dnd-2024:class:fighter#skills","entries":["dnd-2024:skill:perception","dnd-2024:skill:survival"]},{"key":"dnd-2024:class:fighter#weapon-mastery-1","entries":["dnd-2024:weapon:battleaxe","dnd-2024:weapon:blowgun","dnd-2024:weapon:club"]},{"key":"dnd-2024:feature:fighter-fighting-style#fighting-style","entries":["dnd-2024:feat:defense"]}]}
mcp change_character_workflow_step {"characterId":"<doll>","stepId":"background","choices":[{"key":"dnd-2024:background:soldier#tool","entries":["dnd-2024:tool:dice"]}]}
mcp change_character_workflow_step {"characterId":"<doll>","stepId":"species","choices":[{"key":"create#languages","entries":["dnd-2024:language:common-sign-language","dnd-2024:language:draconic"]}]}
mcp change_character_workflow_step {"characterId":"<doll>","stepId":"equipment","choices":[{"key":"dnd-2024:class:fighter#equipment","options":["a"]},{"key":"dnd-2024:background:soldier#equipment","options":["b"]},{"key":"create#magic-items-common","entries":["dnd-2024:magic-item:potion-of-climbing"]}]}
mcp change_character_workflow_step {"characterId":"<doll>","stepId":"details","choices":[{"key":"create#alignment","options":["neutral"]}]}
mcp complete_character_workflow {"characterId":"<doll>"}
mcp change_character_workflow_step {"characterId":"<doll>","stepId":"hit-points","choices":[{"key":"level-up#hit-points","options":["average"]}]}
mcp complete_character_workflow {"characterId":"<doll>"}
mcp change_character_workflow_step {"characterId":"<doll>","stepId":"hit-points","choices":[{"key":"level-up#hit-points","options":["average"]}]}
mcp change_character_workflow_step {"characterId":"<doll>","stepId":"features","choices":[{"key":"dnd-2024:class:fighter#subclass","entries":["dnd-2024:subclass:champion"]}]}
mcp complete_character_workflow {"characterId":"<doll>"}
mcp change_character_workflow_step {"characterId":"<doll>","stepId":"hit-points","choices":[{"key":"level-up#hit-points","options":["average"]}]}
graphql { campaign(id: "<vault>") { characters { id } } }
keep dollid campaign characters 0 id
goto /campaigns/<vault>/characters/<dollid>/workflow
see text "Level 4 of 4"
click in list "Steps" button /^Features/
see h2 "Features"
see in group ="Feat" radio /^Alert/
click in group ="Feat" button /^Not available/
see in group ="Feat" radio /^Grappler/
gone in group ="Feat" radio /^Keen Caster/
shot admin-feat-not-offered
refused "not available to this character: Keen Caster" mcp change_character_workflow_step {"characterId":"<doll>","stepId":"features","choices":[{"key":"dnd-2024:class:fighter#feat-4","entries":["dnd-2024:feat:keen-caster"]}]}
```

- **Before the unlock** the campaign shows nothing of the book: compendium, entry, print, bookshelf, reader and MCP. Without a campaign the
  administrator finds and reads it.

```steps admin
goto /campaigns/<vault>/compendium
fill searchbox "Search the compendium" "Cave Toad"
see text "No entries found"
see text "Books that are not unlocked in this campaign are not searched."
goto /campaigns/<vault>/compendium/entries/dnd-2024%3Amonster%3Acave-toad
see h1 "Cave Toad"
see text "This entry is locked"
gone button /^Roll/
goto /campaigns/<vault>/compendium/print?id=dnd-2024%3Amonster%3Acave-toad
see in main text "This entry is locked"
see in main text "Cave Toad"
gone text "A pale toad"
gone article
shot admin-print-locked
goto /campaigns/<vault>/compendium/books
see link /Sample Reference Document/
gone link /Sample Handbook/
fill searchbox "Search in all books" "glimmerpond"
see text "Only the free rules and the books that are unlocked in this campaign are searched."
shot admin-books-before
goto /campaigns/<vault>/compendium/books/dnd-2024%3Asample-srd/creatures/deep-caves
see text "It does not exist, or its book is not unlocked in this campaign."
goto /campaigns/<vault>/compendium/books/dnd-2024%3Asample-book/creatures/deep-caves
see h1 "Not found"
see text "This does not exist or you have no access"
gone h1 "The deep caves"
shot admin-locked-book
mcp search_compendium {"systemId":"dnd-2024","search":"Cave Toad","campaignId":"<vaultuuid>"}
answer "\"totalCount\": 0"
mcp get_compendium_entries {"ids":["dnd-2024:monster:cave-toad"],"campaignId":"<vaultuuid>"}
answer "\"restricted\": true"
lacks "A pale toad"
mcp describe_entry_rolls {"entryId":"dnd-2024:monster:cave-toad","campaignId":"<vaultuuid>"}
answer /^\[\]$/
mcp search_compendium {"systemId":"dnd-2024","search":"Cave Toad"}
answer "A pale toad of the deep caves."
goto /compendium
fill searchbox "Search the compendium" "Cave Toad"
see link "Cave Toad"
goto /compendium/books
see link /Sample Handbook/
goto /compendium/books/dnd-2024%3Asample-book/creatures/deep-caves
see h1 "The deep caves"
```

- **Unlock it** and it is there at once, also for the character. The rules of D&D still lock `Keen Caster`, because no class has `Ember Dart`.

```steps admin
goto /campaigns/<vault>/settings
click in region "Books" switch "Sample Handbook"
settle
goto /campaigns/<vault>/compendium
fill searchbox "Search the compendium" "Cave Toad"
see link "Cave Toad"
goto /campaigns/<vault>/compendium/books
see link /Sample Handbook/
goto /campaigns/<vault>/compendium/books/dnd-2024%3Asample-book/creatures/deep-caves
see h1 "The deep caves"
mcp search_compendium {"systemId":"dnd-2024","search":"Cave Toad","campaignId":"<vaultuuid>"}
answer "A pale toad of the deep caves."
goto /campaigns/<vault>/characters
click link "Continue Dorrit Quill"
see h2 "Features"
click in group ="Feat" button /^Not available/
see in group ="Feat" radio /^Keen Caster/
see in group ="Feat" text ="Needs Intelligence 13 or higher and Ember Dart."
shot admin-feat-listed
refused "'Keen Caster' cannot be taken: Needs Intelligence 13 or higher and Ember Dart." mcp change_character_workflow_step {"characterId":"<doll>","stepId":"features","choices":[{"key":"dnd-2024:class:fighter#feat-4","entries":["dnd-2024:feat:keen-caster"]}]}
```

- **Assigned does not count.** Unlocking assigned the book to the administrator. Locked again, the campaign and the character are without it.

```steps admin
goto /campaigns/<vault>/settings
click in region "Books" switch "Sample Handbook"
settle
goto /campaigns/<vault>/compendium
fill searchbox "Search the compendium" "Cave Toad"
see text "No entries found"
goto /campaigns/<vault>/compendium/books
see link /Sample Reference Document/
gone link /Sample Handbook/
refused "not available to this character: Keen Caster" mcp change_character_workflow_step {"characterId":"<doll>","stepId":"features","choices":[{"key":"dnd-2024:class:fighter#feat-4","entries":["dnd-2024:feat:keen-caster"]}]}
```

- **The start state again:** no character, campaign or world of the administrator, and the book assigned to nobody.

```steps admin
graphql mutation { deleteCharacter(input: { id: "<dollid>" }) { errors { ... on Error { message } } } }
graphql mutation { deleteCampaign(input: { id: "<vault>" }) { errors { ... on Error { message } } } }
graphql mutation { deleteWorld(input: { id: "<marsh>" }) { errors { ... on Error { message } } } }
graphql { myCampaigns { name } myWorlds { name } }
lacks "The Locked Vault"
lacks "Vault Marsh"
goto /admin/books/dnd-2024%3Asample-book
click in group "Ada Admin" switch "Sample Handbook"
see first text "Revoked Sample Handbook from Ada Admin"
settle
click link "All books"
text row /Sample Handbook/ "Nobody"
```

## Gotchas

- An administrator sees every book outside a campaign and in their own characters. Never prove there with `admin` that something is locked.
- When an administrator unlocks a book in a campaign, it is assigned to them as well. Revoke it to get back to the start.
- The administrator only finds people who have signed in once.
- Who has the link to a locked entry still sees its name.
- Revoking keeps the unlock. When the book is assigned again, it is open in the campaign again.
- A book opens where the person read last.
- A book without a cover shows a color and its title. The sample rules have none.
- `order-books` proves that a book without text says so, because its packs bring only entries.
