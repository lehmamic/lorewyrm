# Read the characters of the party

A player sees the characters of everybody in the campaign and reads their sheets, without changing them. Private things stay private.

## Sub-features

- `party-list` lists the characters of all players, the own ones first, each with its player.
- `party-sheet` opens the whole sheet of a fellow player without menu, rolls, rests, level up or fields.
- `party-notes` keeps the notes and note groups from everybody but the player and the game masters.
- `party-refused` refuses every change over GraphQL and MCP offers none.
- `party-private` hides drafts, an open level up and characters without a player.
- `party-former` still shows dead and retired characters.
- `party-end` ends the access when the character leaves the campaign.

## How to get to it (user POV)

- Campaign, `Characters`, then the name.
- Campaign, `Members`, then a character below its player.
- A linked name in an article or a session log, and `Open character` in the command bar.
- An agent uses `list_campaign_characters` and `get_character`.

## Driving it with verify.ts

Preconditions: a fresh launch, or the journeys 1 to 52 passed. The journey creates a world and a campaign of its own.

- **Prepare** a campaign with two players, `player` and `admin`, and a character without a player.

```steps gm
mcp create_world {"kind":"Own","name":"Heron Coast"}
keep coast id
mcp create_campaign {"worldId":"<coast>","name":"The Quiet Party","ruleSystemId":"dnd-2024"}
keep quiet id
graphql { myCampaigns { id name } }
keep party myCampaigns "The Quiet Party" id
graphql mutation { inviteToCampaign(input: { id: "<party>", invitee: { name: "Paul" }, role: PLAYER }) { campaign { membership { invitations { token } } } errors { ... on Error { message } } } }
keep first inviteToCampaign campaign membership invitations 0 token
```

```steps player
graphql mutation { acceptInvitation(input: { token: "<first>" }) { errors { ... on Error { message } } } }
```

```steps gm
graphql mutation { inviteToCampaign(input: { id: "<party>", invitee: { name: "Ada" }, role: PLAYER }) { campaign { membership { invitations { token } } } errors { ... on Error { message } } } }
keep second inviteToCampaign campaign membership invitations 0 token
graphql mutation { startCampaignCharacter(input: { campaignId: "<party>", ownerId: null }) { character { id } errors { ... on Error { message } } } }
keep nobody startCampaignCharacter character id
```

```steps admin
graphql mutation { acceptInvitation(input: { token: "<second>" }) { errors { ... on Error { message } } } }
graphql mutation { startCharacter(input: { campaignId: "<party>", workflowId: "create" }) { character { id } errors { ... on Error { message } } } }
keep sora startCharacter character id
```

- **A draft** is not there for the other player.

```steps player
signin
goto /campaigns/<party>/characters
see text "No characters yet"
graphql { character(id: "<sora>") { name } }
answer /"character":\s*null/
```

- **Finish both characters.** The first one is hurt and has notes and a level up that is not finished.

```steps admin
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<sora>", stepId: "details", state: $state, name: "Sora Reed" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"dnd-2024\",\"level\":1,\"values\":{\"str\":10,\"dex\":10,\"con\":10,\"int\":10,\"wis\":10,\"cha\":10},\"choices\":{\"create#alignment\":{\"options\":[\"neutral\"]},\"dnd-2024:class:monk#skills\":{\"entries\":[\"dnd-2024:skill:acrobatics\",\"dnd-2024:skill:athletics\"]},\"dnd-2024:class:monk#tool\":{\"entries\":[\"dnd-2024:tool:alchemists-supplies\"]},\"create#languages\":{\"entries\":[\"dnd-2024:language:common-sign-language\",\"dnd-2024:language:draconic\"]},\"dnd-2024:feat:magic-initiate-cleric#cantrips\":{\"entries\":[\"dnd-2024:spell:guidance\",\"dnd-2024:spell:light\"]},\"dnd-2024:feat:magic-initiate-cleric#spellcasting-ability\":{\"options\":[\"int\"]},\"create#ability-method\":{\"options\":[\"roll\"]},\"create#rolled-scores\":{\"rolls\":[12,16,12,10,16,10],\"assign\":{\"str\":12,\"dex\":16,\"con\":12,\"int\":10,\"wis\":16,\"cha\":10}},\"dnd-2024:background:acolyte#ability-scores\":{\"assign\":{\"cha\":2,\"int\":1}},\"dnd-2024:feat:magic-initiate-cleric#level-1-spell\":{\"entries\":[\"dnd-2024:spell:guiding-bolt\"]},\"dnd-2024:class:monk#equipment\":{\"options\":[\"a\"]},\"dnd-2024:background:acolyte#equipment\":{\"options\":[\"b\"]}},\"entries\":[{\"id\":\"dnd-2024:class:monk\"},{\"id\":\"dnd-2024:background:acolyte\"},{\"id\":\"dnd-2024:species:dwarf\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<sora>" }) { errors { ... on Error { message } } } }
answer /"errors":\s*null/
graphql mutation($patch: String!) { changeCharacterPlay(input: { id: "<sora>", patch: $patch }) { errors { ... on Error { message } } } } variables {"patch":"{\"used\":{\"hitPoints\":3},\"notes\":\"Heir of the drowned house\",\"noteGroups\":{\"bonds\":\"The brother lives\"}}"}
answer /"errors":\s*null/
graphql mutation { startCharacterWorkflow(input: { id: "<sora>", workflowId: "level-up" }) { errors { ... on Error { message } } } }
answer /"errors":\s*null/
mcp list_my_characters
keep soraPlain "Sora Reed" id
```

```steps player
graphql mutation { startCharacter(input: { campaignId: "<party>", workflowId: "create" }) { character { id } errors { ... on Error { message } } } }
keep iven startCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<iven>", stepId: "details", state: $state, name: "Iven Marsh" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"dnd-2024\",\"level\":1,\"values\":{\"str\":10,\"dex\":10,\"con\":10,\"int\":10,\"wis\":10,\"cha\":10},\"choices\":{\"create#alignment\":{\"options\":[\"neutral\"]},\"dnd-2024:class:monk#skills\":{\"entries\":[\"dnd-2024:skill:acrobatics\",\"dnd-2024:skill:athletics\"]},\"dnd-2024:class:monk#tool\":{\"entries\":[\"dnd-2024:tool:alchemists-supplies\"]},\"create#languages\":{\"entries\":[\"dnd-2024:language:common-sign-language\",\"dnd-2024:language:draconic\"]},\"dnd-2024:feat:magic-initiate-cleric#cantrips\":{\"entries\":[\"dnd-2024:spell:guidance\",\"dnd-2024:spell:light\"]},\"dnd-2024:feat:magic-initiate-cleric#spellcasting-ability\":{\"options\":[\"int\"]},\"create#ability-method\":{\"options\":[\"roll\"]},\"create#rolled-scores\":{\"rolls\":[12,16,12,10,16,10],\"assign\":{\"str\":12,\"dex\":16,\"con\":12,\"int\":10,\"wis\":16,\"cha\":10}},\"dnd-2024:background:acolyte#ability-scores\":{\"assign\":{\"cha\":2,\"int\":1}},\"dnd-2024:feat:magic-initiate-cleric#level-1-spell\":{\"entries\":[\"dnd-2024:spell:guiding-bolt\"]},\"dnd-2024:class:monk#equipment\":{\"options\":[\"a\"]},\"dnd-2024:background:acolyte#equipment\":{\"options\":[\"b\"]}},\"entries\":[{\"id\":\"dnd-2024:class:monk\"},{\"id\":\"dnd-2024:background:acolyte\"},{\"id\":\"dnd-2024:species:dwarf\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<iven>" }) { errors { ... on Error { message } } } }
answer /"errors":\s*null/
```

- **The list.** The own character is first although it is newer, and only it has actions.

```steps player
goto /settings/appearance
click radio "Dark"
goto /campaigns/<party>/characters
text first listitem "Iven Marsh"
text list "Characters" "Your character"
text list "Characters" "Played by Ada Admin"
see button "Actions for Iven Marsh"
gone button "Actions for Sora Reed"
gone link "Continue"
gone link ="Unnamed character"
axe main
shot party-list
```

- **The sheet** has every value and nothing to press that changes or rolls.

```steps player
click link ="Sora Reed"
see h1 "Sora Reed"
see text "Played by Ada Admin"
text region "Overview" /Armor Class\s*16/
text region "Hit Points" "Hit Points: 7 of 10"
gone button /^(Actions for|Roll|Change|Add|Damage|Heal|Short rest|Long rest|Level up|Continue|Discard)/
gone spinbutton "Amount"
gone switch
gone text "not finished yet"
gone text "Heir of the drowned house"
axe main
shot party-sheet
click tab "Inventory"
gone switch
gone button /^(Add|Remove|Change)/
shot party-inventory
size 375 812
settle
shot party-phone
size 1440 900
page /campaigns/<party>/characters/<sora>
```

- **The print view** opens for a member too, by its address only, and leaves the notes out.

```steps player
goto /campaigns/<party>/characters/<sora>/print
see h1 "Print view"
text region "Page 1" "Sora Reed"
gone text "Heir of the drowned house"
shot party-print
goto /campaigns/<party>/characters/<sora>
see h1 "Sora Reed"
```

- **The server** leaves out the notes and the open level up, and refuses changes.

```steps player
graphql { character(id: "<sora>") { name play viewerCanEdit draft { stepId } } }
answer "hitPoints"
lacks "drowned"
lacks "brother"
answer /"draft":\s*null/
mcp get_character {"characterId":"<soraPlain>"}
answer "Sora Reed"
lacks "drowned"
lacks "brother"
mcp list_campaign_characters {"campaignId":"<quiet>"}
answer "Ada Admin"
refused "Only the player and the game masters" graphql mutation { changeCharacterPlay(input: { id: "<sora>", patch: "{}" }) { errors { ... on Error { message } } } }
refused "Only the player and the game masters" graphql mutation { changeCharacterStatus(input: { id: "<sora>", status: DEAD }) { errors { ... on Error { message } } } }
refused "Only the player and the game masters" graphql mutation { deleteCharacter(input: { id: "<sora>" }) { errors { ... on Error { message } } } }
graphql { character(id: "<nobody>") { name } }
answer /"character":\s*null/
```

- **The game master** reads the notes and changes the character.

```steps gm
graphql { character(id: "<sora>") { play viewerCanEdit } }
answer "drowned"
answer "brother"
graphql mutation { changeCharacterStatus(input: { id: "<sora>", status: DEAD }) { errors { ... on Error { message } } } }
answer /"errors":\s*null/
```

- **A dead character** stays readable.

```steps player
reload
see h1 "Sora Reed"
see text ="Dead"
```

- **Out of the campaign** nobody of the party reads it any more.

```steps admin
graphql mutation { removeCharacterFromCampaign(input: { id: "<sora>" }) { errors { ... on Error { message } } } }
answer /"errors":\s*null/
```

```steps player
reload
see h1 "Not found"
refused /[Nn]ot found/ mcp get_character {"characterId":"<soraPlain>"}
goto /campaigns/<party>/characters
see link ="Iven Marsh"
gone link ="Sora Reed"
```

## Gotchas

- The journey checks accessibility in the dark theme. In the light one the badge `Active` misses the contrast by a little.
- `admin` plays here. The realm role gives no right to a character.
- A compendium entry opened from the sheet stands in the side panel `Details`, and its dice still roll. They belong to the entry.
- Not driven: entries of a book that the reader may not read (component and server tests), the access of a player who left (server tests).
