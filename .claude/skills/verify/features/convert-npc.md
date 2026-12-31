# Turn an NPC into a character of the group and back

A game master lets an NPC join the group, on its own or played by a player, and makes it an NPC again. The character stays the same both ways.

## Sub-features

- `npc-join` moves the character of an NPC to the characters. The article stays with its text and links it.
- `npc-join-missing` offers to create a character for an NPC without one, or to `Continue` one that is not finished.
- `npc-secrets-stay` keeps the secrets of the article from the player.
- `npc-return` makes it an NPC again at once when nobody plays it.
- `npc-return-asks` asks the player first, who agrees or keeps the character. The game master can withdraw the request.
- `npc-character-panel` shows the character on top of the NPC in the side panel, with the hit points that a fight offers, and opens the character
  there.
- `npc-ally` lets it fight on the side of the group, once.

## How to get to it (user POV)

- Campaign, `NPCs`, an NPC, `Add to the group…` beside the text.
- The same place shows the character afterwards, with `Make an NPC again` or `Withdraw the request`.
- `Actions for <name>` on the card and page of the character: `Open the article`, `Make an NPC again`, `Withdraw the request`. While the
  player has not answered, the page of the character also says `Waiting for <player>`, with the same `Withdraw the request`.
- Command bar on the page of an NPC: `Add to the group…`.

## Driving it with verify.ts

Preconditions: none. The steps make their own campaign with the test plugin `mausritter`.

- **A campaign** with a player, an NPC with a character and one without.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/mausritter
answer /"status": "(imported|updated|unchanged)"/
```

```steps gm
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Harbour Mist", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "The Borrowed Boat", pitch: "Row home.", ruleSystemId: "mausritter", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id } errors { ... on Error { message } } } }
keep boat createCampaign campaign id
graphql mutation { inviteToCampaign(input: { id: "<boat>", invitee: { name: "Paul" }, role: PLAYER }) { campaign { membership { invitations { token } } } errors { ... on Error { message } } } }
keep invited inviteToCampaign campaign membership invitations 0 token
graphql mutation { createArticle(input: { campaignId: "<boat>", name: "Sable Finch", category: PERSON }) { article { id } errors { ... on Error { message } } } }
keep sable createArticle article id
graphql mutation { createArticle(input: { campaignId: "<boat>", name: "Dock Hand", category: PERSON }) { article { id } errors { ... on Error { message } } } }
keep hand createArticle article id
graphql mutation { updateArticle(input: { id: "<sable>", name: "Sable Finch", category: PERSON, status: CANON, references: [], npc: { appearance: "Ink on both sleeves.", secret: "Sells the tide tables." } }) { errors { ... on Error { message } } } }
answer /"errors":\s*null/
graphql mutation { startNpcCharacter(input: { articleId: "<sable>" }) { character { id } errors { ... on Error { message } } } }
keep finch startNpcCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<finch>", stepId: "review", state: $state, name: "Sable Finch" }) { errors { ... on Error { message } } } completeCharacterWorkflow(input: { id: "<finch>", locale: "en" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"mausritter\",\"level\":1,\"values\":{\"str\":9,\"dex\":11,\"wil\":8,\"hp\":3,\"pips\":4},\"choices\":{\"mausritter:body:mouse#attributes\":{\"rolls\":[9,11,8]},\"mausritter:body:mouse#hit-protection\":{\"rolls\":[3]},\"mausritter:body:mouse#pips\":{\"rolls\":[4]},\"mausritter:body:mouse#background\":{\"rolls\":[1,2],\"options\":[\"kitchen-forager\"]}},\"entries\":[{\"id\":\"mausritter:body:mouse\"}]}"}
lacks "\"message\""
```

```steps player
graphql mutation { acceptInvitation(input: { token: "<invited>" }) { errors { ... on Error { message } } } }
answer /"errors":\s*null/
```

- **Without a character** the app offers to create one.

```steps gm
signin
goto /campaigns/<boat>/npcs/<hand>
click button "Add to the group…"
see in dialog "Add Dock Hand to the group" text "This NPC has no character yet"
see in dialog "Add Dock Hand to the group" button "Create character sheet"
gone in dialog "Add Dock Hand to the group" button "Add to the group"
shot join-missing
click in dialog "Add Dock Hand to the group" button "Close"
```

- **It joins without a player,** keeps its text and article and leaves the list of NPCs. `Undo` takes it back.

```steps gm
goto /campaigns/<boat>/npcs/<sable>
click button "Add to the group…"
see in dialog "Add Sable Finch to the group" combobox "Player"
shot join-dialog
click in dialog "Add Sable Finch to the group" button "Add to the group"
see text ="Sable Finch now accompanies the group"
see text ="Accompanies the group"
see text "Ink on both sleeves."
see in region "Behind the screen" text "Sells the tide tables."
gone in list "NPCs" link /^Sable Finch/
see in list "NPCs" link /^Dock Hand/
axe main
shot joined
click button "Undo"
see button "Add to the group…"
settle
click button "Add to the group…"
click in dialog "Add Sable Finch to the group" button "Add to the group"
see text ="Accompanies the group"
settle
goto /campaigns/<boat>/characters
see link ="Sable Finch"
shot character-list
```

- **Back from the menu of the character** without asking anybody.

```steps gm
click button "Actions for Sable Finch"
see menuitem "Open the article"
click menuitem "Make an NPC again"
gone link ="Sable Finch"
settle
goto /campaigns/<boat>/npcs
see in list "NPCs" link /^Sable Finch/
```

- **To a player.** The command bar opens the same dialog.

```steps gm
goto /campaigns/<boat>/npcs/<sable>
see button "Add to the group…"
press "ControlOrMeta+p"
see dialog "Command bar"
type "Add to the group"
click in dialog "Command bar" option /^Add to the group/
click in dialog "Add Sable Finch to the group" combobox "Player"
click option "Paul Player"
see text "It becomes an NPC again only when the player agrees."
click in dialog "Add Sable Finch to the group" button "Add to the group"
see text "Accompanies the group, played by Paul Player"
gone button "Undo"
graphql mutation { setArticleRelease(input: { id: "<sable>", isReleased: true }) { errors { ... on Error { message } } } }
answer /"errors":\s*null/
```

- **The player** has the same character and never the secret.

```steps player
signin
goto /campaigns/<boat>/characters
click link ="Sable Finch"
see h1 "Sable Finch"
graphql { character(id: "<finch>") { name viewerIsOwner } }
answer /"viewerIsOwner": true/
goto /campaigns/<boat>/npcs/<sable>
see text "Ink on both sleeves."
see link ="Sable Finch"
gone text "Sells the tide tables."
gone button "Make an NPC again"
shot article-player
graphql { node(id: "<sable>") { ... on Article { npc { appearance secret } companion { id viewerIsOwner } } } }
answer "Ink on both sleeves."
lacks "Sells the tide tables."
refused /./ graphql mutation { returnCharacterToNpc(input: { id: "<finch>" }) { errors { ... on Error { message } } } }
```

- **In a fight** it stands once, on the side of the group.

```steps gm
goto /campaigns/<boat>/encounters
click link "New encounter"
click in form "New encounter" button "Create"
see h2 "Encounter 1"
click button "Add opponents and allies"
see option /^Dock Hand/
gone option /^Sable Finch/
click option /^Dock Hand/
settle
goto /campaigns/<boat>/sessions
click link "New session"
click in form "New session" button "Create"
see h2 "Session 1"
click link "Run session"
click tab "Characters"
see link ="Sable Finch"
click tab "NPCs"
gone link /^Sable Finch/
click tab "Encounter"
click button ="Encounter"
click option "Encounter 1"
click button "Start the fight"
see list "Fighters of Sable Finch"
settle
shot fight
graphql { node(id: "<boat>") { ... on Campaign { sessions { run { fights { fighters { name side } } } } } } }
answer /"name": "Sable Finch",\s*"side": "ALLY"/
```

- **Asked back.** The game master asks and withdraws, asks again, and the player keeps the character.

```steps gm
goto /campaigns/<boat>/npcs/<sable>
click button "Make an NPC again"
see text "Waiting for Paul Player to agree"
shot asked
click button "Withdraw the request"
click button "Make an NPC again"
see text "Waiting for Paul Player to agree"
refused /./ graphql mutation { answerNpcReturn(input: { id: "<finch>", agrees: true }) { errors { ... on Error { message } } } }
```

```steps player
goto /campaigns/<boat>/characters/<finch>
see text "The game master wants to play Sable Finch as an NPC again"
axe main
shot answer
click button "Keep the character"
gone text "The game master wants to play Sable Finch as an NPC again"
settle
reload
see h1 "Sable Finch"
gone text "The game master wants to play Sable Finch as an NPC again"
```

- **The player agrees.** The character leaves the player and is the sheet of the NPC again.

```steps gm
reload
click button "Make an NPC again"
see text "Waiting for Paul Player to agree"
settle
```

```steps player
reload
click button "Agree"
see h1 "Characters"
gone link ="Sable Finch"
graphql { character(id: "<finch>") { name } }
answer /"character": null/
```

- **Proof.** It is the same character, in one list only.

```steps gm
goto /campaigns/<boat>/characters
see h1 "Characters"
gone link ="Sable Finch"
goto /campaigns/<boat>/npcs/<sable>
see in list "NPCs" link /^Sable Finch/
see button "Add to the group…"
graphql { character(id: "<finch>") { name npcArticleId isCompanion owner { displayName } } campaign(id: "<boat>") { npcs { name } characters { id } } }
answer /"isCompanion": false/
answer /"characters": \[\]/
size 390 844
unscrolled main
shot returned-phone
size 1440 900
```

- **Beside another page** the NPC shows its character on top, and the name opens the character in the panel. This rule system keeps no hit points
  to change outside the sheet, as in a fight.

```steps gm
goto /campaigns/<boat>/npcs/<hand>?tool=details&entry=article%3A<sable>
see in complementary "Tool: Details" h2 "Sable Finch"
text in complementary "Tool: Details" region ="Stat block" "Hit points are on the character sheet"
above in complementary "Tool: Details" region ="Stat block" in complementary "Tool: Details" text "Ink on both sleeves."
unscrolled complementary "Tool: Details"
shot panel-character
settle
click in complementary "Tool: Details" in region ="Stat block" link "Sable Finch"
gone in complementary "Tool: Details" region ="Stat block"
see in complementary "Tool: Details" h2 "Sable Finch"
see h2 "Dock Hand"
unscrolled complementary "Tool: Details"
shot panel-character-sheet
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
```

## Gotchas

- Adding to the group offers `Undo` only while no other player has the character. Asking a player back and withdrawing the request always
  offer it. The way back from a player is theirs to allow.
- A character of the group that never was an NPC has no `Make an NPC again`.
- The article stays in the articles while its character is with the group, only the list of NPCs leaves it out.
