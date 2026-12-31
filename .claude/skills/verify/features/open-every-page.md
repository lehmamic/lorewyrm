# Open every page

Every page of the app opens with stored data and fits every width from a phone to a large screen. Every print view fits
its paper, A4 and Letter.

## Sub-features

- `pages-shell` opens every route with its heading, without an error and without sideways scrolling.
- `pages-variants` opens the views that a query chooses: a tab, a filter, a search, a tool with an entry.
- `pages-print` shows each print view on A4 and Letter without cut-off content or text under 6 pt, with its number of
  pages.

## How to get to it (user POV)

- Every page is reached by clicks, the other journeys take those ways.
- Every page also has an address: a bookmark, a copied link or a link in a mail opens it directly.

## Driving it with verify.ts

Preconditions: `create-character` has passed on this launch. The journey writes only into a campaign of its own.

`page` tries every width of the web app, 1024 px in the Studio. A page that fails does not stop the pages after it in the same block.
A new route gets one line here, `create-app-routes.test.tsx` fails without it.

- **A campaign with something in it.** `player` runs it, with a session, an encounter, an NPC, the character, two unfinished
  characters and an open invitation.

```steps player
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Every shore", appearance: { color: SLATE } }, kind: CAMPAIGN, name: "Every page", ruleSystemId: "dnd-2024", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: INDIGO } }) { campaign { id } errors { ... on Error { message } } } }
keep every createCampaign campaign id
graphql mutation { createSession(input: { campaignId: "<every>", title: "Night of the lamps" }) { session { id } errors { ... on Error { message } } } }
keep every-session createSession session id
graphql mutation { createEncounter(input: { campaignId: "<every>", title: "Brawl on the pier", sessionId: "<every-session>" }) { encounter { id } errors { ... on Error { message } } } }
keep every-encounter createEncounter encounter id
graphql mutation { createSession(input: { campaignId: "<every>", title: "Night of the ash", date: "2020-01-01T19:00:00" }) { session { id } errors { ... on Error { message } } } }
keep every-played createSession session id
graphql mutation { markSessionPlayed(input: { id: "<every-played>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { addSessionLog(input: { sessionId: "<every-played>", kind: GAME_MASTER, text: "The ash settled on the pier." }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { createArticle(input: { campaignId: "<every>", name: "Night porter", category: PERSON }) { article { id } errors { ... on Error { message } } } }
keep every-npc createArticle article id
graphql { myCharacters { id name } }
keep bruna myCharacters "Bruna Wick" id
graphql mutation { assignCharacter(input: { id: "<bruna>", campaignId: "<every>" }) { character { id } errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { inviteToCampaign(input: { id: "<every>", invitee: { email: "gm@verify.example" }, role: PLAYER }) { campaign { membership { invitations { invitationId token } } } errors { ... on Error { message } } } }
keep invitation inviteToCampaign campaign membership invitations 0 token
keep invitation-id inviteToCampaign campaign membership invitations 0 invitationId
graphql mutation { startCampaignCharacter(input: { campaignId: "<every>" }) { character { id } errors { ... on Error { message } } } }
keep campaign-draft startCampaignCharacter character id
graphql mutation { startOwnCharacter(input: { ruleSystemId: "dnd-2024" }) { character { id } errors { ... on Error { message } } } }
keep own-draft startOwnCharacter character id
```

- **The seed content** of `gm` and the run that the installed rules left behind.

```steps gm
graphql { myWorlds { id name articles { articleId name } } myCampaigns { id name npcs { articleId name } articles { articleId name } statblocks { id name } } }
keep world myWorlds "Thalmere" id
keep wiki myWorlds "Thalmere" articles "Port Ember" articleId
keep gid myCampaigns "The Dimming Lamps" id
keep tallow myCampaigns "The Dimming Lamps" npcs "Tallow" articleId
keep plot myCampaigns "The Dimming Lamps" articles "The first dark night" articleId
keep scene myCampaigns "The Dimming Lamps" articles "Fog on the pier" articleId
keep overview myCampaigns "The Dimming Lamps" articles "Overview" articleId
keep wax myCampaigns "The Dimming Lamps" statblocks "Wax Guard" id
```

```steps admin
graphql { migrationRuns { id } }
keep run migrationRuns 0 id
```

- **The campaign.**

```steps player
signin
page /
page /campaigns
page /campaigns/new
page /campaigns/<every>
shot overview
page /campaigns/<every>/sessions
page /campaigns/<every>/sessions/<every-session>
page /campaigns/<every>/sessions?view=calendar
page /campaigns/<every>/sessions/<every-session>?view=calendar
page /campaigns/<every>/sessions/new
page /campaigns/<every>/sessions/<every-session>/logs/new
page /campaigns/<every>/sessions/<every-session>/run
page /campaigns/<every>/sessions/<every-session>/run?tab=initiative
page /campaigns/<every>/sessions/<every-session>/run?tab=npcs
page /campaigns/<every>/sessions/<every-session>/run?tab=characters
page /campaigns/<every>/story
page /campaigns/<every>/encounters
page /campaigns/<every>/encounters/<every-encounter>
shot encounter
page /campaigns/<every>/encounters?group=scene&played=hide
page /campaigns/<every>/settings
page /campaigns/<every>/members
page /campaigns/<every>/statblocks
page /campaigns/<every>/statblocks/new
page /campaigns/<every>/encounters/new
page /campaigns/<every>/npcs/<every-npc>
```

- **Characters and settings.**

```steps player
page /campaigns/<every>/characters
page /campaigns/<every>/characters/<bruna>
page /campaigns/<every>/characters/<campaign-draft>/workflow
see h2 ="Name"
page /characters
page /characters/<bruna>
page /characters/<bruna>?tab=inventory
page /characters/<own-draft>/workflow
see h2 ="Name"
shot workflow
page /worlds
page /worlds/new
page /settings/profile
page /settings/appearance
page /settings/notifications
page /settings/account
page /settings/app
```

- **The compendium,** with the free rules that a player reads.

```steps player
page /compendium
page /compendium?type=spell&q=e
page /compendium?type=nothing&f.unknown=1&page=abc&system=nothing
page /compendium/entries/dnd-2024%3Aspell%3Aember-dart
page /compendium/books
page /compendium/books/dnd-2024%3Asample-srd/basics/legal
page /campaigns/<every>/compendium
page /campaigns/<every>/compendium/entries/dnd-2024%3Aspell%3Aember-dart
page /campaigns/<every>/compendium/books
page /campaigns/<every>/compendium/books/dnd-2024%3Asample-srd
page /campaigns/<every>/compendium/books/dnd-2024%3Asample-srd/basics/legal
shot reader
```

- **The preparation and the world** of the game master.

```steps gm
signin
page /
page /campaigns/<gid>/plan
page /campaigns/<gid>/plan/<plot>
shot plot
page /campaigns/<gid>/plan/<scene>
page /campaigns/<gid>/plan/new
page /campaigns/<gid>/plan/new?forParent=<plot>&category=SCENE
page /campaigns/<gid>/npcs
page /campaigns/<gid>/npcs/new
page /campaigns/<gid>/npcs/<tallow>
page /campaigns/<gid>/npcs?q=a
page /campaigns/<gid>/npcs?group=parent&parent=none
page /campaigns/<gid>/articles
page /campaigns/<gid>/articles/new
page /campaigns/<gid>/articles/<overview>
page /campaigns/<gid>/statblocks/<wax>
page /worlds/<world>
page /worlds/<world>/settings
page /worlds/<world>/members
page /worlds/<world>/wiki
page /worlds/<world>/wiki/new
page /worlds/<world>/wiki/<wiki>
page /invitations/<invitation>
shot invitation
```

- **A tool beside the page,** with what the address chooses. Close it, the open tool is kept on the device.

```steps gm
page /campaigns/<gid>/npcs/<tallow>?tool=details&entry=compendium%3Adnd-2024%3Aspell%3Aember-dart
see in complementary "Tool: Details" heading "Ember Dart"
page /campaigns/<gid>?tool=details&entry=article%3A<wiki>
see in complementary "Tool: Details" heading "Port Ember"
page /campaigns/<gid>/npcs/<tallow>?tool=details&entry=statblock%3A<wax>
see in complementary "Tool: Details" heading "Wax Guard"
page /campaigns/<gid>/plan?tool=compendium
see complementary "Tool: Compendium"
page /worlds/<world>?tool=compendium&entry=dnd-2024%3Aspell%3Aember-dart
see in complementary "Tool: Compendium" heading "Ember Dart"
shot tool
click in navigation "Tools" button "Compendium"
gone complementary "Tool: Compendium"
```

```steps player
page /campaigns/<every>/npcs/<every-npc>?tool=details&entry=character%3A<bruna>
see in complementary "Tool: Details" heading "Bruna Wick"
click in navigation "Tools" button "Details"
gone complementary "Tool: Details"
```

- **Administration** and every book.

```steps admin
signin
page /admin/books
page /admin/books/dnd-2024%3Asample-book
page /admin/books/dnd-2024%3Asample-book?people=everyone
page /admin/users
page /admin/extensions
page /admin/extensions?kind=packs
page /admin/extensions/plugins/dnd-2024
page /admin/extensions/packs/dnd-2024-sample
page /admin/cleanup
page /admin/cleanup/packs/dnd-2024-sample
page /admin/cleanup/entries/dnd-2024%3Aspell%3Aember-dart
page /admin/cleanup/entries/dnd-2024%3Aspell%3Aember-dart/layers/dnd-2024-sample
page /admin/migrations
page /admin/migrations/<run>
shot migration
page /compendium/books
page /compendium/books/dnd-2024%3Asample-book
page /compendium/books/dnd-2024%3Asample-book/creatures/deep-caves
```

- **What only the Studio has.**

```steps gm on studio
signin
page /settings/agent
page /settings/updates
shot studio-updates
```

- **On paper.** A print view has no app around it. A fighter has no spells, `create-spellcaster` prints the cards of a cleric.

```steps player
goto /characters/<bruna>/print
paper 2 A4
shot sheet
click radio "Letter"
paper 2 Letter
shot sheet-letter
goto /characters/<bruna>/print/spells
see text "This character has no spells"
goto /campaigns/<every>/characters/<bruna>/print
paper 2 A4
click radio "Letter"
paper 2 Letter
goto /campaigns/<every>/characters/<bruna>/print/spells
see text "This character has no spells"
goto /campaigns/<every>/story/print
paper 1 A4
shot story
click radio "Letter"
paper 1 Letter
goto /campaigns/<every>/compendium/print?id=dnd-2024%3Aspell%3Aember-dart
paper 1 A4
shot card
click radio "Letter"
paper 1 Letter
shot card-letter
```

```steps gm
goto /campaigns/<gid>/statblocks/<wax>/print
paper 1 A4
shot statblock-card
click radio "Letter"
paper 1 Letter
shot statblock-card-letter
```

- **Clean up.** The character leaves the campaign, the journeys after this one expect it free.

```steps player
graphql mutation { removeCharacterFromCampaign(input: { id: "<bruna>" }) { character { id } errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { withdrawCampaignInvitation(input: { id: "<every>", invitationId: "<invitation-id>" }) { campaign { id } errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { deleteCharacter(input: { id: "<campaign-draft>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { deleteCharacter(input: { id: "<own-draft>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql { myCharacters { name currentCampaign { name } } }
lacks "Every page"
```

## Gotchas

- `page` checks the heading, the navigation "Areas", "Not found", "Only administrators can open this area", errors and the width, not what
  the page is for. The other journeys prove that. It knows only the English names, and a print view has no navigation: use `goto` and `paper`.
- Redirects and the page for an unknown address have no line: `create-app-routes.test.tsx` covers them, for the administration
  `admin-books.test.tsx`, `admin-users.test.tsx` and `admin-extensions.test.tsx`.
- The campaign `Every page` and its world `Every shore` of `player` stay.
